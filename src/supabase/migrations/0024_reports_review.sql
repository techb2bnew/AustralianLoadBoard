-- 0024: Reports review.
--   reports.resolve_note / resolved_at are new (resolved_by already existed).
--   A before-update trigger fills resolved_by + resolved_at when staff resolve a report and clears them on reopen,
--   so the app cannot forge who resolved it.
--   admin_reports gains roles, the load summary, the note and who/when resolved (new columns go last).
-- Safe to run more than once.
alter table reports add column if not exists resolve_note text;
alter table reports add column if not exists resolved_at timestamptz;

create or replace function reports_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'resolved' and old.status = 'open' then
    new.resolved_by := auth.uid(); new.resolved_at := now(); new.resolve_note := nullif(btrim(coalesce(new.resolve_note, '')), '');
  elsif new.status = 'open' and old.status = 'resolved' then
    new.resolved_by := null; new.resolved_at := null; new.resolve_note := null;
  end if;
  return new;
end $$;
drop trigger if exists reports_review on reports;
create trigger reports_review before update of status, resolve_note on reports for each row execute function reports_review();

create or replace function on_report_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'resolved' and old.status = 'open' then perform write_audit('Resolved report', new.id);
  elsif new.status = 'open' and old.status = 'resolved' then perform write_audit('Reopened report', new.id); end if;
  return new;
end $$;

create or replace view admin_reports with (security_invoker = true) as
select r.id, ag.full_name as against, rp.full_name as "by", r.reason, r.created_at as date, r.status,
       r.load_id, r.against_id, r.reporter_id,
       ag.role::text as against_role, rp.role::text as by_role,
       l.from_place as load_from, l.to_place as load_to, l.rate as load_rate, l.rate_type as load_rate_type, l.status as load_status,
       r.resolve_note, r.resolved_at, st.name as resolved_by_name
from reports r
join profiles ag on ag.id = r.against_id
join profiles rp on rp.id = r.reporter_id
left join loads l on l.id = r.load_id
left join staff st on st.id = r.resolved_by
order by r.created_at desc;
