-- =====================================================================
-- 0010: new settings (safe to run more than once)
--   required_documents : which document kinds each role must upload
--   contact            : public contact details (email, phone, address, hours, privacy_email)
--   notifications      : on/off switches per kind of notification
-- public_contact() lets the public Contact and Privacy pages read ONLY the contact details without login.
-- expiry_warnings() now honours the notifications.expiry_reminders switch.
-- =====================================================================
insert into settings (key, value) values
  ('required_documents', '{"sender":["abn_certificate"],"broker":["abn_certificate"],"carrier":["abn_certificate","insurance","rego"],"driver":["licence_photo","profile_photo"]}'::jsonb),
  ('contact',            '{"email":"","phone":"","address":"","hours":"","privacy_email":""}'::jsonb),
  ('notifications',      '{"account_status_email":true,"expiry_reminders":true,"new_load_alerts":true,"booking_updates":true}'::jsonb)
on conflict (key) do nothing;

create or replace function public_contact() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from settings where key = 'contact'), '{}'::jsonb)
$$;
revoke all on function public_contact() from public;
grant execute on function public_contact() to anon, authenticated;

-- expiry_warnings(): skip everything when the switch is off
do $$
declare src text;
begin
  select pg_get_functiondef('public.expiry_warnings()'::regprocedure) into src;
  if src not like '%expiry_reminders%' then
    src := replace(src, E'  n int := 0; c int;\nbegin\n',
      E'  n int := 0; c int;\nbegin\n  if not coalesce((select (value ->> ''expiry_reminders'')::boolean from settings where key = ''notifications''), true) then return 0; end if;\n');
    execute src;
    revoke execute on function public.expiry_warnings() from public, anon, authenticated;
  end if;
end $$;
