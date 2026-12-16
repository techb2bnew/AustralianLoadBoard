-- 0023: profile photo.
--   profiles.avatar_path : file path inside the private "avatars" bucket (folder = profile id)
--   a user can upload / replace / delete files in their own folder only; staff (can_manage) can read all
--   delete_my_account() also removes the photo file
-- Safe to run more than once.
alter table profiles add column if not exists avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists av_staff_read  on storage.objects;
drop policy if exists av_owner_read  on storage.objects;
drop policy if exists av_owner_write on storage.objects;
drop policy if exists av_owner_edit  on storage.objects;
drop policy if exists av_owner_del   on storage.objects;
create policy av_staff_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and can_manage());
create policy av_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = my_profile_id()::text);
create policy av_owner_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = my_profile_id()::text);
create policy av_owner_edit on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = my_profile_id()::text);
create policy av_owner_del on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = my_profile_id()::text);

-- delete_my_account(): same as 0014 plus the photo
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
  delete from storage.objects where bucket_id = 'avatars' and (storage.foldername(name))[1] = me.id::text;
  delete from documents where profile_id = me.id;
  perform set_config('app.deleting_account', 'on', true);
  update profiles set full_name = 'Deleted account', email = '', phone = null, push_tokens = '{}', avatar_path = null,
         status = 'suspended', reject_reason = 'Account deleted by the user', user_id = null
   where id = me.id;
  delete from notifications where profile_id = me.id;
  delete from auth.users where id = auth.uid();
end $$;

