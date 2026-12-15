-- =====================================================================
-- 0018: broker as the middleman.
--   1. A verified broker can book, offer and answer counters on the board, same as a transport company
--      (functions book_load, make_offer, answer_counter, withdraw_offer now accept a carrier OR a broker owner).
--      Drivers and fleet stay transport-company only.
--   2. pass_to_carriers(): after the broker books a sender's load, they post a child load (parent_load_id)
--      with their own rate. Transport companies book that child; the broker answers its offers like a sender.
--   3. Progress of the child job is copied to the sender's booking, so the sender sees the real status.
-- Safe to run more than once.
-- =====================================================================
alter table loads add column if not exists parent_load_id text references loads(id);
create unique index if not exists loads_one_child on loads (parent_load_id) where parent_load_id is not null;

-- carrier OR broker owner (verified) -> their company; used for booking and offers only
create or replace function my_deal_company() returns uuid language sql stable security definer set search_path = public as
$$ select company_id from profiles
   where user_id = auth.uid() and role in ('carrier', 'broker') and member_role = 'owner' and status = 'verified' and company_id is not null
   limit 1 $$;
create or replace function my_broker_company() returns uuid language sql stable security definer set search_path = public as
$$ select company_id from profiles
   where user_id = auth.uid() and role = 'broker' and member_role = 'owner' and status = 'verified' and company_id is not null
   limit 1 $$;

create or replace function book_load(p_load text) returns text language plpgsql security definer set search_path = public as $$
declare c uuid := my_deal_company(); l loads%rowtype;
begin
  if c is null then raise exception 'Only a verified transport company or broker can book loads.'; end if;
  select * into l from loads where id = p_load;
  if not found or l.status <> 'open' then raise exception 'This load is no longer available.'; end if;
  if l.poster_id = my_profile_id() then raise exception 'You cannot book your own load.'; end if;
  return make_booking(p_load, c, my_profile_id(), l.rate);
end $$;

create or replace function make_offer(p_load text, p_amount numeric, p_message text) returns uuid language plpgsql security definer set search_path = public as $$
declare c uuid := my_deal_company(); l loads%rowtype; v_id uuid; v_msg text := nullif(btrim(coalesce(p_message, '')), '');
begin
  if c is null then raise exception 'Only a verified transport company or broker can send offers.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above 0.'; end if;
  if v_msg is not null and char_length(v_msg) > 300 then raise exception 'Keep the message under 300 characters.'; end if;
  select * into l from loads where id = p_load;
  if not found or l.status <> 'open' then raise exception 'This load is no longer available.'; end if;
  if l.poster_id = my_profile_id() then raise exception 'You cannot make an offer on your own load.'; end if;
  if not l.negotiable then raise exception 'The price on this load is fixed. Book it instead.'; end if;
  if exists (select 1 from offers where load_id = p_load and company_id = c and status = 'pending') then
    raise exception 'You already have an offer on this load.'; end if;
  insert into offers (load_id, company_id, profile_id, amount, message) values (p_load, c, my_profile_id(), p_amount, v_msg) returning id into v_id;
  perform notify(l.poster_id, 'offer_received', 'New offer on ' || l.id, 'An offer of $' || p_amount::text || ' came in.', jsonb_build_object('load_id', l.id));
  return v_id;
end $$;

create or replace function answer_counter(p_offer uuid, p_action text) returns text language plpgsql security definer set search_path = public as $$
declare o offers%rowtype; l loads%rowtype;
begin
  select * into o from offers where id = p_offer for update;
  if not found then raise exception 'Offer not found.'; end if;
  if o.company_id is distinct from my_deal_company() then raise exception 'This is not your offer.'; end if;
  if o.status <> 'pending' or o.counter_amount is null then raise exception 'There is no counter offer to answer.'; end if;
  select * into l from loads where id = o.load_id;
  if p_action = 'accept' then
    update offers set status = 'accepted', updated_at = now() where id = o.id;
    perform make_booking(o.load_id, o.company_id, my_profile_id(), o.counter_amount);
    return 'accepted';
  elsif p_action = 'decline' then
    update offers set status = 'declined', updated_at = now() where id = o.id;
    perform notify(l.poster_id, 'offer_declined', 'Counter declined', 'Your counter on ' || l.id || ' was declined.', jsonb_build_object('load_id', l.id));
    return 'declined';
  end if;
  raise exception 'Unknown action.';
end $$;

create or replace function withdraw_offer(p_offer uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update offers set status = 'withdrawn', updated_at = now()
  where id = p_offer and company_id = my_deal_company() and status = 'pending';
  if not found then raise exception 'Offer not found.'; end if;
end $$;

-- the broker passes a load they booked on to the transport companies, at their own rate
create or replace function pass_to_carriers(p_booking text, p_rate numeric, p_negotiable boolean) returns text language plpgsql security definer set search_path = public as $$
declare c uuid := my_broker_company(); b bookings%rowtype; p loads%rowtype; v_id text;
begin
  if c is null then raise exception 'Only a verified broker can pass loads on.'; end if;
  if p_rate is null or p_rate <= 0 then raise exception 'Enter a rate above 0.'; end if;
  select * into b from bookings where id = p_booking for update;
  if not found or b.company_id is distinct from c then raise exception 'Job not found.'; end if;
  if b.step >= 5 then raise exception 'This job is finished.'; end if;
  if exists (select 1 from loads where parent_load_id = b.load_id) then raise exception 'This load is already with the transport companies.'; end if;
  select * into p from loads where id = b.load_id;
  insert into loads (poster_id, receiver_id, category_id, from_place, to_place, from_lat, from_lng, to_lat, to_lng, pickup_date, delivery_date,
                     truck_type, weight_kg, litres, pallets, rate, rate_type, negotiable, notes, status, parent_load_id)
  values (my_profile_id(), p.receiver_id, p.category_id, p.from_place, p.to_place, p.from_lat, p.from_lng, p.to_lat, p.to_lng, p.pickup_date, p.delivery_date,
          p.truck_type, p.weight_kg, p.litres, p.pallets, p_rate, p.rate_type, coalesce(p_negotiable, false), p.notes, 'open', p.id)
  returning id into v_id;
  return v_id;
end $$;

-- when the child job moves, the sender's booking follows (and closes with it)
create or replace function sync_parent_booking() returns trigger language plpgsql security definer set search_path = public as $$
declare v_parent text;
begin
  if new.step is not distinct from old.step then return new; end if;
  select parent_load_id into v_parent from loads where id = new.load_id;
  if v_parent is null then return new; end if;
  update bookings set step = new.step, events = coalesce(events, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('step', new.step, 'at', now()))
  where load_id = v_parent and step = new.step - 1;
  if new.step >= 5 then update loads set status = 'closed' where id = v_parent; end if;
  return new;
end $$;
drop trigger if exists bookings_sync_parent on bookings;
create trigger bookings_sync_parent after update of step on bookings for each row execute function sync_parent_booking();

do $$
declare f text;
begin
  foreach f in array array['my_deal_company()', 'my_broker_company()', 'pass_to_carriers(text, numeric, boolean)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
