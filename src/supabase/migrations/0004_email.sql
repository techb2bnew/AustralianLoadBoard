-- 0004: email on approve / reject / suspend.
-- A trigger on notifications calls the send-email Edge Function (via pg_net) for account status changes.
-- Safe to run more than once. If the call fails, the approve/reject itself still succeeds.

create extension if not exists pg_net with schema extensions;

alter table notifications add column if not exists emailed_at  timestamptz;
alter table notifications add column if not exists email_error text;

create or replace function email_on_notification() returns trigger language plpgsql security definer
set search_path = public, extensions as $$
begin
  if new.kind in ('account_verified', 'account_rejected', 'account_suspended')
     and coalesce((select (value ->> 'account_status_email')::boolean from settings where key = 'notifications'), true) then
    begin
      perform net.http_post(
        url     := 'https://ofkkpbartguasidamtiw.supabase.co/functions/v1/send-email',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body    := jsonb_build_object('notification_id', new.id)
      );
    exception when others then
      update notifications set email_error = left(sqlerrm, 300) where id = new.id;
    end;
  end if;
  return new;
end $$;

drop trigger if exists notifications_email on notifications;
create trigger notifications_email after insert on notifications for each row execute function email_on_notification();
