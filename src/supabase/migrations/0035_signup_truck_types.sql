-- =====================================================================
-- 0035: truck types at sign-up, and shown to staff
--   - handle_new_app_user (from 0013) now also reads 'truck_types' (a list like ["HR","HC"]) for a
--     transport company and saves it on the new company. Unknown values are dropped; it never blocks sign-up.
--   - admin_accounts gets a truck_types column (last) so the admin panel can show it. View only.
-- Safe to run more than once.
-- =====================================================================
create or replace function handle_new_app_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := m ->> 'role';
  v_state text := upper(btrim(coalesce(m ->> 'state', '')));
  v_abn text := regexp_replace(coalesce(m ->> 'abn', ''), '\s', '', 'g');
  v_biz text := btrim(coalesce(m ->> 'business_name', ''));
  v_trucks text[] := '{}';
  v_company uuid;
begin
  if r in ('sender', 'broker', 'carrier', 'driver') and coalesce(btrim(m ->> 'full_name'), '') <> ''
     and not exists (select 1 from profiles where user_id = new.id) then
    if v_state not in ('NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT') then v_state := null; end if;
    if r = 'carrier' and jsonb_typeof(m -> 'truck_types') = 'array' then
      select coalesce(array_agg(distinct t), '{}') into v_trucks
      from jsonb_array_elements_text(m -> 'truck_types') t where t in ('HR', 'HC', 'MC', 'RT');
    end if;
    if r <> 'driver' and v_biz <> '' and v_abn ~ '^\d{11}$' then
      insert into companies (name, abn, phone, state, truck_types)
      values (left(v_biz, 120), v_abn, nullif(btrim(m ->> 'phone'), ''), v_state, v_trucks)
      returning id into v_company;
    end if;
    insert into profiles (user_id, role, full_name, email, phone, state, company_id, member_role, status)
    values (new.id, r::app_role, btrim(m ->> 'full_name'), coalesce(new.email, ''), nullif(btrim(m ->> 'phone'), ''),
            v_state, v_company, 'owner', 'pending');
  end if;
  return new;
end $$;
revoke execute on function handle_new_app_user() from public, anon, authenticated;

create or replace view admin_accounts with (security_invoker = true) as
select p.id, p.full_name as name, p.role, coalesce(c.name, '') as business, coalesce(c.abn, '') as abn,
       p.email, coalesce(p.phone, '') as phone, coalesce(p.state, '') as state, p.created_at as submitted,
       p.status, p.reject_reason as reason,
       coalesce((select array_agg(d.label order by d.created_at) from documents d where d.profile_id = p.id), '{}') as docs,
       case when p.licence_number is null then null else
         jsonb_build_object('number', p.licence_number, 'cls', p.licence_class, 'expiry', p.licence_expiry) end as licence,
       coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'label', d.label, 'kind', d.kind, 'status', d.status,
                                                      'expires_on', d.expires_on, 'path', d.storage_path) order by d.created_at)
                 from documents d where d.profile_id = p.id), '[]'::jsonb) as doc_items,
       coalesce(c.truck_types, '{}') as truck_types
from profiles p
left join companies c on c.id = p.company_id;
