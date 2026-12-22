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
sender_name, admin_email = (m.group(1), m.group(2)) if m else ("B2B LoadMate", env["SMTP_FROM"])

def email(title, intro, main, note):
    """One layout for every email. Tables and inline styles only, so Gmail, Outlook and phones show it the same."""
    font = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
    return (
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF2F6">'
        '<tr><td align="center" style="padding:32px 12px">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden;{font}">'
        '<tr><td align="center" bgcolor="#0E7490" style="background:#0E7490;padding:28px 24px">'
        '<div style="font-size:26px;font-weight:bold;color:#ffffff;letter-spacing:0.5px">B2B LoadMate</div>'
        '<div style="font-size:13px;color:#CDEAF1;padding-top:4px">Freight load board · Australia</div>'
        '</td></tr>'
        '<tr><td align="center" style="padding:32px 28px 28px">'
        f'<div style="font-size:22px;font-weight:bold;color:#141922;padding-bottom:10px">{title}</div>'
        f'<div style="font-size:15px;line-height:1.6;color:#5B6573;padding-bottom:24px">{intro}</div>'
        f'{main}'
        f'<div style="font-size:13px;line-height:1.6;color:#8A97A6;padding-top:24px">{note}</div>'
        '</td></tr>'
        '<tr><td align="center" bgcolor="#F6F8FB" style="background:#F6F8FB;border-top:1px solid #E3E8EE;'
        'padding:16px 24px;font-size:12px;line-height:1.6;color:#8A97A6">'
        'This is an automated email from B2B LoadMate. Please do not reply.'
        '</td></tr></table></td></tr></table>'
    )


code = ('<div style="background:#E3F3F7;border:1px dashed #22A5C4;border-radius:12px;padding:18px 8px">'
        '<div style="font-size:11px;font-weight:bold;letter-spacing:2px;color:#0E7490;padding-bottom:6px">YOUR CODE</div>'
        '<div style="font-size:36px;font-weight:bold;letter-spacing:10px;padding-left:10px;color:#0B5C73">{{ .Token }}</div>'
        '</div>')
button = ('<a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0E7490;color:#ffffff;'
          'text-decoration:none;font-weight:bold;font-size:15px;padding:14px 32px;border-radius:10px">Confirm my email</a>')

body = {
    "smtp_host": env["SMTP_HOST"], "smtp_port": env["SMTP_PORT"], "smtp_user": env["SMTP_USER"], "smtp_pass": pw,
    "smtp_admin_email": admin_email, "smtp_sender_name": sender_name,
    "mailer_otp_length": 6,  # the app's code boxes take 6 digits
    "mailer_subjects_recovery": "Your B2B LoadMate password reset code",
    "mailer_templates_recovery_content": email(
        "Reset your password", "Enter this 6-digit code in the B2B LoadMate app to set a new password.", code,
        "The code works for one hour. If you did not ask for it, ignore this email. Never share this code with anyone."),
    "mailer_subjects_confirmation": "Confirm your B2B LoadMate email",
    "mailer_templates_confirmation_content": email(
        "Confirm your email", "Thanks for signing up. Tap the button to confirm this email address, then sign in to the app.", button,
        "If you did not create a B2B LoadMate account, ignore this email."),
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
    print("code length:", j.get("mailer_otp_length"), "| subjects:", j.get("mailer_subjects_recovery"), "/", j.get("mailer_subjects_confirmation"))
except Exception:
    print(out[:300])
