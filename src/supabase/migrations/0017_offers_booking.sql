-- =====================================================================
-- 0017: transport company flow (book, offer, counter-offer, assign driver, add driver).
--   Everything goes through functions so the rules cannot be skipped from the app.
--   Offer states:  pending + counter_amount empty  = waiting for the sender
--                  pending + counter_amount filled = waiting for the transport company
--                  accepted | declined | withdrawn  = finished
--   Booking checks in this version (v1): sender is verified, and the company owner is verified.
--   (Vehicle and licence expiry checks are not used yet. Documents are checked when the account is approved.)
-- Safe to run more than once.
-- =====================================================================
alter table offers add column if not exists counter_amount  numeric;
alter table offers add column if not exists counter_message text;
alter table offers add column if not exists updated_at      timestamptz not null default now();
create unique index if not exists offers_one_open on offers (load_id, company_id) where status = 'pending';

-- let the fleet functions below link a driver to a company (the guard blocks this for normal users)
create or replace function profiles_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() and auth.uid() is not null
     and coalesce(current_setting('app.deleting_account', true), '') <> 'on'
     and coalesce(current_setting('app.fleet_change', true), '') <> 'on' then
    if tg_op = 'UPDATE' then
      if new.role <> old.role then raise exception 'Role cannot be changed'; end if;
      if new.status <> old.status and not (old.status = 'rejected' and new.status = 'pending') then
        raise exception 'Status can only be changed by staff'; end if;
      if new.member_role is distinct from old.member_role and new.company_id is not distinct from old.company_id then
        raise exception 'Member role cannot be changed'; end if;
    end if;
    if new.company_id is not null and new.company_id is distinct from (case when tg_op = 'UPDATE' then old.company_id end) then
      if exists (select 1 from profiles x where x.company_id = new.company_id and x.member_role = 'owner' and x.id <> new.id) then
        raise exception 'This company already has an owner'; end if;
      if new.member_role <> 'owner' then raise exception 'Only the first user can claim a company'; end if;
    end if;
  end if;
  return new;
end $$;

-- the company of a signed-in, verified transport company owner (null for anybody else)
create or replace function my_carrier_company() returns uuid language sql stable security definer set search_path = public as
$$ select company_id from profiles
   where user_id = auth.uid() and role = 'carrier' and member_role = 'owner' and status = 'verified' and company_id is not null
   limit 1 $$;

create or replace function notify(p_to uuid, p_kind text, p_title text, p_body text, p_data jsonb) returns void language sql security definer set search_path = public as
$$ insert into notifications (profile_id, kind, title, body, data) values (p_to, p_kind, p_title, p_body, coalesce(p_data, '{}'::jsonb)) $$;

-- internal: create the booking and close the load. Not callable from the app.
create or replace function make_booking(p_load text, p_company uuid, p_by uuid, p_rate numeric) returns text language plpgsql security definer set search_path = public as $$
declare l loads%rowtype; v_id text; v_company text;
begin
  select * into l from loads where id = p_load for update;
  if not found or l.status <> 'open' then raise exception 'This load is no longer available.'; end if;
  if not exists (select 1 from profiles where id = l.poster_id and status = 'verified') then raise exception 'The sender is not verified.'; end if;
  insert into bookings (load_id, company_id, booked_by, agreed_rate, events)
  values (p_load, p_company, p_by, p_rate, jsonb_build_array(jsonb_build_object('step', 0, 'at', now())))
  returning id into v_id;
  update loads set status = 'booked' where id = p_load;
  update offers set status = 'declined', updated_at = now() where load_id = p_load and status = 'pending';
  select name into v_company from companies where id = p_company;
  perform notify(l.poster_id, 'load_booked', 'Your load was booked', coalesce(v_company, 'A transport company') || ' booked ' || l.id || '.', jsonb_build_object('load_id', l.id));
  return v_id;
end $$;
revoke execute on function make_booking(text, uuid, uuid, numeric) from public, anon, authenticated;

-- book a load at the listed price
create or replace function book_load(p_load text) returns text language plpgsql security definer set search_path = public as $$
declare c uuid := my_carrier_company(); l loads%rowtype;
begin
  if c is null then raise exception 'Only a verified transport company can book loads.'; end if;
  select * into l from loads where id = p_load;
  if not found or l.status <> 'open' then raise exception 'This load is no longer available.'; end if;
  return make_booking(p_load, c, my_profile_id(), l.rate);
end $$;

-- send a price to the sender (only for loads marked negotiable)
create or replace function make_offer(p_load text, p_amount numeric, p_message text) returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := my_carrier_company(); l loads%rowtype; v_id uuid; v_msg text := nullif(btrim(coalesce(p_message, '')), '');
begin
  if c is null then raise exception 'Only a verified transport company can send offers.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above 0.'; end if;
  if v_msg is not null and char_length(v_msg) > 300 then raise exception 'Keep the message under 300 characters.'; end if;
  select * into l from loads where id = p_load;
  if not found or l.status <> 'open' then raise exception 'This load is no longer available.'; end if;
  if not l.negotiable then raise exception 'The price on this load is fixed. Book it instead.'; end if;
  if exists (select 1 from offers where load_id = p_load and company_id = c and status = 'pending') then
    raise exception 'You already have an offer on this load.'; end if;
  insert into offers (load_id, company_id, profile_id, amount, message) values (p_load, c, my_profile_id(), p_amount, v_msg) returning id into v_id;
  perform notify(l.poster_id, 'offer_received', 'New offer on ' || l.id, 'A transport company offered $' || p_amount::text || '.', jsonb_build_object('load_id', l.id));
  return v_id;
end $$;

-- the sender answers an offer: accept | decline | counter (with a new amount)
create or replace function respond_offer(p_offer uuid, p_action text, p_amount numeric, p_message text) returns text language plpgsql security definer set search_path = public as $$
declare o offers%rowtype; l loads%rowtype; v_msg text := nullif(btrim(coalesce(p_message, '')), '');
begin
  select * into o from offers where id = p_offer for update;
  if not found then raise exception 'Offer not found.'; end if;
  select * into l from loads where id = o.load_id;
  if l.poster_id is distinct from my_profile_id() then raise exception 'This is not your load.'; end if;
  if o.status <> 'pending' or o.counter_amount is not null then raise exception 'This offer is not waiting for you.'; end if;
  if v_msg is not null and char_length(v_msg) > 300 then raise exception 'Keep the message under 300 characters.'; end if;
  if p_action = 'accept' then
    update offers set status = 'accepted', updated_at = now() where id = o.id;
    perform make_booking(o.load_id, o.company_id, o.profile_id, o.amount);
    return 'accepted';
  elsif p_action = 'decline' then
    update offers set status = 'declined', updated_at = now() where id = o.id;
    perform notify(o.profile_id, 'offer_declined', 'Offer declined', 'The sender declined your offer on ' || l.id || '.', jsonb_build_object('load_id', l.id));
    return 'declined';
  elsif p_action = 'counter' then
    if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above 0.'; end if;
    update offers set counter_amount = p_amount, counter_message = v_msg, updated_at = now() where id = o.id;
    perform notify(o.profile_id, 'offer_countered', 'Counter offer on ' || l.id, 'The sender asked for $' || p_amount::text || '.', jsonb_build_object('load_id', l.id));
    return 'countered';
  end if;
  raise exception 'Unknown action.';
end $$;

-- the transport company answers the sender's counter: accept | decline
create or replace function answer_counter(p_offer uuid, p_action text) returns text language plpgsql security definer set search_path = public as $$
declare o offers%rowtype; l loads%rowtype;
begin
  select * into o from offers where id = p_offer for update;
  if not found then raise exception 'Offer not found.'; end if;
  if o.company_id is distinct from my_carrier_company() then raise exception 'This is not your offer.'; end if;
  if o.status <> 'pending' or o.counter_amount is null then raise exception 'There is no counter offer to answer.'; end if;
  select * into l from loads where id = o.load_id;
  if p_action = 'accept' then
    update offers set status = 'accepted', updated_at = now() where id = o.id;
    perform make_booking(o.load_id, o.company_id, my_profile_id(), o.counter_amount);
    return 'accepted';
  elsif p_action = 'decline' then
    update offers set status = 'declined', updated_at = now() where id = o.id;
    perform notify(l.poster_id, 'offer_declined', 'Counter declined', 'The transport company declined your counter on ' || l.id || '.', jsonb_build_object('load_id', l.id));
    return 'declined';
  end if;
  raise exception 'Unknown action.';
end $$;

create or replace function withdraw_offer(p_offer uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update offers set status = 'withdrawn', updated_at = now()
  where id = p_offer and company_id = my_carrier_company() and status = 'pending';
  if not found then raise exception 'Offer not found.'; end if;
end $$;

-- the company owner puts one of the company's drivers on a booking
create or replace function assign_driver(p_booking text, p_driver uuid) returns void language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; d profiles%rowtype;
begin
  select * into b from bookings where id = p_booking for update;
  if not found or b.company_id is distinct from my_carrier_company() then raise exception 'Booking not found.'; end if;
  if b.step >= 5 then raise exception 'This job is finished.'; end if;
  select * into d from profiles where id = p_driver;
  if not found or d.company_id is distinct from b.company_id or d.member_role <> 'driver' or d.status <> 'verified' then
    raise exception 'Pick one of your approved drivers.'; end if;
  update bookings set driver_id = d.id where id = b.id;
  perform notify(d.id, 'driver_assigned', 'New job for you', 'You were assigned to ' || b.load_id || '.', jsonb_build_object('load_id', b.load_id, 'booking_id', b.id));
end $$;

-- link an approved driver (who signed up on their own) to the company, found by the email they signed up with
create or replace function add_driver(p_email text) returns text language plpgsql security definer set search_path = public as $$
declare c uuid := my_carrier_company(); d profiles%rowtype;
begin
  if c is null then raise exception 'Only a verified transport company can add drivers.'; end if;
  select * into d from profiles where lower(email) = lower(btrim(coalesce(p_email, ''))) and role = 'driver';
  if not found then raise exception 'No driver account found with that email.'; end if;
  if d.status <> 'verified' then raise exception 'That driver is not approved yet.'; end if;
  if d.company_id is not null then raise exception 'That driver already works for a company.'; end if;
  perform set_config('app.fleet_change', 'on', true);
  update profiles set company_id = c, member_role = 'driver' where id = d.id;
  perform set_config('app.fleet_change', 'off', true);
  perform notify(d.id, 'driver_added', 'You were added to a company', 'You can now be assigned jobs.', '{}'::jsonb);
  return d.full_name;
end $$;

create or replace function remove_driver(p_driver uuid) returns void language plpgsql security definer set search_path = public as $$
declare c uuid := my_carrier_company();
begin
  if c is null then raise exception 'Only a verified transport company can remove drivers.'; end if;
  if exists (select 1 from bookings where driver_id = p_driver and step < 5) then raise exception 'This driver has a job in progress.'; end if;
  perform set_config('app.fleet_change', 'on', true);
  update profiles set company_id = null, member_role = 'owner' where id = p_driver and company_id = c and member_role = 'driver';
  perform set_config('app.fleet_change', 'off', true);
  if not found then raise exception 'Driver not found.'; end if;
end $$;

do $$
declare f text;
begin
  foreach f in array array['book_load(text)', 'make_offer(text, numeric, text)', 'respond_offer(uuid, text, numeric, text)', 'answer_counter(uuid, text)',
                           'withdraw_offer(uuid)', 'assign_driver(text, uuid)', 'add_driver(text)', 'remove_driver(uuid)', 'my_carrier_company()', 'notify(uuid, text, text, text, jsonb)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
-- notify() writes notifications for anybody, so it stays internal
revoke execute on function notify(uuid, text, text, text, jsonb) from authenticated;
