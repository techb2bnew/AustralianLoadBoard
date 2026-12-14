-- =====================================================================
-- 0008: security hardening. Safe to run more than once.
-- 1. Nobody outside the database can call the audit writer, the expiry job or trigger functions.
-- 2. Not-signed-in visitors (anon) get no function / table privileges at all.
-- 3. Every function in the public schema gets a fixed search_path.
-- Row Level Security (0001) is unchanged: it still decides which rows each signed-in user can see.
-- =====================================================================

-- (1) + (2) functions
revoke execute on all functions in schema public from public, anon;

-- signed-in users keep only the helper functions that RLS policies and the app need
revoke execute on function public.write_audit(text, text) from authenticated;
revoke execute on function public.daily_expiry_check() from authenticated;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and (p.proname like 'on\_%' or p.proname like '%\_guard' or p.proname = 'touch_updated_at'
                                           or p.proname in ('email_on_notification', 'expiry_warnings'))
  loop
    execute format('revoke execute on function %s from authenticated', f.sig);
  end loop;
end $$;

-- future functions: executable by the server only unless granted on purpose
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- (2) tables and views: anon gets nothing; signed-in users keep select/insert/update/delete (RLS limits rows)
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges in schema public revoke all on tables from anon;

-- (3) fixed search_path on every function that did not have one
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f'
             and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public', f.sig);
  end loop;
end $$;
