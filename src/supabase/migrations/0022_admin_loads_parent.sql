-- 0022: the admin Loads page can tell a pass-on load (made by a broker) from the sender's own load.
-- Adds parent_load_id as the last column of admin_loads. Safe to run more than once.
create or replace view admin_loads with (security_invoker = true) as
select l.id, coalesce(cat.name, '') as category, l.from_place as "from", l.to_place as "to", l.pickup_date as pickup,
       l.rate, l.rate_type, l.negotiable, coalesce(pc.name, pp.full_name) as poster, l.status,
       l.delivery_date, l.truck_type, l.weight_kg, l.litres, l.pallets, l.notes, l.created_at, l.poster_id,
       l.parent_load_id
from loads l
join profiles pp on pp.id = l.poster_id
left join companies pc on pc.id = pp.company_id
left join load_categories cat on cat.id = l.category_id
order by l.created_at desc;
