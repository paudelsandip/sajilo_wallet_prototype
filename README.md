# Sajilo Wallet – prototype with backend (Flask + SQLite)

A thesis prototype. It is NOT a real or secure wallet: no real money moves,
no real SMS is sent, and the fingerprint is simulated.

## What the backend stores (database file: sajilo.db)
| Table | What it keeps |
|---|---|
| users | mobile, name, province, PIN (salted hash only), wallet ID, balance, points, wrong-PIN counter and 30-second lock |
| login_history | every login attempt: success or failure, reason (pin, wrong_pin, locked, fingerprint, registered, pin reset), IP address, device, time |
| otp_codes | one-time codes (hash only), purpose (register / login / forgot PIN), expiry (5 minutes), used or not |
| transactions | every payment: who, to whom, amount, fee, status (success / pending), network (normal / slow), link to the receiver's matching record |

## How the app uses it
- Register: mobile → one-time code → set PIN → name → account saved in the database.
- Log in: mobile → one-time code → PIN checked by the server → login saved in login_history.
- 3 wrong PINs → locked for 30 seconds (counted in the database, not in the phone).
- Payment: PIN checked by the server → payment saved → balance updated.
  Sending to another registered user (e.g. Sita → Ram) adds the money to the receiver's balance.
- Slow network (Demo settings): payment saved as **pending**; money held from the sender only.
  "Check status" on the receipt → server marks it successful and credits the receiver.
- Offline (Demo settings): nothing is sent to the server, nothing is charged.
- Profile → Security center → Login history shows the records from the database.
- Demo settings → Reset demo data resets only the logged-in user's balance and transactions.

## Demo accounts
| Name | Mobile | PIN |
|---|---|---|
| Sita Sharma | 9841234567 | 1234 |
| Ram Bahadur Thapa | 9851023456 | 1111 |
| Anisha Gurung | 9806543210 | 2222 |
| Bikash Rai | 9860011223 | 3333 |

The one-time code appears in the grey "SMS" box at the top of the code screen.

## Admin / database view
Open `/admin` on the same website (password set in the WSGI file; default for local runs is `admin123`).
Read-only tables of users, login history, transactions and one-time codes.

## Run on your laptop
```
pip install flask
python app.py
```
Open http://localhost:5000 (phone on the same Wi-Fi: http://YOUR-LAPTOP-IP:5000).

## Put it online free (PythonAnywhere) – about 15 minutes
1. Sign up at pythonanywhere.com → "Create a Beginner account". Your site will be `YOUR_USERNAME.pythonanywhere.com`.
2. **Files** tab → upload `sajilo_wallet_backend.zip` into `/home/YOUR_USERNAME/`.
3. Open a **Bash console** (Consoles tab) and run: `unzip sajilo_wallet_backend.zip` → this makes the folder `sajilo`.
4. **Web** tab → "Add a new web app" → Next → **Manual configuration** → **Python 3.11** (or newest offered) → Next.
5. On the Web tab, click the **WSGI configuration file** link. Delete everything in it, paste the contents of `pythonanywhere_wsgi.py`, change `YOUR_USERNAME` and the admin password, **Save**.
6. Web tab → **Reload** (green button). Open `https://YOUR_USERNAME.pythonanywhere.com`.
7. iPhone: open the link in Safari → Share → **Add to Home Screen**.
8. Free sites stop if unused for a month: press "Run until 1 month from today" on the Web tab before the defence.

If the page shows "Something went wrong": Web tab → **Error log** (last lines show the problem; usually a wrong username in the path).
