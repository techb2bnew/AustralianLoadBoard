-- =====================================================================
-- 0013: mobile app sign-up now also sends business name, ABN and state.
-- Extends the trigger from 0011:
--   - state (NSW, VIC, QLD, SA, WA, TAS, NT, ACT) is saved on the profile; anything else is ignored
--   - for sender / broker / carrier: if a business name and an 11-digit ABN are sent, a company is created
--     and the person becomes its owner. Drivers only get a state.
--   - bad or missing values never block the sign-up; they are simply left empty
-- Safe to run more than once.
-- =====================================================================
create or replace function handle_new_app_user() returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := m ->> 'role';
  v_state text := upper(btrim(coalesce(m ->> 'state', '')));
  v_abn text := regexp_replace(coalesce(m ->> 'abn', ''), '\s', '', 'g');
  v_biz text := btrim(coalesce(m ->> 'business_name', ''));
  v_company uuid;
begin
  if r in ('sender', 'broker', 'carrier', 'driver') and coalesce(btrim(m ->> 'full_name'), '') <> ''
     and not exists (select 1 from profiles where user_id = new.id) then
    if v_state not in ('NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT') then v_state := null; end if;
    if r <> 'driver' and v_biz <> '' and v_abn ~ '^\d{11}$' then
      insert into companies (name, abn, phone, state)
      values (left(v_biz, 120), v_abn, nullif(btrim(m ->> 'phone'), ''), v_state)
      returning id into v_company;
    end if;
    insert into profiles (user_id, role, full_name, email, phone, state, company_id, member_role, status)
    values (new.id, r::app_role, btrim(m ->> 'full_name'), coalesce(new.email, ''), nullif(btrim(m ->> 'phone'), ''),
            v_state, v_company, 'owner', 'pending');
  end if;
  return new;
end $$;
revoke execute on function handle_new_app_user() from public, anon, authenticated;
