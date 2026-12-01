"""
Sajilo Wallet backend (Flask + SQLite)
======================================
Serves the Sajilo Wallet front end (static/) and a JSON API that stores
users, logins, one-time codes and transactions in a SQLite database
(sajilo.db). It is a thesis prototype: there is no real money, bank
connection or SMS. Balances and transactions are sample values kept
in the database.

Run locally:   pip install flask
               python app.py            -> http://127.0.0.1:5000
Admin page:    /admin  (password: ADMIN_PASSWORD below or env variable)
"""
import os
import random
import sqlite3
import string
import time
from datetime import datetime, timedelta
from functools import wraps

from flask import (Flask, g, jsonify, redirect, render_template_string,
                   request, send_from_directory, session, url_for)
from werkzeug.security import check_password_hash, generate_password_hash

BASE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("SAJILO_DB", os.path.join(BASE, "sajilo.db"))
ADMIN_PASSWORD = os.environ.get("SAJILO_ADMIN_PASSWORD", "admin123")

app = Flask(__name__, static_folder="static", static_url_path="")
app.secret_key = os.environ.get("SAJILO_SECRET", "change-this-secret-key-before-deploying")
app.permanent_session_lifetime = timedelta(days=7)

MAX_PIN_TRIES = 3          # wrong PINs before the account is locked
LOCK_SECONDS = 30          # lock time after too many wrong PINs
OTP_MINUTES = 5            # one-time code is valid for 5 minutes
PIN_OK_SECONDS = 120       # a payment must follow a PIN check within 2 minutes


# ------------------------------------------------------------------ 1. DATABASE
SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    mobile        TEXT UNIQUE NOT NULL,
    name          TEXT NOT NULL,
    name_ne       TEXT,
    email         TEXT,
    province      TEXT,
    pin_hash      TEXT NOT NULL,           -- PIN is stored only as a salted hash
    wallet_id     TEXT UNIQUE NOT NULL,
    balance       REAL NOT NULL DEFAULT 0,
    points        INTEGER NOT NULL DEFAULT 0,
    kyc           TEXT NOT NULL DEFAULT 'unverified',
    failed_pins   INTEGER NOT NULL DEFAULT 0,
    locked_until  REAL NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS login_history (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER,
    mobile      TEXT NOT NULL,
    success     INTEGER NOT NULL,          -- 1 = logged in, 0 = failed
    reason      TEXT,
    ip          TEXT,
    device      TEXT,
    created_at  TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS otp_codes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    mobile      TEXT NOT NULL,
    purpose     TEXT NOT NULL,             -- reg, login or forgot
    code_hash   TEXT NOT NULL,
    expires_at  REAL NOT NULL,
    used        INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS transactions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    tx_code       TEXT UNIQUE NOT NULL,
    user_id       INTEGER NOT NULL,
    direction     TEXT NOT NULL,           -- out or in
    category      TEXT NOT NULL,           -- transfer, received, payment, bill, recharge, bank, load, ...
    icon          TEXT,
    party         TEXT NOT NULL,
    party_ne      TEXT,
    party_mobile  TEXT,
    sub           TEXT,
    amount        REAL NOT NULL,
    fee           REAL NOT NULL DEFAULT 0,
    status        TEXT NOT NULL,           -- success, pending or failed
    remark        TEXT,
    network       TEXT,                    -- normal or slow (demo setting when paid)
    linked_tx     TEXT,                    -- the receiver's copy of a wallet-to-wallet transfer
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
);
"""


def db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    con = g.pop("db", None)
    if con is not None:
        con.close()


def now_iso(offset_minutes=0):
    return (datetime.now() - timedelta(minutes=offset_minutes)).isoformat(timespec="seconds")


def wallet_id(mobile):
    return "SJW-" + mobile[:4] + "-" + mobile[-4:]


def new_tx_code():
    chars = string.ascii_uppercase + string.digits
    while True:
        code = "SJ" + datetime.now().strftime("%y%m%d") + "".join(random.choice(chars) for _ in range(6))
        if not db().execute("SELECT 1 FROM transactions WHERE tx_code = ?", (code,)).fetchone():
            return code


# Sample people who already have accounts, so money can be sent between users.
SEED_USERS = [
    ("9841234567", "Sita Sharma", "सीता शर्मा", "sita.sharma@gmail.com", "Bagmati", "1234", 12450.75, 1240, "verified"),
    ("9851023456", "Ram Bahadur Thapa", "राम बहादुर थापा", "", "Bagmati", "1111", 8200.00, 300, "verified"),
    ("9806543210", "Anisha Gurung", "अनिशा गुरुङ", "", "Gandaki", "2222", 5400.00, 150, "verified"),
    ("9860011223", "Bikash Rai", "बिकाश राई", "", "Koshi", "3333", 3100.00, 90, "verified"),
]
# Starting transactions of the demo user Sita (minutes ago, fields)
SEED_TXS = [
    (7, "out", "bill", "tv", "DishHome recharge", "डिसहोम रिचार्ज", None, "CAS ID 0412 7783 19", 650, 0, "pending"),
    (95, "in", "received", None, "Ram Bahadur Thapa", "राम बहादुर थापा", "9851023456", "9851023456", 2500, 0, "success"),
    (330, "out", "payment", None, "Shrestha Kirana Pasal", "श्रेष्ठ किराना पसल", None, "SJM-18730 · QR", 1240, 0, "success"),
    (1260, "out", "bill", "bolt", "NEA electricity", "बिजुली बिल (NEA)", None, "SC No 011.06.012", 1236, 0, "success"),
    (1560, "out", "recharge", None, "Ncell top-up", "Ncell टपअप", None, "9802345671", 200, 0, "success"),
    (2880, "out", "transfer", None, "Anisha Gurung", "अनिशा गुरुङ", "9806543210", "9806543210", 1000, 0, "success"),
    (7200, "in", "load", None, "Loaded from Global IME Bank", "ग्लोबल आइएमई बैंकबाट लोड", None, "A/C ••••0873", 10000, 0, "success"),
]


def seed_demo_transactions(con, user_id):
    for mins, d, cat, icon, party, party_ne, pm, sub, amt, fee, st in SEED_TXS:
        code = "SJ" + "".join(random.choice(string.ascii_uppercase + string.digits) for _ in range(12))
        con.execute(
            """INSERT INTO transactions (tx_code, user_id, direction, category, icon, party, party_ne,
               party_mobile, sub, amount, fee, status, network, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (code, user_id, d, cat, icon, party, party_ne, pm, sub, amt, fee, st, "normal", now_iso(mins), now_iso(mins)),
        )


def init_db(reset=False):
    con = sqlite3.connect(DB_PATH)
    if reset:
        con.executescript("DROP TABLE IF EXISTS transactions; DROP TABLE IF EXISTS otp_codes;"
                          "DROP TABLE IF EXISTS login_history; DROP TABLE IF EXISTS users;")
    con.executescript(SCHEMA)
    if con.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
        for mob, n, ne, em, prov, pin, bal, pts, kyc in SEED_USERS:
            con.execute(
                """INSERT INTO users (mobile, name, name_ne, email, province, pin_hash, wallet_id,
                   balance, points, kyc, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
                (mob, n, ne, em, prov, generate_password_hash(pin), wallet_id(mob), bal, pts, kyc, now_iso(60 * 24 * 30)),
            )
        sita = con.execute("SELECT id FROM users WHERE mobile = '9841234567'").fetchone()[0]
        seed_demo_transactions(con, sita)
    con.commit()
    con.close()


# ------------------------------------------------------------------ 2. HELPERS
def ok(**data):
    return jsonify(dict(ok=True, **data))


def fail(message, code=400, **data):
    return jsonify(dict(ok=False, error=message, **data)), code


def body():
    return request.get_json(silent=True) or {}


def valid_mobile(m):
    return isinstance(m, str) and len(m) == 10 and m.isdigit() and m[0] == "9" and m[1] in "78"


def valid_pin(p):
    return isinstance(p, str) and len(p) == 4 and p.isdigit()


def current_user():
    uid = session.get("user_id")
    if not uid:
        return None
    return db().execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()


def login_required(fn):
    @wraps(fn)
    def wrapper(*a, **k):
        if not current_user():
            return fail("not_logged_in", 401)
        return fn(*a, **k)
    return wrapper


def record_login(user_id, mobile, success, reason=None):
    db().execute(
        "INSERT INTO login_history (user_id, mobile, success, reason, ip, device, created_at) VALUES (?,?,?,?,?,?,?)",
        (user_id, mobile, 1 if success else 0, reason,
         request.headers.get("X-Forwarded-For", request.remote_addr),
         (request.headers.get("User-Agent") or "")[:200], now_iso()),
    )
    db().commit()


def device_name(ua):
    ua = ua or ""
    if "iPhone" in ua:
        return "iPhone · Safari"
    if "Android" in ua:
        return "Android phone"
    if "Windows" in ua:
        return "Windows computer"
    if "Mac OS" in ua:
        return "Mac computer"
    return "Browser"


def check_pin(user, pin):
    """Checks a PIN with the 3-tries / 30-second lock rule. Returns (ok, error, tries_left)."""
    t = time.time()
    if user["locked_until"] > t:
        return False, "locked", 0
    if check_password_hash(user["pin_hash"], pin):
        db().execute("UPDATE users SET failed_pins = 0, locked_until = 0 WHERE id = ?", (user["id"],))
        db().commit()
        return True, None, MAX_PIN_TRIES
    tries = user["failed_pins"] + 1
    if tries >= MAX_PIN_TRIES:
        db().execute("UPDATE users SET failed_pins = 0, locked_until = ? WHERE id = ?", (t + LOCK_SECONDS, user["id"]))
        db().commit()
        return False, "locked", 0
    db().execute("UPDATE users SET failed_pins = ? WHERE id = ?", (tries, user["id"]))
    db().commit()
    return False, "wrong_pin", MAX_PIN_TRIES - tries


def user_json(u):
    return dict(n=u["name"], ne=u["name_ne"] or u["name"], mobile=u["mobile"], email=u["email"] or "",
                prov=u["province"] or "Bagmati", kyc=u["kyc"], wid=u["wallet_id"])


def tx_json(r):
    return dict(id=r["tx_code"], t=r["created_at"], status=r["status"], dir=r["direction"], cat=r["category"],
                ic=r["icon"], n=r["party"], ne=r["party_ne"] or r["party"], party=r["party"], sub=r["sub"] or "",
                amount=r["amount"], fee=r["fee"], remark=r["remark"] or "", method="wallet")


def state_json(u):
    rows = db().execute("SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 200",
                        (u["id"],)).fetchall()
    logins = db().execute(
        "SELECT * FROM login_history WHERE user_id = ? AND success = 1 ORDER BY id DESC LIMIT 10", (u["id"],)).fetchall()
    return dict(user=user_json(u), bal=round(u["balance"], 2), points=u["points"],
                txs=[tx_json(r) for r in rows],
                logins=[dict(dev=device_name(l["device"]), ip=l["ip"], t=l["created_at"]) for l in logins])


# ------------------------------------------------------------------ 3. FRONT END
@app.route("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


# ------------------------------------------------------------------ 4. ONE-TIME CODES (simulated SMS)
@app.post("/api/otp/send")
def otp_send():
    b = body()
    mobile, purpose = b.get("mobile", ""), b.get("purpose", "login")
    if not valid_mobile(mobile):
        return fail("invalid_mobile")
    exists = db().execute("SELECT 1 FROM users WHERE mobile = ?", (mobile,)).fetchone()
    if purpose == "reg" and exists:
        return fail("already_registered")
    if purpose in ("login", "forgot") and not exists:
        return fail("not_registered")
    code = "".join(random.choice(string.digits) for _ in range(6))
    db().execute("UPDATE otp_codes SET used = 1 WHERE mobile = ? AND used = 0", (mobile,))
    db().execute("INSERT INTO otp_codes (mobile, purpose, code_hash, expires_at, created_at) VALUES (?,?,?,?,?)",
                 (mobile, purpose, generate_password_hash(code), time.time() + OTP_MINUTES * 60, now_iso()))
    db().commit()
    # No SMS gateway: the code is returned so the app can show it as a demo SMS.
    return ok(demo_code=code)


@app.post("/api/otp/verify")
def otp_verify():
    b = body()
    mobile, code = b.get("mobile", ""), str(b.get("code", ""))
    row = db().execute("SELECT * FROM otp_codes WHERE mobile = ? AND used = 0 ORDER BY id DESC LIMIT 1",
                       (mobile,)).fetchone()
    if not row or row["expires_at"] < time.time() or not check_password_hash(row["code_hash"], code):
        return fail("wrong_code")
    db().execute("UPDATE otp_codes SET used = 1 WHERE id = ?", (row["id"],))
    db().commit()
    session["otp_ok"] = {"mobile": mobile, "purpose": row["purpose"], "until": time.time() + 600}
    u = db().execute("SELECT name, name_ne FROM users WHERE mobile = ?", (mobile,)).fetchone()
    return ok(name=u["name"] if u else "", name_ne=(u["name_ne"] or u["name"]) if u else "")


def otp_passed(mobile, purpose):
    o = session.get("otp_ok") or {}
    return o.get("mobile") == mobile and o.get("purpose") == purpose and o.get("until", 0) > time.time()


# ------------------------------------------------------------------ 5. ACCOUNTS
@app.post("/api/register")
def register():
    b = body()
    mobile, pin, name = b.get("mobile", ""), b.get("pin", ""), (b.get("name") or "").strip()
    if not otp_passed(mobile, "reg"):
        return fail("verify_mobile_first", 403)
    if not valid_pin(pin) or len(name) < 3:
        return fail("invalid_data")
    if db().execute("SELECT 1 FROM users WHERE mobile = ?", (mobile,)).fetchone():
        return fail("already_registered")
    db().execute(
        """INSERT INTO users (mobile, name, name_ne, email, province, pin_hash, wallet_id, balance, points, kyc, created_at)
           VALUES (?,?,?,?,?,?,?,0,0,'unverified',?)""",
        (mobile, name, name, (b.get("email") or "").strip(), b.get("prov") or "Bagmati",
         generate_password_hash(pin), wallet_id(mobile), now_iso()),
    )
    db().commit()
    u = db().execute("SELECT * FROM users WHERE mobile = ?", (mobile,)).fetchone()
    session.clear()
    session.permanent = True
    session["user_id"] = u["id"]
    record_login(u["id"], mobile, True, "registered")
    return ok(**state_json(u))


@app.post("/api/login")
def login():
    b = body()
    mobile, pin = b.get("mobile", ""), b.get("pin", "")
    u = db().execute("SELECT * FROM users WHERE mobile = ?", (mobile,)).fetchone()
    if not u:
        record_login(None, mobile, False, "unknown mobile")
        return fail("not_registered")
    good, err, left = check_pin(u, pin)
    if not good:
        record_login(u["id"], mobile, False, err)
        return fail(err, tries_left=left)
    session.clear()
    session.permanent = True
    session["user_id"] = u["id"]
    session["trusted_mobile"] = mobile   # this browser may use the simulated fingerprint next time
    record_login(u["id"], mobile, True, "pin")
    return ok(**state_json(db().execute("SELECT * FROM users WHERE id = ?", (u["id"],)).fetchone()))


@app.post("/api/lock")
def lock():
    """Ends the session but remembers the mobile, so the app asks for the PIN again."""
    u = current_user()
    mobile = u["mobile"] if u else None
    trusted = session.get("trusted_mobile")
    session.clear()
    if mobile:
        session["last_mobile"] = mobile
    if trusted:
        session["trusted_mobile"] = trusted
    return ok()


@app.post("/api/bio")
def bio():
    """SIMULATED fingerprint. A real app would use the phone's biometric API.
    Here it is accepted only on a browser where this user already logged in with the PIN."""
    purpose = body().get("purpose", "login")
    u = current_user()
    if purpose == "pay":
        if not u:
            return fail("not_logged_in", 401)
        session["pin_ok_until"] = time.time() + PIN_OK_SECONDS
        return ok()
    mobile = session.get("last_mobile")
    if not mobile or session.get("trusted_mobile") != mobile:
        return fail("use_pin")
    u = db().execute("SELECT * FROM users WHERE mobile = ?", (mobile,)).fetchone()
    if not u:
        return fail("not_registered")
    session.clear()
    session.permanent = True
    session["user_id"] = u["id"]
    session["trusted_mobile"] = mobile
    record_login(u["id"], mobile, True, "fingerprint (simulated)")
    return ok(**state_json(u))


@app.get("/api/me")
def me():
    u = current_user()
    if u:
        return ok(logged_in=True, **state_json(u))
    last = session.get("last_mobile")
    if last:
        lu = db().execute("SELECT * FROM users WHERE mobile = ?", (last,)).fetchone()
        if lu:
            return ok(logged_in=False, locked=True, user=user_json(lu))
    return ok(logged_in=False)


@app.post("/api/pin/verify")
@login_required
def pin_verify():
    u = current_user()
    good, err, left = check_pin(u, body().get("pin", ""))
    if not good:
        return fail(err, tries_left=left)
    session["pin_ok_until"] = time.time() + PIN_OK_SECONDS
    return ok()


@app.post("/api/pin/change")
@login_required
def pin_change():
    new = body().get("new_pin", "")
    if session.get("pin_ok_until", 0) < time.time():
        return fail("pin_check_needed", 403)
    if not valid_pin(new):
        return fail("invalid_pin")
    db().execute("UPDATE users SET pin_hash = ? WHERE id = ?", (generate_password_hash(new), session["user_id"]))
    db().commit()
    session.pop("pin_ok_until", None)
    return ok()


@app.post("/api/pin/reset")
def pin_reset():
    """Forgot PIN: allowed after the one-time code was verified."""
    b = body()
    mobile, new = b.get("mobile", ""), b.get("new_pin", "")
    if not otp_passed(mobile, "forgot"):
        return fail("verify_mobile_first", 403)
    if not valid_pin(new):
        return fail("invalid_pin")
    db().execute("UPDATE users SET pin_hash = ?, failed_pins = 0, locked_until = 0 WHERE mobile = ?",
                 (generate_password_hash(new), mobile))
    db().commit()
    u = db().execute("SELECT * FROM users WHERE mobile = ?", (mobile,)).fetchone()
    session.clear()
    session.permanent = True
    session["user_id"] = u["id"]
    record_login(u["id"], mobile, True, "pin reset")
    return ok(**state_json(u))


@app.post("/api/profile")
@login_required
def profile():
    b = body()
    name = (b.get("name") or "").strip()
    if len(name) < 3:
        return fail("invalid_name")
    db().execute("UPDATE users SET name = ?, name_ne = ?, email = ?, province = ? WHERE id = ?",
                 (name, name, (b.get("email") or "").strip(), b.get("prov") or "Bagmati", session["user_id"]))
    db().commit()
    return ok(**state_json(current_user()))


@app.get("/api/users/lookup")
@login_required
def lookup():
    """Recipient check before sending: is this mobile a registered Sajilo Wallet user?"""
    m = request.args.get("mobile", "")
    r = db().execute("SELECT name, name_ne, wallet_id FROM users WHERE mobile = ?", (m,)).fetchone()
    if not r:
        return ok(found=False)
    return ok(found=True, n=r["name"], ne=r["name_ne"] or r["name"], wid=r["wallet_id"])


# ------------------------------------------------------------------ 6. TRANSACTIONS
@app.post("/api/tx")
@login_required
def create_tx():
    """Creates a payment after a recent PIN check. network = 'slow' saves it as pending."""
    if session.get("pin_ok_until", 0) < time.time():
        return fail("pin_check_needed", 403)
    session.pop("pin_ok_until", None)
    u = current_user()
    b = body()
    try:
        amount = round(float(b.get("amount", 0)), 2)
        fee = round(float(b.get("fee", 0) or 0), 2)
    except (TypeError, ValueError):
        return fail("invalid_amount")
    direction = "in" if b.get("dir") == "in" else "out"
    if amount <= 0 or amount > 100000:
        return fail("invalid_amount")
    if direction == "out" and amount + fee > u["balance"]:
        return fail("low_balance")
    status = "pending" if b.get("network") == "slow" else "success"
    code = new_tx_code()
    ts = now_iso()
    party_mobile = b.get("party_mobile") or None
    receiver = None
    if direction == "out" and b.get("cat") == "transfer" and party_mobile:
        receiver = db().execute("SELECT * FROM users WHERE mobile = ?", (party_mobile,)).fetchone()
        if receiver and receiver["id"] == u["id"]:
            return fail("self_transfer")
    con = db()
    # money leaves the sender now (also when pending, as a real wallet holds it)
    if direction == "out":
        con.execute("UPDATE users SET balance = balance - ? WHERE id = ?", (amount + fee, u["id"]))
        if status == "success":
            con.execute("UPDATE users SET points = points + ? WHERE id = ?", (int(amount // 100), u["id"]))
    elif status == "success":
        con.execute("UPDATE users SET balance = balance + ? WHERE id = ?", (amount, u["id"]))
    linked = None
    if receiver:
        linked = new_tx_code() + "R"
        con.execute(
            """INSERT INTO transactions (tx_code, user_id, direction, category, party, party_ne, party_mobile, sub,
               amount, fee, status, remark, network, linked_tx, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,0,?,?,?,?,?,?)""",
            (linked, receiver["id"], "in", "received", u["name"], u["name_ne"], u["mobile"], u["mobile"], amount,
             status, b.get("remark") or "", b.get("network") or "normal", code, ts, ts))
        if status == "success":
            con.execute("UPDATE users SET balance = balance + ? WHERE id = ?", (amount, receiver["id"]))
    con.execute(
        """INSERT INTO transactions (tx_code, user_id, direction, category, icon, party, party_ne, party_mobile, sub,
           amount, fee, status, remark, network, linked_tx, created_at, updated_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (code, u["id"], direction, b.get("cat") or "payment", b.get("ic"),
         (receiver["name"] if receiver else b.get("party") or "Unknown"),
         (receiver["name_ne"] if receiver else b.get("party_ne")), party_mobile, b.get("sub") or "",
         amount, fee, status, b.get("remark") or "", b.get("network") or "normal", linked, ts, ts))
    con.commit()
    row = con.execute("SELECT * FROM transactions WHERE tx_code = ?", (code,)).fetchone()
    return ok(tx=tx_json(row), **state_json(current_user()))


@app.post("/api/tx/<code>/check")
@login_required
def check_tx(code):
    """'Check status now': a pending payment is confirmed (simulated provider confirmation)."""
    con = db()
    u = current_user()
    r = con.execute("SELECT * FROM transactions WHERE tx_code = ? AND user_id = ?", (code, u["id"])).fetchone()
    if not r:
        return fail("not_found", 404)
    if r["status"] == "pending":
        ts = now_iso()
        con.execute("UPDATE transactions SET status = 'success', updated_at = ? WHERE id = ?", (ts, r["id"]))
        if r["direction"] == "in":
            con.execute("UPDATE users SET balance = balance + ? WHERE id = ?", (r["amount"], u["id"]))
        else:
            con.execute("UPDATE users SET points = points + ? WHERE id = ?", (int(r["amount"] // 100), u["id"]))
        if r["linked_tx"]:
            lr = con.execute("SELECT * FROM transactions WHERE tx_code = ?", (r["linked_tx"],)).fetchone()
            if lr and lr["status"] == "pending":
                con.execute("UPDATE transactions SET status = 'success', updated_at = ? WHERE id = ?", (ts, lr["id"]))
                con.execute("UPDATE users SET balance = balance + ? WHERE id = ?", (lr["amount"], lr["user_id"]))
        con.commit()
    return ok(**state_json(current_user()))


@app.post("/api/demo/reset")
@login_required
def demo_reset():
    """Demo settings > Reset demo data: resets only the logged-in user's balance and history."""
    u = current_user()
    con = db()
    con.execute("DELETE FROM transactions WHERE user_id = ?", (u["id"],))
    seed = {s[0]: s for s in SEED_USERS}.get(u["mobile"])
    con.execute("UPDATE users SET balance = ?, points = ? WHERE id = ?",
                (seed[6] if seed else 0, seed[7] if seed else 0, u["id"]))
    if u["mobile"] == "9841234567":
        seed_demo_transactions(con, u["id"])
    con.commit()
    return ok(**state_json(current_user()))


# ------------------------------------------------------------------ 7. ADMIN PAGE
ADMIN_HTML = """<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sajilo Wallet · Database</title><style>
body{font-family:Arial,sans-serif;margin:0;background:#F5F7FB;color:#17243A}
header{background:#0F2340;color:#fff;padding:16px 24px;display:flex;justify-content:space-between;align-items:center}
main{padding:20px 24px}h2{font-size:18px;margin:26px 0 8px}
.stats{display:flex;gap:14px;flex-wrap:wrap}.stat{background:#fff;border-radius:10px;padding:12px 18px;box-shadow:0 1px 4px #0001}
.stat b{display:block;font-size:22px;color:#1E4FB0}
table{border-collapse:collapse;width:100%;background:#fff;font-size:13px;box-shadow:0 1px 4px #0001}
th,td{border-bottom:1px solid #E3E8EF;padding:7px 9px;text-align:left;vertical-align:top;white-space:nowrap}th{background:#E3EBFA}
.ok{color:#137333;font-weight:bold}.no{color:#B3261E;font-weight:bold}.pd{color:#B45309;font-weight:bold}
a{color:#fff}.wrap{overflow-x:auto}.note{color:#5A6578;font-size:13px}
form{max-width:320px;margin:80px auto;background:#fff;padding:24px;border-radius:12px}
input,button{font-size:16px;padding:10px;width:100%;box-sizing:border-box;margin-top:10px}
</style></head><body>
{% if not authed %}
<form method="post"><h2>Sajilo Wallet · Admin</h2>{% if bad %}<p class="no">Wrong password</p>{% endif %}
<input type="password" name="password" placeholder="Admin password" autofocus><button>Open database view</button></form>
{% else %}
<header><b>Sajilo Wallet · Database view</b><a href="{{ url_for('admin_logout') }}">Log out</a></header><main>
<p class="note">Read-only view of the SQLite database (sajilo.db). PINs and one-time codes are stored only as salted hashes.</p>
<div class="stats">
<div class="stat"><b>{{ users|length }}</b>Users</div><div class="stat"><b>{{ nlog }}</b>Login attempts</div>
<div class="stat"><b>{{ ntx }}</b>Transactions</div><div class="stat"><b>{{ npend }}</b>Pending</div></div>
<h2>Users</h2><div class="wrap"><table><tr><th>ID</th><th>Mobile</th><th>Name</th><th>Wallet ID</th><th>Balance (Rs.)</th><th>Points</th><th>KYC</th><th>PIN hash (first 30 chars)</th><th>Created</th></tr>
{% for u in users %}<tr><td>{{u.id}}</td><td>{{u.mobile}}</td><td>{{u.name}}</td><td>{{u.wallet_id}}</td><td>{{ '%.2f'|format(u.balance) }}</td><td>{{u.points}}</td><td>{{u.kyc}}</td><td><code>{{u.pin_hash[:30]}}…</code></td><td>{{u.created_at}}</td></tr>{% endfor %}</table></div>
<h2>Login history (latest 50)</h2><div class="wrap"><table><tr><th>Time</th><th>Mobile</th><th>User</th><th>Result</th><th>Reason</th><th>IP</th><th>Device</th></tr>
{% for l in logins %}<tr><td>{{l.created_at}}</td><td>{{l.mobile}}</td><td>{{l.name or '—'}}</td><td class="{{ 'ok' if l.success else 'no' }}">{{ 'Success' if l.success else 'Failed' }}</td><td>{{l.reason or ''}}</td><td>{{l.ip}}</td><td>{{l.device[:60]}}</td></tr>{% endfor %}</table></div>
<h2>Transactions (latest 100)</h2><div class="wrap"><table><tr><th>Time</th><th>Code</th><th>User</th><th>Type</th><th>Party</th><th>Amount</th><th>Fee</th><th>Status</th><th>Network</th></tr>
{% for t in txs %}<tr><td>{{t.created_at}}</td><td>{{t.tx_code}}</td><td>{{t.name}}</td><td>{{ 'Out' if t.direction=='out' else 'In' }} · {{t.category}}</td><td>{{t.party}}</td><td>{{ '%.2f'|format(t.amount) }}</td><td>{{ '%.2f'|format(t.fee) }}</td><td class="{{ 'ok' if t.status=='success' else ('pd' if t.status=='pending' else 'no') }}">{{t.status}}</td><td>{{t.network}}</td></tr>{% endfor %}</table></div>
<h2>One-time codes (latest 20)</h2><div class="wrap"><table><tr><th>Time</th><th>Mobile</th><th>Purpose</th><th>Used</th><th>Code hash</th></tr>
{% for o in otps %}<tr><td>{{o.created_at}}</td><td>{{o.mobile}}</td><td>{{o.purpose}}</td><td>{{ 'yes' if o.used else 'no' }}</td><td><code>{{o.code_hash[:30]}}…</code></td></tr>{% endfor %}</table></div>
</main>{% endif %}</body></html>"""


@app.route("/admin", methods=["GET", "POST"])
def admin():
    bad = False
    if request.method == "POST":
        if request.form.get("password") == ADMIN_PASSWORD:
            session["admin"] = True
            return redirect(url_for("admin"))
        bad = True
    if not session.get("admin"):
        return render_template_string(ADMIN_HTML, authed=False, bad=bad)
    con = db()
    return render_template_string(
        ADMIN_HTML, authed=True,
        users=con.execute("SELECT * FROM users ORDER BY id").fetchall(),
        logins=con.execute("""SELECT l.*, u.name FROM login_history l LEFT JOIN users u ON u.id = l.user_id
                              ORDER BY l.id DESC LIMIT 50""").fetchall(),
        txs=con.execute("""SELECT t.*, u.name FROM transactions t JOIN users u ON u.id = t.user_id
                           ORDER BY t.created_at DESC, t.id DESC LIMIT 100""").fetchall(),
        otps=con.execute("SELECT * FROM otp_codes ORDER BY id DESC LIMIT 20").fetchall(),
        nlog=con.execute("SELECT COUNT(*) FROM login_history").fetchone()[0],
        ntx=con.execute("SELECT COUNT(*) FROM transactions").fetchone()[0],
        npend=con.execute("SELECT COUNT(*) FROM transactions WHERE status = 'pending'").fetchone()[0],
    )


@app.route("/admin/logout")
def admin_logout():
    session.pop("admin", None)
    return redirect(url_for("admin"))


init_db()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
