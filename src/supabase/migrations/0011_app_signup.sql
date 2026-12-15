-- =====================================================================
-- 0011: mobile app sign-up. The app passes role / full_name / phone as sign-up metadata and
-- this trigger creates the pending profile. Works with or without email confirmation (the app
-- has no session until the email is confirmed, so it cannot insert the profile itself).
--   - only the 4 app roles are accepted; staff accounts (no role metadata) are ignored
--   - status is always 'pending'; only staff can change it later (profiles_guard)
-- Safe to run more than once.
-- =====================================================================
create or replace function handle_new_app_user() returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb); r text := m ->> 'role';
begin
  if r in ('sender', 'broker', 'carrier', 'driver') and coalesce(btrim(m ->> 'full_name'), '') <> '' then
    insert into profiles (user_id, role, full_name, email, phone, status)
    values (new.id, r::app_role, btrim(m ->> 'full_name'), coalesce(new.email, ''), nullif(btrim(m ->> 'phone'), ''), 'pending')
    on conflict (user_id) do nothing;
  end if;
  return new;
end $$;
revoke execute on function handle_new_app_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_app on auth.users;
create trigger on_auth_user_created_app after insert on auth.users for each row execute function handle_new_app_user();
