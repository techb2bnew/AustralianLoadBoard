# Supabase (admin)

All backend work lives here: database tables, security rules (RLS), seed data and Edge Functions.

```
src/supabase/
  client.ts     Supabase client (reads .env.local)
  migrations/   SQL files, run in order (tables, RLS, functions)
  functions/    Edge Functions (emails, notifications, daily expiry check)
  seed.sql      test data
  .env.example  secrets for scripts and functions (copy to .env, never commit)
```

## Where the keys go
| Key | Where | Safe in the browser/app? |
|---|---|---|
| Project URL | `admin/.env.local` and later `app/.env` | Yes |
| anon / publishable key | `admin/.env.local` and later `app/.env` | Yes (RLS protects data) |
| service_role / secret key | `src/supabase/.env` only | **No. Never in admin, app or chat** |
| SMTP details | Supabase dashboard → Edge Functions → Secrets | Server only |

## First-time setup (once)
0. (Only if you ran an older version) paste `migrations/0000_reset.sql` → Run. This deletes the old tables.
1. SQL Editor → New query → paste `migrations/0001_schema.sql` → Run.
2. New query → `migrations/0002_grants_realtime.sql` → Run.
3. New query → `seed.sql` → Run (test data).
4. Supabase → **Authentication → Users → Add user** (email + password, tick "Auto Confirm User").
5. SQL Editor, make that user a Super Admin (change the email):
```sql
insert into staff (id, name, email, role)
select id, 'Your Name', email, 'super_admin' from auth.users where email = 'you@company.com';
```
6. Restart the admin (`npm run dev`) and sign in with that email and password.

Staff roles: `super_admin`, `support`, `finance`. Add more staff the same way (steps 3 and 4).

## Documents, staff and daily check (run in this order, SQL Editor → New query)
| File | What it does |
|---|---|
| `migrations/0003_detail_views.sql` | extra columns for the Loads / Bookings / Reports drawers |
| `migrations/0005_storage.sql` | private `documents` bucket, who can open files, per-document review, `doc_items` in `admin_accounts` |
| `migrations/0006_staff.sql` | Super Admin can change staff roles; last Super Admin is protected |
| `migrations/0007_cron.sql` | runs `daily_expiry_check()` every day at 16:00 UTC (needs pg_cron) |
| `migrations/0004_email.sql` | **paused** until SMTP is ready (re-run it after deploying `send-email` and setting the SMTP secrets) |
| `migrations/0012_email_paused.sql` | removes the email trigger while SMTP is on hold |

### Deploy the `staff-admin` function (needed for Add / Remove staff)
Dashboard → Edge Functions → **Deploy a new function** → name `staff-admin` → paste `functions/staff-admin/index.ts` → Deploy.
Leave "Verify JWT" ON. No secrets to add (`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are built in).

### Password links need the redirect allowed
Dashboard → Authentication → URL Configuration: Site URL `http://localhost:5173`, and add `http://localhost:5173/set-password` to Redirect URLs.

### Document file paths
Files live in the `documents` bucket as `<profile_id>/<file>`, and `documents.storage_path` holds that path.
