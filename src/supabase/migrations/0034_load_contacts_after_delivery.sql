-- =====================================================================
-- 0034: call buttons on a booked job (replaces 0033: numbers stay available after ePOD too)
--   load_contacts(load_id): the phone numbers the caller may call for this job. Only people who are part of
--   the load can ask, from the moment the load is booked (also after delivery, in case a call is needed later), and only these pairs:
--     poster (sender / broker)  -> the transport company owner
--     carrier owner / booker    -> the poster, and the assigned driver
--     driver                    -> the transport company owner
--   (the driver and the sender do not get each other's number; the carrier passes things on.)
-- Profiles stay private: the app only ever gets name, role label and phone from this function.
-- Safe to run more than once.
-- =====================================================================
create or replace function load_contacts(p_load_id text) returns table (label text, name text, phone text)
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := my_profile_id();
  l loads%rowtype;
  b bookings%rowtype;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select * into l from loads where id = p_load_id;
  if not found then return; end if;
  select * into b from bookings where load_id = l.id;
  if not found then return; end if;

  if l.poster_id = me then
    return query
      select 'Transport company'::text, coalesce(c.name || ' · ', '') || p.full_name, p.phone
      from profiles p left join companies c on c.id = p.company_id
      where p.company_id = b.company_id and p.member_role = 'owner' and nullif(p.phone, '') is not null limit 1;
  elsif b.driver_id = me then
    return query
      select 'Transport company'::text, coalesce(c.name || ' · ', '') || p.full_name, p.phone
      from profiles p left join companies c on c.id = p.company_id
      where p.company_id = b.company_id and p.member_role = 'owner' and nullif(p.phone, '') is not null limit 1;
  elsif b.booked_by = me or exists (select 1 from profiles o where o.id = me and o.company_id = b.company_id and o.member_role = 'owner') then
    return query
      select case pr.role when 'broker' then 'Broker' else 'Sender' end, pr.full_name, pr.phone
      from profiles pr where pr.id = l.poster_id and pr.id <> me and nullif(pr.phone, '') is not null;
    return query
      select 'Driver'::text, d.full_name, d.phone
      from profiles d where d.id = b.driver_id and d.id <> me and nullif(d.phone, '') is not null;
  end if;
end $$;
revoke execute on function load_contacts(text) from public, anon;
grant execute on function load_contacts(text) to authenticated;
