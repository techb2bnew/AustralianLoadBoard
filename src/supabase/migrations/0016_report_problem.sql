-- =====================================================================
-- 0016: report a problem from the app.
--   report_load_party(load_id, reason): an app user reports the other side of a booked load.
--     - the poster (sender) reports the carrier company's owner
--     - the carrier / broker / driver on the booking reports the poster (sender)
--   The app never needs to know the other person's profile id (profiles are private).
--   Only people who are part of the load can report; one open report per person per load.
-- Safe to run more than once.
-- =====================================================================
create or replace function report_load_party(p_load_id text, p_reason text) returns text language plpgsql security definer set search_path = public as $$
declare
  me uuid := my_profile_id();
  l loads%rowtype;
  b bookings%rowtype;
  v_against uuid;
  v_id text;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if me is null then raise exception 'Not signed in'; end if;
  if char_length(v_reason) < 10 then raise exception 'Please describe the problem (at least 10 characters).'; end if;
  if char_length(v_reason) > 500 then raise exception 'Please keep it under 500 characters.'; end if;

  select * into l from loads where id = p_load_id;
  if not found then raise exception 'Load not found'; end if;
  select * into b from bookings where load_id = l.id;
  if not found then raise exception 'You can report once the load has been booked.'; end if;

  if l.poster_id = me then
    select id into v_against from profiles where company_id = b.company_id and member_role = 'owner' limit 1;
    if v_against is null then v_against := b.booked_by; end if;
  elsif b.driver_id = me or b.booked_by = me or b.company_id in (select my_company_ids()) then
    v_against := l.poster_id;
  else
    raise exception 'You are not part of this load.';
  end if;
  if v_against is null or v_against = me then raise exception 'Nobody to report on this load.'; end if;

  if exists (select 1 from reports where reporter_id = me and load_id = l.id and status = 'open') then
    raise exception 'You already have an open report on this load.';
  end if;

  insert into reports (reporter_id, against_id, load_id, reason) values (me, v_against, l.id, v_reason) returning id into v_id;
  return v_id;
end $$;
revoke execute on function report_load_party(text, text) from public, anon;
grant execute on function report_load_party(text, text) to authenticated;
