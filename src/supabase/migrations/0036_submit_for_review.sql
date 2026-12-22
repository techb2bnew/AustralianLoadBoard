-- An account reaches the admin Verification queue only after the person presses "Submit for review".
--   profiles.submitted_at : when they submitted (null = still filling in)
--   submit_for_review()   : the only way the app can set it; every required document must be uploaded
alter table profiles add column if not exists submitted_at timestamptz;

-- Accounts that were already waiting with every required document uploaded count as submitted,
-- so they stay in the queue.
update profiles p
   set submitted_at = coalesce((select max(d.created_at) from documents d where d.profile_id = p.id), p.created_at)
 where p.submitted_at is null and p.status = 'pending'
   and not exists (
     select 1 from jsonb_array_elements_text(coalesce((select value -> p.role::text from settings where key = 'required_documents'), '[]'::jsonb)) k
      where coalesce((select d.status::text from documents d where d.profile_id = p.id and d.kind::text = k order by d.created_at desc limit 1), 'missing') in ('missing', 'rejected'));

create or replace function profiles_submit_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() and coalesce(current_setting('app.submitting', true), '') <> 'on' then
    if tg_op = 'INSERT' then new.submitted_at := null;
    else new.submitted_at := old.submitted_at;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_submit_guard on profiles;
create trigger profiles_submit_guard before insert or update on profiles for each row execute function profiles_submit_guard();

create or replace function submit_for_review() returns void language plpgsql security definer set search_path = public as $$
declare me profiles; missing int;
begin
  select * into me from profiles where user_id = auth.uid();
  if me.id is null then raise exception 'No account found'; end if;
  if me.status::text not in ('pending', 'rejected') then raise exception 'This account does not need review'; end if;
  select count(*) into missing
    from jsonb_array_elements_text(coalesce((select value -> me.role::text from settings where key = 'required_documents'), '[]'::jsonb)) k
   where coalesce((select d.status::text from documents d where d.profile_id = me.id and d.kind::text = k order by d.created_at desc limit 1), 'missing') in ('missing', 'rejected');
  if missing > 0 then raise exception 'Upload every document first'; end if;
  perform set_config('app.submitting', 'on', true);
  update profiles set submitted_at = now(), status = 'pending', reject_reason = null where id = me.id;
  perform set_config('app.submitting', '', true);
end $$;
revoke execute on function submit_for_review() from public, anon;
grant execute on function submit_for_review() to authenticated;

-- same view as 0035, with submitted_at added at the end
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
       coalesce(c.truck_types, '{}') as truck_types,
       p.submitted_at
from profiles p
left join companies c on c.id = p.company_id;
