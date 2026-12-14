-- =====================================================================
-- 0002: API access + realtime. Run after 0001_schema.sql.
-- The project was created with "grant API access to new tables" OFF, so signed-in users
-- need explicit privileges. RLS (0001) still decides which rows each user can touch.
-- anon (not signed in) gets nothing.
-- =====================================================================
-- service_role is used by Edge Functions and server scripts (it bypasses RLS, never put it in a client).
grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on functions to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

-- Realtime: the admin panel and the app get live changes for these tables.
-- (RLS applies, so each user only receives rows they are allowed to see.)
do $$
declare t text;
begin
  foreach t in array array['profiles','loads','bookings','reports','load_categories',
                           'settings','audit_logs','notifications','messages','offers','documents']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
