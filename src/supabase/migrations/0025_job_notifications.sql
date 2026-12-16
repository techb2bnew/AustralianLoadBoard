-- 0025: job step notifications reach every side (never the person who moved the step).
--   advance_job: tells the load's poster (sender, or broker for a pass-on load), the carrier company owner and the driver.
--   Last step (ePOD submitted) sends "Job completed" instead of a step line.
--   sync_parent_booking: when a broker's pass-on job moves, the sender of the parent load gets the same update
--   (no carrier name, no carrier price: the sender never learns who or what the carrier side is).
-- Safe to run more than once.
create or replace function job_step_text(p_load text, p_step int) returns text language sql immutable as
$$ select case when p_step >= 5 then 'Job completed: ' || p_load || ' was delivered and the ePOD is submitted.'
               else p_load || ' is now: ' || (array['Booked','Dispatched','Loaded','In transit','Delivered','ePOD submitted'])[p_step + 1] || '.' end $$;

create or replace function advance_job(p_booking text) returns int language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; me uuid := my_profile_id(); v_new int; l loads%rowtype; v_owner uuid; v_title text; v_body text; v_data jsonb;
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

  v_title := case when v_new = 5 then 'Job completed' else 'Job update on ' || l.id end;
  v_body := job_step_text(l.id, v_new);
  v_data := jsonb_build_object('load_id', l.id, 'booking_id', b.id, 'step', v_new);
  select id into v_owner from profiles where company_id = b.company_id and member_role = 'owner' limit 1;
  if l.poster_id is distinct from me then perform notify(l.poster_id, 'job_step', v_title, v_body, v_data); end if;
  if v_owner is not null and v_owner is distinct from me and v_owner is distinct from l.poster_id then perform notify(v_owner, 'job_step', v_title, v_body, v_data); end if;
  if b.driver_id is distinct from me then perform notify(b.driver_id, 'job_step', v_title, v_body, v_data); end if;
  return v_new;
end $$;
revoke execute on function advance_job(text) from public, anon;
grant execute on function advance_job(text) to authenticated;

create or replace function sync_parent_booking() returns trigger language plpgsql security definer set search_path = public as $$
declare v_parent text; v_sender uuid;
begin
  if new.step is not distinct from old.step then return new; end if;
  select parent_load_id into v_parent from loads where id = new.load_id;
  if v_parent is null then return new; end if;
  update bookings set step = new.step, events = coalesce(events, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('step', new.step, 'at', now()))
  where load_id = v_parent and step = new.step - 1;
  if new.step >= 5 then update loads set status = 'closed' where id = v_parent; end if;
  select poster_id into v_sender from loads where id = v_parent;
  if v_sender is not null then
    perform notify(v_sender, 'job_step', case when new.step = 5 then 'Job completed' else 'Job update on ' || v_parent end,
                   job_step_text(v_parent, new.step), jsonb_build_object('load_id', v_parent, 'step', new.step));
  end if;
  return new;
end $$;
