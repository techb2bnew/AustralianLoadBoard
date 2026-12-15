-- =====================================================================
-- 0019: move a job to its next step (driver of the job, or the company owner).
--   Steps: 0 Booked, 1 Dispatched, 2 Loaded, 3 In transit, 4 Delivered, 5 ePOD submitted.
--   Only one step at a time (also enforced by the bookings_step trigger). A driver can only move a job assigned to them.
-- Safe to run more than once.
-- =====================================================================
create or replace function advance_job(p_booking text) returns int language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; me uuid := my_profile_id(); v_new int; l loads%rowtype;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception 'Job not found.'; end if;
  if not (coalesce(b.driver_id = me, false) or coalesce(b.company_id = my_carrier_company(), false)) then raise exception 'Job not found.'; end if;
  if b.driver_id is null then raise exception 'Assign a driver before starting the job.'; end if;
  if b.step >= 5 then raise exception 'This job is already finished.'; end if;
  v_new := b.step + 1;
  update bookings set step = v_new, events = coalesce(events, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('step', v_new, 'at', now())) where id = b.id;
  select * into l from loads where id = b.load_id;
  if v_new = 5 then update loads set status = 'closed' where id = b.load_id; end if;
  perform notify(l.poster_id, 'job_step', 'Job update on ' || l.id, 'Your load is now: ' || (array['Booked','Dispatched','Loaded','In transit','Delivered','ePOD submitted'])[v_new + 1] || '.', jsonb_build_object('load_id', l.id));
  return v_new;
end $$;
revoke execute on function advance_job(text) from public, anon;
grant execute on function advance_job(text) to authenticated;
