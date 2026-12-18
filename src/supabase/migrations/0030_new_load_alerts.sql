-- =====================================================================
-- 0030: new load alerts
-- When a new OPEN load is posted, every verified transport company owner that has a verified,
-- not-expired truck of the same truck type gets a 'new_load' notification (and a phone push,
-- unless the "New load alerts" switch in Settings is off - see 0029).
-- A problem here never stops the load from being posted. Safe to run more than once.
-- =====================================================================
create or replace function alert_new_load() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status <> 'open' or new.truck_type is null then return new; end if;
  perform notify(p.id, 'new_load', 'New load: ' || new.from_place || ' to ' || new.to_place,
                 'Pickup ' || to_char(new.pickup_date, 'DD Mon') || ' · ' || new.truck_type || ' truck needed.',
                 jsonb_build_object('load_id', new.id))
  from profiles p
  where p.role = 'carrier' and p.member_role = 'owner' and p.status = 'verified'
    and p.id is distinct from new.poster_id and p.company_id is not null
    and exists (select 1 from vehicles v
                where v.company_id = p.company_id and v.truck_type = new.truck_type
                  and v.status = 'verified' and v.expiry >= current_date);
  return new;
exception when others then
  return new;
end $$;

drop trigger if exists loads_new_load_alert on loads;
create trigger loads_new_load_alert after insert on loads for each row execute function alert_new_load();
