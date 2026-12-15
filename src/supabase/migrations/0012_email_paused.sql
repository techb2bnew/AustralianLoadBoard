-- =====================================================================
-- 0012: email on approve / reject / suspend is PAUSED (no SMTP yet).
-- Removes the trigger added in 0004 so no call is made to the send-email function.
-- To turn email back on later: deploy the send-email function, set the SMTP_* secrets, and re-run 0004_email.sql.
-- Safe to run more than once.
-- =====================================================================
drop trigger if exists notifications_email on notifications;
