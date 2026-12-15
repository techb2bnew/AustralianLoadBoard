-- =====================================================================
-- 0020: load history. Every step of a load's life is written to load_events by database triggers,
--   so it cannot be skipped from the app:  posted, offer, counter, accepted, declined, withdrawn,
--   booked, driver, step, removed, passed_on.
--   Also lets the transport company counter the sender's counter (so a deal can go back and forth).
-- Who can read a load's history: staff, the sender who posted it, the company that made an offer or holds the booking, the driver.
-- Safe to run more than once.
-- =====================================================================
create table if not exists load_events (
  id         uuid primary key default gen_random_uuid(),
  seq        bigint generated always as identity,
  load_id    text not null references loads(id) on delete cascade,
  at         timestamptz not null default now(),
  kind       text not null,
  actor_id   uuid references profiles(id) on delete set null,
  actor_name text,
  actor_role text,
  amount     numeric,
  message    text,
  data       jsonb not null default '{}'::jsonb
);
create index if not exists load_events_load on load_events (load_id, seq);
alter table load_events enable row level security;

drop policy if exists load_events_read on load_events;
-- the sender (and staff) see everything on their load; a transport company or driver sees only its own side
-- (its own offers and booking, plus the posted / removed lines), never another company's offers
create policy load_events_read on load_events for select using (
  is_staff()
  or load_id in (select id from loads where poster_id = my_profile_id())
  or ((data->>'company_id')::uuid in (select my_company_ids()))
  or (kind in ('posted', 'passed_on', 'removed') and (
        load_id in (select load_id from offers where company_id in (select my_company_ids()))
        or load_id in (select load_id from bookings where company_id in (select my_company_ids()) or driver_id = my_profile_id())))
);
grant select on load_events to authenticated;
revoke insert, update, delete on load_events from authenticated, anon;
do $$ begin
  alter publication supabase_realtime add table public.load_events;
exception when duplicate_object then null; end $$;

-- internal writer used by the triggers below
create or replace function log_load_event(p_load text, p_kind text, p_amount numeric, p_message text, p_data jsonb) returns void language plpgsql security definer set search_path = public as $$
declare pr profiles%rowtype;
begin
  select * into pr from profiles where id = my_profile_id();
  insert into load_events (load_id, kind, actor_id, actor_name, actor_role, amount, message, data)
  values (p_load, p_kind, pr.id, coalesce(pr.full_name, 'System'), pr.role::text, p_amount, p_message, coalesce(p_data, '{}'::jsonb));
end $$;
revoke execute on function log_load_event(text, text, numeric, text, jsonb) from public, anon, authenticated;

-- ----- loads -----
create or replace function trg_load_events() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.parent_load_id is not null then
      perform log_load_event(new.id, 'passed_on', new.rate, null, jsonb_build_object('parent', new.parent_load_id));
    else
      perform log_load_event(new.id, 'posted', new.rate, null, jsonb_build_object('negotiable', new.negotiable));
    end if;
  elsif new.status = 'removed' and old.status <> 'removed' then
    perform log_load_event(new.id, 'removed', null, null, '{}'::jsonb);
  end if;
  return new;
end $$;
drop trigger if exists loads_events on loads;
create trigger loads_events after insert or update of status on loads for each row execute function trg_load_events();

-- ----- offers -----
create or replace function trg_offer_events() returns trigger language plpgsql security definer set search_path = public as $$
declare v_company text; v_auto boolean := coalesce(current_setting('app.auto_decline', true), '') = 'on';
begin
  select name into v_company from companies where id = new.company_id;
  if tg_op = 'INSERT' then
    perform log_load_event(new.load_id, 'offer', new.amount, new.message, jsonb_build_object('company_id', new.company_id, 'company', v_company));
  elsif new.status is distinct from old.status then
    perform log_load_event(new.load_id,
      case new.status when 'accepted' then 'accepted' when 'declined' then 'declined' else 'withdrawn' end,
      case when new.status = 'accepted' then coalesce(new.counter_amount, new.amount) else null end, null,
      jsonb_build_object('company_id', new.company_id, 'company', v_company, 'auto', v_auto));
  elsif new.counter_amount is not null and new.counter_amount is distinct from old.counter_amount then
    perform log_load_event(new.load_id, 'counter', new.counter_amount, new.counter_message, jsonb_build_object('company_id', new.company_id, 'company', v_company, 'by', 'sender'));
  elsif new.amount is distinct from old.amount then
    perform log_load_event(new.load_id, 'counter', new.amount, new.message, jsonb_build_object('company_id', new.company_id, 'company', v_company, 'by', 'company'));
  end if;
  return new;
end $$;
drop trigger if exists offers_events on offers;
create trigger offers_events after insert or update on offers for each row execute function trg_offer_events();

-- ----- bookings -----
create or replace function trg_booking_events() returns trigger language plpgsql security definer set search_path = public as $$
declare v_company text; v_driver text;
begin
  if tg_op = 'INSERT' then
    select name into v_company from companies where id = new.company_id;
    perform log_load_event(new.load_id, 'booked', new.agreed_rate, null, jsonb_build_object('company_id', new.company_id, 'company', v_company, 'booking', new.id));
  else
    if new.step is distinct from old.step then
      perform log_load_event(new.load_id, 'step', null, null,
        jsonb_build_object('company_id', new.company_id, 'step', new.step, 'label', (array['Booked','Dispatched','Loaded','In transit','Delivered','ePOD submitted'])[new.step + 1]));
    end if;
    if new.driver_id is distinct from old.driver_id and new.driver_id is not null then
      select full_name into v_driver from profiles where id = new.driver_id;
      perform log_load_event(new.load_id, 'driver', null, null, jsonb_build_object('company_id', new.company_id, 'driver', v_driver));
    end if;
  end if;
  return new;
end $$;
drop trigger if exists bookings_events on bookings;
create trigger bookings_events after insert or update of step, driver_id on bookings for each row execute function trg_booking_events();

-- booking an offer closes the other offers: mark those as automatic so the history says so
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
  perform set_config('app.auto_decline', 'on', true);
  update offers set status = 'declined', updated_at = now() where load_id = p_load and status = 'pending';
  perform set_config('app.auto_decline', 'off', true);
  select name into v_company from companies where id = p_company;
  perform notify(l.poster_id, 'load_booked', 'Your load was booked', coalesce(v_company, 'A transport company') || ' booked ' || l.id || '.', jsonb_build_object('load_id', l.id));
  return v_id;
end $$;
revoke execute on function make_booking(text, uuid, uuid, numeric) from public, anon, authenticated;

-- the accepted offer is marked accepted before make_booking runs, so it is not caught by the auto-decline above.

-- the transport company can accept, decline or counter the sender's counter
drop function if exists answer_counter(uuid, text);
create or replace function answer_counter(p_offer uuid, p_action text, p_amount numeric default null, p_message text default null) returns text language plpgsql security definer set search_path = public as $$
declare o offers%rowtype; l loads%rowtype; v_msg text := nullif(btrim(coalesce(p_message, '')), '');
begin
  select * into o from offers where id = p_offer for update;
  if not found then raise exception 'Offer not found.'; end if;
  if o.company_id is distinct from my_deal_company() then raise exception 'This is not your offer.'; end if;
  if o.status <> 'pending' or o.counter_amount is null then raise exception 'There is no counter offer to answer.'; end if;
  if v_msg is not null and char_length(v_msg) > 300 then raise exception 'Keep the message under 300 characters.'; end if;
  select * into l from loads where id = o.load_id;
  if p_action = 'accept' then
    update offers set status = 'accepted', updated_at = now() where id = o.id;
    perform make_booking(o.load_id, o.company_id, my_profile_id(), o.counter_amount);
    return 'accepted';
  elsif p_action = 'decline' then
    update offers set status = 'declined', updated_at = now() where id = o.id;
    perform notify(l.poster_id, 'offer_declined', 'Counter declined', 'Your counter on ' || l.id || ' was declined.', jsonb_build_object('load_id', l.id));
    return 'declined';
  elsif p_action = 'counter' then
    if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above 0.'; end if;
    update offers set amount = p_amount, message = v_msg, counter_amount = null, counter_message = null, updated_at = now() where id = o.id;
    perform notify(l.poster_id, 'offer_countered', 'New price on ' || l.id, 'The transport company now asks $' || p_amount::text || '.', jsonb_build_object('load_id', l.id));
    return 'countered';
  end if;
  raise exception 'Unknown action.';
end $$;
revoke execute on function answer_counter(uuid, text, numeric, text) from public, anon;
grant execute on function answer_counter(uuid, text, numeric, text) to authenticated;

-- history for loads that existed before this migration (only if a load has no events yet)
insert into load_events (load_id, at, kind, actor_id, actor_name, actor_role, amount, data)
select l.id, l.created_at, case when l.parent_load_id is null then 'posted' else 'passed_on' end, p.id, p.full_name, p.role::text, l.rate,
       case when l.parent_load_id is null then jsonb_build_object('negotiable', l.negotiable) else jsonb_build_object('parent', l.parent_load_id) end
from loads l left join profiles p on p.id = l.poster_id
where not exists (select 1 from load_events e where e.load_id = l.id);
insert into load_events (load_id, at, kind, amount, data)
select b.load_id, b.created_at, 'booked', b.agreed_rate, jsonb_build_object('company_id', b.company_id, 'company', c.name, 'booking', b.id)
from bookings b left join companies c on c.id = b.company_id
where not exists (select 1 from load_events e where e.load_id = b.load_id and e.kind = 'booked');
