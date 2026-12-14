-- =====================================================================
-- Australian Load Board : core schema (admin panel + mobile app)
-- Run once in Supabase SQL Editor. Safe order: types -> tables -> functions -> RLS.
-- =====================================================================

-- ---------- types ----------
create type staff_role     as enum ('super_admin', 'support', 'finance');
create type app_role       as enum ('sender', 'broker', 'carrier', 'driver');
create type account_status as enum ('pending', 'verified', 'rejected', 'suspended');
create type doc_status     as enum ('pending', 'verified', 'rejected');
create type load_status    as enum ('open', 'booked', 'closed', 'removed');
create type offer_status   as enum ('pending', 'accepted', 'declined', 'withdrawn');
create type rate_type      as enum ('per km', 'per load', 'per pallet', 'per pallet space', 'per litre', 'tanker load');

create sequence load_seq    start 1050;
create sequence booking_seq start 505;
create sequence report_seq  start 22;

-- ---------- 1. staff (admin panel users) ----------
create table staff (
  id    uuid primary key references auth.users on delete cascade,
  name  text not null,
  email text not null,
  role  staff_role not null
);

-- ---------- 2. companies ----------
create table companies (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  abn        text not null,
  phone      text,
  address    text,
  state      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- 3. profiles (every app user: sender, broker, carrier, driver) ----------
-- Also holds: company link (company_id + member_role), driver licence, and push tokens.
create table profiles (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid unique references auth.users on delete cascade,
  role           app_role not null,
  full_name      text not null,
  email          text not null,
  phone          text,
  state          text,
  status         account_status not null default 'pending',
  reject_reason  text,
  company_id     uuid references companies on delete set null,
  member_role    text not null default 'owner' check (member_role in ('owner', 'driver', 'staff')),
  licence_number text,
  licence_class  text check (licence_class in ('C', 'LR', 'MR', 'HR', 'HC', 'MC')),
  licence_state  text,
  licence_expiry date,
  push_tokens    text[] not null default '{}',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------- 4. vehicles (units = prime mover and trailers, each with rego and expiry) ----------
create table vehicles (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references companies on delete cascade,
  truck_type      text not null check (truck_type in ('HR', 'HC', 'MC', 'RT')),
  nickname        text,
  capacity_litres int,
  status          doc_status not null default 'pending',
  expiry          date not null,
  units           jsonb not null default '[]',   -- [{kind, rego, state, expiry}]
  created_at      timestamptz not null default now()
);

-- ---------- 5. documents (uploaded files; the file itself lives in Storage) ----------
create table documents (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles on delete cascade,
  company_id   uuid references companies on delete cascade,
  vehicle_id   uuid references vehicles on delete cascade,
  kind         text not null,   -- abn_certificate, insurance, rego, licence_photo, profile_photo, broker_licence, other
  label        text not null,
  storage_path text,
  status       doc_status not null default 'pending',
  expires_on   date,
  reviewed_by  uuid references staff,
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now()
);

-- ---------- 6. load_categories ----------
create table load_categories (
  id      uuid primary key default gen_random_uuid(),
  name    text not null unique,
  special boolean not null default false,
  enabled boolean not null default true,
  sort    int not null default 0
);

-- ---------- 7. loads ----------
create table loads (
  id            text primary key default ('L-' || nextval('load_seq')),
  poster_id     uuid not null references profiles,
  receiver_id   uuid references profiles,
  category_id   uuid references load_categories,
  from_place    text not null,
  to_place      text not null,
  from_lat      numeric, from_lng numeric, to_lat numeric, to_lng numeric,
  pickup_date   date not null,
  delivery_date date,
  truck_type    text check (truck_type in ('HR', 'HC', 'MC', 'RT')),
  weight_kg     int,
  litres        int,
  pallets       int,
  rate          numeric not null,
  rate_type     rate_type not null,
  negotiable    boolean not null default false,
  notes         text,
  status        load_status not null default 'open',
  created_at    timestamptz not null default now()
);
create index on loads (status, pickup_date);

-- ---------- 8. offers (counter-offers) ----------
create table offers (
  id         uuid primary key default gen_random_uuid(),
  load_id    text not null references loads on delete cascade,
  company_id uuid not null references companies,
  profile_id uuid not null references profiles,
  amount     numeric not null,
  message    text,
  status     offer_status not null default 'pending',
  created_at timestamptz not null default now()
);

-- ---------- 9. bookings (events = job timeline: step, time, location, ePOD) ----------
create table bookings (
  id         text primary key default ('B-' || nextval('booking_seq')),
  load_id    text not null unique references loads,
  company_id uuid not null references companies,
  driver_id  uuid references profiles,
  booked_by  uuid references profiles,
  agreed_rate numeric,
  step       smallint not null default 0 check (step between 0 and 5), -- Booked..ePOD submitted
  events     jsonb not null default '[]',
  created_at timestamptz not null default now()
);

-- ---------- 10. messages (chat on a load) ----------
create table messages (
  id           uuid primary key default gen_random_uuid(),
  load_id      text not null references loads on delete cascade,
  sender_id    uuid not null references profiles,
  recipient_id uuid not null references profiles,
  body         text not null,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);

-- ---------- 11. notifications (in-app; push + email are sent from these) ----------
create table notifications (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles on delete cascade,
  kind       text not null,
  title      text not null,
  body       text,
  data       jsonb not null default '{}',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (profile_id, created_at desc);

-- ---------- 12. reviews ----------
create table reviews (
  id           uuid primary key default gen_random_uuid(),
  booking_id   text not null references bookings on delete cascade,
  from_profile uuid not null references profiles,
  to_profile   uuid not null references profiles,
  rating       smallint not null check (rating between 1 and 5),
  comment      text,
  created_at   timestamptz not null default now(),
  unique (booking_id, from_profile)
);

-- ---------- 13. reports (complaints) ----------
create table reports (
  id              text primary key default ('R-' || nextval('report_seq')),
  reporter_id     uuid not null references profiles,
  against_id      uuid not null references profiles,
  load_id         text references loads,
  reason          text not null,
  status          text not null default 'open' check (status in ('open', 'resolved')),
  resolved_by     uuid references staff,
  created_at      timestamptz not null default now()
);

-- ---------- 14. settings + 15. audit_logs ----------
create table settings (
  key   text primary key,
  value jsonb not null
);
create table audit_logs (
  id        uuid primary key default gen_random_uuid(),
  at        timestamptz not null default now(),
  actor_id  uuid,
  actor     text not null,
  action    text not null,
  target    text not null
);
create index on audit_logs (at desc);

-- =====================================================================
-- helper functions
-- =====================================================================
create function is_staff() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from staff where id = auth.uid()) $$;

create function staff_role() returns staff_role language sql stable security definer set search_path = public as
$$ select role from staff where id = auth.uid() $$;

create function can_manage() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(staff_role() in ('super_admin', 'support'), false) $$;

create function my_profile_id() returns uuid language sql stable security definer set search_path = public as
$$ select id from profiles where user_id = auth.uid() $$;

create function is_verified() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where user_id = auth.uid() and status = 'verified') $$;

create function my_company_ids() returns setof uuid language sql stable security definer set search_path = public as
$$ select company_id from profiles where user_id = auth.uid() and company_id is not null $$;

create function owns_company(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where user_id = auth.uid() and company_id = c and member_role = 'owner') $$;

-- ---------- ABN checksum (behind the settings switch, default OFF) ----------
create function abn_checksum_valid(abn text) returns boolean language plpgsql immutable as $$
declare d text := regexp_replace(abn, '\s', '', 'g');
        w int[] := array[10,1,3,5,7,9,11,13,15,17,19];
        s int := 0; i int;
begin
  if d !~ '^\d{11}$' then return false; end if;
  for i in 1..11 loop
    s := s + (substr(d, i, 1)::int - case when i = 1 then 1 else 0 end) * w[i];
  end loop;
  return s % 89 = 0;
end $$;

create function validate_abn(abn text) returns boolean language sql stable as $$
  select case
    when regexp_replace(abn, '\s', '', 'g') !~ '^\d{11}$' then false
    when coalesce((select value = 'true'::jsonb from settings where key = 'abn_check_enabled'), false)
      then abn_checksum_valid(abn)
    else true end
$$;

create function companies_abn_guard() returns trigger language plpgsql as $$
begin
  if not validate_abn(new.abn) then raise exception 'Invalid ABN'; end if;
  new.abn := regexp_replace(new.abn, '\s', '', 'g');
  return new;
end $$;
create trigger companies_abn before insert or update of abn on companies for each row execute function companies_abn_guard();

-- ---------- updated_at ----------
create function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger profiles_touch  before update on profiles  for each row execute function touch_updated_at();
create trigger companies_touch before update on companies for each row execute function touch_updated_at();

-- ---------- licence / truck rules ----------
create function licence_rank(c text) returns int language sql immutable as
$$ select case c when 'C' then 1 when 'LR' then 2 when 'MR' then 3 when 'HR' then 4 when 'HC' then 5 when 'MC' then 6 end $$;

create function required_rank(t text) returns int language sql immutable as
$$ select case t when 'HR' then 4 when 'HC' then 5 when 'MC' then 6 when 'RT' then 6 end $$;

-- Returns the reasons a company cannot book a load. Empty array = all gates pass.
create function check_booking_gates(p_load text, p_company uuid) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare l loads%rowtype; reasons text[] := '{}';
begin
  select * into l from loads where id = p_load;
  if not found then return array['Load not found']; end if;
  if not exists (select 1 from profiles where id = l.poster_id and status = 'verified') then
    reasons := array_append(reasons, 'The sender is not verified'::text); end if;
  if l.receiver_id is not null and not exists (select 1 from profiles where id = l.receiver_id and status = 'verified') then
    reasons := array_append(reasons, 'The receiver is not verified'::text); end if;
  if not exists (
    select 1 from profiles p
    where p.company_id = p_company and p.member_role in ('driver', 'owner')
      and p.status = 'verified' and p.licence_expiry >= current_date
      and licence_rank(p.licence_class) >= coalesce(required_rank(l.truck_type), 0)
  ) then reasons := array_append(reasons, 'No approved driver with a valid licence of the right class'::text); end if;
  if not exists (
    select 1 from vehicles v
    where v.company_id = p_company and v.status = 'verified' and v.expiry >= current_date
      and (l.truck_type is null or v.truck_type = l.truck_type)
      and (l.litres is null or coalesce(v.capacity_litres, 0) >= l.litres)
      and not exists (select 1 from jsonb_array_elements(v.units) u where (u->>'expiry')::date < current_date)
  ) then reasons := array_append(reasons, 'No verified, in-date vehicle that matches this load'::text); end if;
  return reasons;
end $$;

-- Daily job: suspend drivers whose licence has expired.
create function daily_expiry_check() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with s as (
    update profiles p set status = 'suspended', reject_reason = 'Licence expired'
    where p.status = 'verified' and p.licence_expiry < current_date
    returning p.id)
  select count(*) into n from s;
  return n;
end $$;

-- ---------- guards ----------
-- Users may not change their own role/status (except resubmitting after a rejection),
-- and may only claim a company that has no owner yet. Staff and the server are not limited.
create function profiles_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() and auth.uid() is not null then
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
create trigger profiles_guard before insert or update on profiles for each row execute function profiles_guard();

-- Job steps only move forward, one at a time.
create function bookings_step_guard() returns trigger language plpgsql as $$
begin
  if new.step <> old.step and new.step <> old.step + 1 then raise exception 'Job steps move one at a time'; end if;
  return new;
end $$;
create trigger bookings_step before update on bookings for each row execute function bookings_step_guard();

-- ---------- audit + notifications (server-side, cannot be skipped) ----------
create function write_audit(p_action text, p_target text) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs (actor_id, actor, action, target)
  values (auth.uid(), coalesce((select name from staff where id = auth.uid()), 'System'), p_action, p_target);
end $$;

create function role_label(r app_role) returns text language sql immutable as
$$ select case r when 'sender' then 'Sender' when 'broker' then 'Broker' when 'carrier' then 'Transport company' else 'Driver' end $$;

create function on_profile_status() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and is_staff() then
    perform write_audit(case new.status when 'verified' then 'Approved' when 'rejected' then 'Rejected'
                        when 'suspended' then 'Suspended' else 'Reopened' end,
                        new.full_name || ' (' || role_label(new.role) || ')');
    insert into notifications (profile_id, kind, title, body)
    values (new.id, 'account_' || new.status,
      case new.status when 'verified' then 'Your account is approved' when 'rejected' then 'Your account was not approved'
                      when 'suspended' then 'Your account is suspended' else 'Your account is under review' end,
      coalesce(new.reject_reason, case new.status when 'verified' then 'You can now post and book loads.' else null end));
  end if;
  return new;
end $$;
create trigger profiles_status after update of status on profiles for each row execute function on_profile_status();

create function on_load_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'removed' and old.status <> 'removed' and is_staff() then perform write_audit('Removed load', new.id); end if;
  return new;
end $$;
create trigger loads_audit after update of status on loads for each row execute function on_load_change();

create function on_category_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then perform write_audit('Added category', new.name);
  elsif new.enabled is distinct from old.enabled then
    perform write_audit(case when new.enabled then 'Enabled category' else 'Disabled category' end, new.name);
  end if;
  return new;
end $$;
create trigger categories_audit after insert or update on load_categories for each row execute function on_category_change();

create function on_report_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'resolved' and old.status = 'open' then perform write_audit('Resolved report', new.id); end if;
  return new;
end $$;
create trigger reports_audit after update of status on reports for each row execute function on_report_change();

create function on_setting_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if is_staff() then perform write_audit('Changed settings', new.key); end if;
  return new;
end $$;
create trigger settings_audit after update on settings for each row execute function on_setting_change();

-- =====================================================================
-- views for the admin panel (they respect RLS of the caller)
-- =====================================================================
create view admin_accounts with (security_invoker = true) as
select p.id, p.full_name as name, p.role, coalesce(c.name, '') as business, coalesce(c.abn, '') as abn,
       p.email, coalesce(p.phone, '') as phone, coalesce(p.state, '') as state, p.created_at as submitted,
       p.status, p.reject_reason as reason,
       coalesce((select array_agg(d.label order by d.created_at) from documents d where d.profile_id = p.id), '{}') as docs,
       case when p.licence_number is null then null else
         jsonb_build_object('number', p.licence_number, 'cls', p.licence_class, 'expiry', p.licence_expiry) end as licence
from profiles p
left join companies c on c.id = p.company_id;

create view admin_loads with (security_invoker = true) as
select l.id, coalesce(cat.name, '') as category, l.from_place as "from", l.to_place as "to", l.pickup_date as pickup,
       l.rate, l.rate_type, l.negotiable, coalesce(pc.name, pp.full_name) as poster, l.status
from loads l
join profiles pp on pp.id = l.poster_id
left join companies pc on pc.id = pp.company_id
left join load_categories cat on cat.id = l.category_id
order by l.created_at desc;

create view admin_bookings with (security_invoker = true) as
select b.id, b.load_id, l.from_place || ' → ' || l.to_place as route, c.name as carrier,
       coalesce(d.full_name, '—') as driver, b.step
from bookings b join loads l on l.id = b.load_id join companies c on c.id = b.company_id
left join profiles d on d.id = b.driver_id
order by b.created_at desc;

create view admin_reports with (security_invoker = true) as
select r.id, ag.full_name as against, rp.full_name as "by", r.reason, r.created_at as date, r.status
from reports r join profiles ag on ag.id = r.against_id join profiles rp on rp.id = r.reporter_id
order by r.created_at desc;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table staff enable row level security;
alter table profiles enable row level security;
alter table companies enable row level security;
alter table vehicles enable row level security;
alter table documents enable row level security;
alter table load_categories enable row level security;
alter table loads enable row level security;
alter table offers enable row level security;
alter table bookings enable row level security;
alter table messages enable row level security;
alter table notifications enable row level security;
alter table reviews enable row level security;
alter table reports enable row level security;
alter table settings enable row level security;
alter table audit_logs enable row level security;

-- staff
create policy staff_read on staff for select using (id = auth.uid() or staff_role() = 'super_admin');

-- profiles
create policy profiles_read   on profiles for select using (is_staff() or user_id = auth.uid() or company_id in (select my_company_ids()));
create policy profiles_insert on profiles for insert with check (user_id = auth.uid() and status = 'pending');
create policy profiles_update on profiles for update using (user_id = auth.uid() or can_manage());

-- companies
create policy companies_read   on companies for select using (is_staff() or is_verified() or id in (select my_company_ids()));
create policy companies_insert on companies for insert with check (auth.uid() is not null);
create policy companies_update on companies for update using (owns_company(id) or can_manage());

-- vehicles
create policy vehicles_read  on vehicles for select using (is_staff() or company_id in (select my_company_ids()));
create policy vehicles_write on vehicles for all using (owns_company(company_id) or can_manage()) with check (owns_company(company_id) or can_manage());

-- documents
create policy docs_read   on documents for select using (is_staff() or profile_id = my_profile_id());
create policy docs_insert on documents for insert with check (profile_id = my_profile_id());
create policy docs_update on documents for update using (can_manage());

-- categories
create policy cats_read  on load_categories for select using (auth.uid() is not null);
create policy cats_write on load_categories for all using (staff_role() = 'super_admin') with check (staff_role() = 'super_admin');

-- loads
create policy loads_read on loads for select using (is_staff() or poster_id = my_profile_id()
  or (status in ('open', 'booked') and is_verified()));
create policy loads_insert on loads for insert with check (poster_id = my_profile_id() and is_verified());
create policy loads_update on loads for update using (poster_id = my_profile_id() or can_manage());

-- offers
create policy offers_read on offers for select using (is_staff() or company_id in (select my_company_ids())
  or load_id in (select id from loads where poster_id = my_profile_id()));
create policy offers_insert on offers for insert with check (profile_id = my_profile_id() and company_id in (select my_company_ids()));
create policy offers_update on offers for update using (profile_id = my_profile_id()
  or load_id in (select id from loads where poster_id = my_profile_id()));

-- bookings and events
create policy bookings_read on bookings for select using (is_staff() or company_id in (select my_company_ids())
  or driver_id = my_profile_id() or load_id in (select id from loads where poster_id = my_profile_id()));
create policy bookings_insert on bookings for insert with check (company_id in (select my_company_ids())
  and cardinality(check_booking_gates(load_id, company_id)) = 0);
create policy bookings_update on bookings for update using (company_id in (select my_company_ids()) or driver_id = my_profile_id());

-- messages, notifications, reviews
create policy msgs_read   on messages for select using (sender_id = my_profile_id() or recipient_id = my_profile_id());
create policy msgs_insert on messages for insert with check (sender_id = my_profile_id());
create policy msgs_update on messages for update using (recipient_id = my_profile_id());
create policy notif_read   on notifications for select using (profile_id = my_profile_id());
create policy notif_update on notifications for update using (profile_id = my_profile_id());
create policy reviews_read   on reviews for select using (is_staff() or is_verified());
create policy reviews_insert on reviews for insert with check (from_profile = my_profile_id());

-- reports
create policy reports_read   on reports for select using (is_staff() or reporter_id = my_profile_id());
create policy reports_insert on reports for insert with check (reporter_id = my_profile_id());
create policy reports_update on reports for update using (can_manage());

-- settings and audit
create policy settings_read  on settings for select using (auth.uid() is not null);
create policy settings_write on settings for update using (staff_role() = 'super_admin') with check (staff_role() = 'super_admin');
create policy audit_read on audit_logs for select using (staff_role() = 'super_admin');
