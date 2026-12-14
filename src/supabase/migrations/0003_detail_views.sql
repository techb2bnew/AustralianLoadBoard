-- =====================================================================
-- 0003: extra columns on the admin views, for the Loads / Bookings / Reports detail screens.
-- Safe to run more than once. Existing columns keep their order; new ones are added at the end.
-- =====================================================================
create or replace view admin_loads with (security_invoker = true) as
select l.id, coalesce(cat.name, '') as category, l.from_place as "from", l.to_place as "to", l.pickup_date as pickup,
       l.rate, l.rate_type, l.negotiable, coalesce(pc.name, pp.full_name) as poster, l.status,
       l.delivery_date, l.truck_type, l.weight_kg, l.litres, l.pallets, l.notes, l.created_at, l.poster_id
from loads l
join profiles pp on pp.id = l.poster_id
left join companies pc on pc.id = pp.company_id
left join load_categories cat on cat.id = l.category_id
order by l.created_at desc;

create or replace view admin_bookings with (security_invoker = true) as
select b.id, b.load_id, l.from_place || ' → ' || l.to_place as route, c.name as carrier,
       coalesce(d.full_name, '—') as driver, b.step,
       b.events, b.agreed_rate, b.created_at, b.driver_id
from bookings b join loads l on l.id = b.load_id join companies c on c.id = b.company_id
left join profiles d on d.id = b.driver_id
order by b.created_at desc;

create or replace view admin_reports with (security_invoker = true) as
select r.id, ag.full_name as against, rp.full_name as "by", r.reason, r.created_at as date, r.status,
       r.load_id, r.against_id, r.reporter_id
from reports r join profiles ag on ag.id = r.against_id join profiles rp on rp.id = r.reporter_id
order by r.created_at desc;
