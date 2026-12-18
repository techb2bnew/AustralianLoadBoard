-- =====================================================================
-- 0029: phone push alerts honour the Settings > Notifications switches
--   booking_updates : offers, bookings, driver assignment, job steps
--   new_load_alerts : new matching loads (kind 'new_load', for when that alert is built)
-- Switch OFF = no phone push for that group. The notification itself is still saved,
-- so the person still sees it inside the app's notification list.
-- (account_status_email and expiry_reminders were already honoured by 0004 / 0010.)
-- Safe to run more than once.
-- =====================================================================
create or replace function push_on_notification() returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text; v_sw jsonb;
begin
  select value into v_url from push_config where key = 'url';
  select value into v_secret from push_config where key = 'secret';
  if v_url is null or v_secret is null then return new; end if;
  select value into v_sw from settings where key = 'notifications';
  if new.kind in ('load_booked','offer_received','offer_declined','offer_countered','driver_assigned','driver_added','job_step')
     and not coalesce((v_sw ->> 'booking_updates')::boolean, true) then return new; end if;
  if new.kind = 'new_load' and not coalesce((v_sw ->> 'new_load_alerts')::boolean, true) then return new; end if;
  if not exists (select 1 from device_tokens where profile_id = new.profile_id) then return new; end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body := jsonb_build_object('id', new.id, 'profile_id', new.profile_id, 'kind', new.kind, 'title', new.title, 'body', new.body, 'data', new.data)
  );
  return new;
exception when others then
  return new;
end $$;
