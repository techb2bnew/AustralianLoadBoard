-- =====================================================================
-- 0031: transport companies say which truck types they run (simple, no fleet yet)
--   companies.truck_types : e.g. {HR,HC}. The owner sets it in the app (Edit profile).
-- New load alerts (0030) now match on this list instead of the vehicles table.
-- Safe to run more than once.
-- =====================================================================
alter table companies add column if not exists truck_types text[] not null default '{}';
alter table companies drop constraint if exists companies_truck_types_valid;
alter table companies add constraint companies_truck_types_valid check (truck_types <@ array['HR', 'HC', 'MC', 'RT']);

create or replace function alert_new_load() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'open' or new.truck_type is null then return new; end if;
  perform notify(p.id, 'new_load', 'New load: ' || new.from_place || ' to ' || new.to_place,
                 'Pickup ' || to_char(new.pickup_date, 'DD Mon') || ' · ' || new.truck_type || ' truck needed.',
                 jsonb_build_object('load_id', new.id))
  from profiles p
  join companies c on c.id = p.company_id
  where p.role = 'carrier' and p.member_role = 'owner' and p.status = 'verified'
    and p.id is distinct from new.poster_id
    and new.truck_type = any (c.truck_types);
  return new;
exception when others then
  return new;
end $$;
