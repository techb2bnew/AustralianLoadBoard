-- =====================================================================
-- 0032: tell the person who sent a report when staff resolve it
-- When a report goes from open to resolved, the reporter gets a 'report_resolved' notification
-- (inbox + phone push). The staff note is the reply: the reporter sees it under My reports.
-- A problem here never blocks staff from resolving. Safe to run more than once.
-- =====================================================================
create or replace function notify_report_resolved() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'resolved' and old.status = 'open' then
    perform notify(new.reporter_id, 'report_resolved', 'Your report was reviewed',
                   'Our team looked at your report' || case when new.load_id is not null then ' on ' || new.load_id else '' end || '. Tap to see the response.',
                   jsonb_build_object('load_id', new.load_id, 'report_id', new.id));
  end if;
  return new;
exception when others then
  return new;
end $$;

drop trigger if exists reports_notify_resolved on reports;
create trigger reports_notify_resolved after update of status on reports for each row execute function notify_report_resolved();
