-- =====================================================================
-- 0009: expiry warnings. Safe to run more than once.
-- expiry_warnings() runs once a day (after daily_expiry_check) and writes in-app notifications:
--   * "expires in N days" for a driver licence or a document, N <= settings.expiry_warning_days
--   * "has expired" for a document whose date has passed
-- Each message is written once per item and date. Push and email read the same notifications later.
-- =====================================================================
create or replace function expiry_warnings() returns int language plpgsql security definer set search_path = public as $$
declare
  win int := coalesce((select (value #>> '{}')::int from settings where key = 'expiry_warning_days'), 30);
  n int := 0; c int;
begin
  -- driver licence: soon
  insert into notifications (profile_id, kind, title, body, data)
  select p.id, 'expiry_warning', 'Your driver licence expires in ' || (p.licence_expiry - current_date) || ' days',
         'Renew it before ' || to_char(p.licence_expiry, 'DD Mon YYYY') || ' to keep your account active.',
         jsonb_build_object('ref', 'licence', 'date', p.licence_expiry)
  from profiles p
  where p.status = 'verified' and p.licence_expiry between current_date and current_date + win
    and not exists (select 1 from notifications x where x.profile_id = p.id and x.kind = 'expiry_warning'
                    and x.data ->> 'ref' = 'licence' and x.data ->> 'date' = p.licence_expiry::text);
  get diagnostics c = row_count; n := n + c;

  -- documents: soon
  insert into notifications (profile_id, kind, title, body, data)
  select d.profile_id, 'expiry_warning', d.label || ' expires in ' || (d.expires_on - current_date) || ' days',
         'Upload a new copy before ' || to_char(d.expires_on, 'DD Mon YYYY') || '.',
         jsonb_build_object('ref', 'doc:' || d.id, 'date', d.expires_on)
  from documents d join profiles p on p.id = d.profile_id
  where p.status = 'verified' and d.status = 'verified' and d.expires_on between current_date and current_date + win
    and not exists (select 1 from notifications x where x.profile_id = d.profile_id and x.kind = 'expiry_warning'
                    and x.data ->> 'ref' = 'doc:' || d.id and x.data ->> 'date' = d.expires_on::text);
  get diagnostics c = row_count; n := n + c;

  -- documents: already expired
  insert into notifications (profile_id, kind, title, body, data)
  select d.profile_id, 'document_expired', d.label || ' has expired',
         'It expired on ' || to_char(d.expires_on, 'DD Mon YYYY') || '. Upload a new copy so staff can verify it.',
         jsonb_build_object('ref', 'doc:' || d.id, 'date', d.expires_on)
  from documents d join profiles p on p.id = d.profile_id
  where p.status = 'verified' and d.expires_on < current_date
    and not exists (select 1 from notifications x where x.profile_id = d.profile_id and x.kind = 'document_expired'
                    and x.data ->> 'ref' = 'doc:' || d.id and x.data ->> 'date' = d.expires_on::text);
  get diagnostics c = row_count; n := n + c;
  return n;
end $$;
revoke execute on function expiry_warnings() from public, anon, authenticated;

-- schedule: 16:30 UTC every day (30 minutes after the expiry check from 0007)
do $$ begin
  perform cron.unschedule('daily-expiry-warnings') where exists (select 1 from cron.job where jobname = 'daily-expiry-warnings');
end $$;
select cron.schedule('daily-expiry-warnings', '30 16 * * *', $$select public.expiry_warnings()$$);
