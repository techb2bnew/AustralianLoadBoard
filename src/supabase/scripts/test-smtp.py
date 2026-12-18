#!/usr/bin/env python3
"""Check the SMTP login from this computer (ports 587 and 465) and print the server's exact answer. Sends no mail.
Reads SMTP_HOST / SMTP_USER / SMTP_PASS from src/supabase/.env. Run from the admin folder:  python3 src/supabase/scripts/test-smtp.py
"""
import os, smtplib

here = os.path.dirname(os.path.abspath(__file__))
env = {}
for line in open(os.path.join(here, "..", ".env")):
    line = line.strip()
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip().strip("\"'")
host, user, pw = env.get("SMTP_HOST", "smtp.gmail.com"), env.get("SMTP_USER"), (env.get("SMTP_PASS") or "").replace(" ", "")
if not user or not pw:
    raise SystemExit("Put SMTP_USER and SMTP_PASS in src/supabase/.env first.")
print(f"{user}: password has {len(pw)} characters (a Gmail App Password has 16)")
for port in (587, 465):
    try:
        s = smtplib.SMTP_SSL(host, port, timeout=20) if port == 465 else smtplib.SMTP(host, port, timeout=20)
        if port == 587:
            s.starttls()
        s.login(user, pw)
        print(f"port {port}: LOGIN OK")
        s.close()
    except smtplib.SMTPAuthenticationError as e:
        print(f"port {port}: LOGIN FAILED", e.smtp_code, e.smtp_error.decode(errors="replace")[:200])
    except Exception as e:
        print(f"port {port}: ERROR", type(e).__name__, str(e)[:200])
