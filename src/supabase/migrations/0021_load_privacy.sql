-- =====================================================================
-- 0021: who can read a load.
--   Before: any verified user could read every open AND booked load. That let a transport company follow
--   a pass-on load's parent_load_id to the sender's own load and see the sender's rate (the broker's margin).
--   Now:  - the board (open loads) is for verified brokers and transport companies only
--         - a booked load can be read only by its poster, the company that holds the booking, and the driver
--         - the history line of a pass-on no longer names the parent load
--   Senders therefore never see the carrier's side, and carriers never see the sender's side.
-- Safe to run more than once.
-- =====================================================================
create or replace function can_see_board() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where user_id = auth.uid() and status = 'verified' and role in ('carrier', 'broker')) $$;

-- reads bookings without going through their policy (bookings_read looks at loads, so a direct sub-select would loop forever)
create or replace function my_booked_load_ids() returns setof text language sql stable security definer set search_path = public as
$$ select load_id from bookings where company_id in (select my_company_ids()) or driver_id = my_profile_id() $$;

drop policy if exists loads_read on loads;
create policy loads_read on loads for select using (
  is_staff()
  or poster_id = my_profile_id()
  or (status = 'open' and can_see_board())
  or id in (select my_booked_load_ids())
);

-- history of a pass-on: keep the rate, drop the link to the sender's load
create or replace function trg_load_events() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.parent_load_id is not null then
      perform log_load_event(new.id, 'passed_on', new.rate, null, '{}'::jsonb);
    else
      perform log_load_event(new.id, 'posted', new.rate, null, jsonb_build_object('negotiable', new.negotiable));
    end if;
  elsif new.status = 'removed' and old.status <> 'removed' then
    perform log_load_event(new.id, 'removed', null, null, '{}'::jsonb);
  end if;
  return new;
end $$;
update load_events set data = data - 'parent' where kind = 'passed_on' and data ? 'parent';
