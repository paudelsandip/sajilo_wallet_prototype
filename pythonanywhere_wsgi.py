# Copy ALL of this into the WSGI configuration file on PythonAnywhere
# (Web tab -> "WSGI configuration file" link), replacing what is there.
# Change YOUR_USERNAME in the path line, and change the admin password.
import os
import sys

path = "/home/YOUR_USERNAME/sajilo"
if path not in sys.path:
    sys.path.insert(0, path)

os.environ["SAJILO_SECRET"] = "f4243344992bd4f03b1da0529245c57be547f168f62dc084"
os.environ["SAJILO_ADMIN_PASSWORD"] = "change-me-before-the-demo"

from app import app as application  # noqa: E402
