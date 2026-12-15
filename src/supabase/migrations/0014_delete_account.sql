-- =====================================================================
-- 0014: a signed-in app user can delete their own account.
--   delete_my_account():
--     - refused while the user has a booked load / active booking (they must finish it first)
--     - their open loads are removed
--     - uploaded documents (rows and files) are deleted
--     - the profile is kept only as an anonymous record (so old loads, bookings and the audit log stay valid):
--       name "Deleted account", no email/phone, status suspended, no login link
--     - the login (auth.users) is deleted, so the email can be used to sign up again
-- Safe to run more than once.
-- =====================================================================
-- The guard from 0001 learns one exception: delete_my_account() may anonymise the profile.
create or replace function profiles_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() and auth.uid() is not null and coalesce(current_setting('app.deleting_account', true), '') <> 'on' then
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

create or replace function delete_my_account() returns void language plpgsql security definer set search_path = public as $$
declare
  me profiles%rowtype;
begin
  select * into me from profiles where user_id = auth.uid();
  if not found then raise exception 'No account'; end if;

  if exists (select 1 from loads where poster_id = me.id and status = 'booked')
     or exists (select 1 from bookings where (driver_id = me.id or booked_by = me.id) and step < 5) then
    raise exception 'You have a job in progress. Finish it before deleting your account.';
  end if;

  update loads set status = 'removed' where poster_id = me.id and status = 'open';
  delete from storage.objects where bucket_id = 'documents' and (storage.foldername(name))[1] = me.id::text;
  delete from documents where profile_id = me.id;
  perform set_config('app.deleting_account', 'on', true);
  update profiles set full_name = 'Deleted account', email = '', phone = null, push_tokens = '{}',
         status = 'suspended', reject_reason = 'Account deleted by the user', user_id = null
   where id = me.id;
  delete from notifications where profile_id = me.id;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;
