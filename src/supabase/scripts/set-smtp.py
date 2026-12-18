#!/usr/bin/env python3
"""Turn on custom SMTP for Supabase Auth and put the 6-digit code in the Reset Password email.

Put these in src/supabase/.env first (the password is read from there and never printed):
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_USER=...
  SMTP_PASS=...
  SMTP_FROM=Base2Brand <you@example.com>
Run from the admin folder:   python3 src/supabase/scripts/set-smtp.py
"""
import json, os, re, subprocess, sys

REF = "ofkkpbartguasidamtiw"
here = os.path.dirname(os.path.abspath(__file__))
env = {}
for line in open(os.path.join(here, "..", ".env")):
    line = line.strip()
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k.strip()] = v.strip().strip("\"'")

missing = [k for k in ("SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM") if not env.get(k)]
if missing:
    print("Missing in src/supabase/.env:", ", ".join(missing)); sys.exit(1)
token, pw = env["SUPABASE_ACCESS_TOKEN"], env["SMTP_PASS"].replace(" ", "")
m = re.match(r"\s*(.*?)\s*<(.+)>\s*$", env["SMTP_FROM"])
sender_name, admin_email = (m.group(1), m.group(2)) if m else ("LoadMate", env["SMTP_FROM"])

body = {
    "smtp_host": env["SMTP_HOST"], "smtp_port": env["SMTP_PORT"], "smtp_user": env["SMTP_USER"], "smtp_pass": pw,
    "smtp_admin_email": admin_email, "smtp_sender_name": sender_name,
    "mailer_subjects_recovery": "Your LoadMate password reset code",
    "mailer_templates_recovery_content": (
        "<h2>Reset your password</h2>"
        "<p>Enter this 6-digit code in the LoadMate app:</p>"
        "<p style=\"font-size:28px;font-weight:bold;letter-spacing:6px\">{{ .Token }}</p>"
        "<p>The code works for one hour. If you did not ask for it, ignore this email.</p>"
    ),
}
r = subprocess.run(
    ["curl", "-s", "-A", "curl/8", "-X", "PATCH", f"https://api.supabase.com/v1/projects/{REF}/config/auth",
     "-H", f"Authorization: Bearer {token}", "-H", "Content-Type: application/json", "-d", json.dumps(body)],
    capture_output=True, text=True)
out = r.stdout.replace(pw, "[hidden]").replace(token, "[hidden]")
try:
    j = json.loads(out)
    print("smtp_host:", j.get("smtp_host"), "| port:", j.get("smtp_port"), "| user:", j.get("smtp_user"), "| from:", j.get("smtp_admin_email"))
    print("recovery template has code:", "{{ .Token }}" in (j.get("mailer_templates_recovery_content") or ""))
except Exception:
    print(out[:300])
