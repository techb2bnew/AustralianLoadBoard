-- =====================================================================
-- 0000: RESET. Deletes every table, view, function, type and sequence created by 0001/0002.
-- Run this ONLY to start over (it deletes all rows in those tables).
-- Auth users (Authentication tab) are NOT touched, but the `staff` rows are, so re-add your admin afterwards.
-- Then run 0001, 0002, seed.sql and the staff insert again.
-- =====================================================================
drop view if exists admin_accounts, admin_loads, admin_bookings, admin_reports;
drop table if exists reviews, messages, notifications, offers, bookings, reports, loads, documents, vehicles,
  load_categories, profiles, companies, audit_logs, settings, staff,
  -- tables from the first (21-table) version
  booking_events, device_tokens, broker_connections, vehicle_units, drivers, company_members cascade;

do $$ declare r record; begin
  for r in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' loop
    execute 'drop function if exists ' || r.sig || ' cascade';
  end loop;
end $$;

drop type if exists staff_role, app_role, account_status, doc_status, load_status, offer_status, rate_type cascade;
drop sequence if exists load_seq, booking_seq, report_seq;
