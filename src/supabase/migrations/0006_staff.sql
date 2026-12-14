-- =====================================================================
-- 0006: staff management (Super Admin only). Safe to run more than once.
-- Adding / removing staff needs the auth admin API, so it goes through the "staff-admin" Edge Function.
-- Changing a role or a name is a plain table update, allowed for Super Admin by the policy below.
-- =====================================================================
drop policy if exists staff_update on staff;
create policy staff_update on staff for update
  using (staff_role() = 'super_admin') with check (staff_role() = 'super_admin');

create or replace function staff_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform write_audit('Added staff', new.name || ' (' || new.role || ')');
    return new;
  end if;

  if old.role = 'super_admin' and (tg_op = 'DELETE' or new.role <> 'super_admin')
     and not exists (select 1 from staff where role = 'super_admin' and id <> old.id) then
    raise exception 'There must always be at least one Super Admin';
  end if;

  if tg_op = 'UPDATE' then
    if auth.uid() = old.id and new.role <> old.role then raise exception 'You cannot change your own role'; end if;
    if new.id <> old.id or new.email <> old.email then raise exception 'Id and email cannot be changed here'; end if;
    if new.role <> old.role then perform write_audit('Changed staff role', old.name || ': ' || old.role || ' → ' || new.role); end if;
    return new;
  end if;

  perform write_audit('Removed staff', old.name || ' (' || old.role || ')');
  return old;
end $$;

drop trigger if exists staff_guard_ins on staff;
drop trigger if exists staff_guard_upd on staff;
drop trigger if exists staff_guard_del on staff;
create trigger staff_guard_ins after  insert on staff for each row execute function staff_guard();
create trigger staff_guard_upd before update on staff for each row execute function staff_guard();
create trigger staff_guard_del before delete on staff for each row execute function staff_guard();

-- A removed staff member must not be blocked by the documents / reports they reviewed: keep the row, clear the name.
alter table documents drop constraint if exists documents_reviewed_by_fkey;
alter table documents add constraint documents_reviewed_by_fkey foreign key (reviewed_by) references staff(id) on delete set null;
alter table reports drop constraint if exists reports_resolved_by_fkey;
alter table reports add constraint reports_resolved_by_fkey foreign key (resolved_by) references staff(id) on delete set null;

-- Realtime so the Staff screen updates live.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'staff') then
    alter publication supabase_realtime add table staff;
  end if;
end $$;
