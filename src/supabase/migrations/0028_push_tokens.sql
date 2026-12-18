-- 0028: push notifications (Firebase FCM).
--   device_tokens: one row per phone token, owned by a profile. Only the RPCs below and the server touch it.
--   register_device / unregister_device: the app saves and removes its own token (a token that moves to another
--   person on the same phone is handed over, never duplicated).
--   push_on_notification: after every new row in notifications, asks the send-push edge function to push it.
--   It stays OFF until a url and secret are put in push_config, and a push failure never blocks the notification.
-- Safe to run more than once.
create extension if not exists pg_net with schema extensions;

create table if not exists device_tokens (
  token       text primary key,
  profile_id  uuid not null references profiles(id) on delete cascade,
  platform    text not null check (platform in ('android', 'ios')),
  updated_at  timestamptz not null default now()
);
create index if not exists device_tokens_profile on device_tokens (profile_id);
alter table device_tokens enable row level security;
revoke all on device_tokens from anon, authenticated;

create table if not exists push_config (key text primary key, value text not null);
alter table push_config enable row level security;
revoke all on push_config from anon, authenticated;

create or replace function register_device(p_token text, p_platform text) returns void language plpgsql security definer set search_path = public as $$
declare me uuid := my_profile_id();
begin
  if me is null then raise exception 'Not signed in.'; end if;
  insert into device_tokens (token, profile_id, platform) values (p_token, me, p_platform)
  on conflict (token) do update set profile_id = me, platform = excluded.platform, updated_at = now();
end $$;

create or replace function unregister_device(p_token text) returns void language sql security definer set search_path = public as
$$ delete from device_tokens where token = p_token and profile_id = my_profile_id() $$;

revoke execute on function register_device(text, text), unregister_device(text) from public, anon;
grant execute on function register_device(text, text), unregister_device(text) to authenticated;

create or replace function push_on_notification() returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text;
begin
  select value into v_url from push_config where key = 'url';
  select value into v_secret from push_config where key = 'secret';
  if v_url is null or v_secret is null then return new; end if;
  if not exists (select 1 from device_tokens where profile_id = new.profile_id) then return new; end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body := jsonb_build_object('id', new.id, 'profile_id', new.profile_id, 'kind', new.kind, 'title', new.title, 'body', new.body, 'data', new.data)
  );
  return new;
exception when others then
  return new; -- a push problem must never stop the notification itself
end $$;

drop trigger if exists notifications_push on notifications;
create trigger notifications_push after insert on notifications for each row execute function push_on_notification();
