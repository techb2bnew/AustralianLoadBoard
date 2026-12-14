-- =====================================================================
-- 0005: private "documents" bucket + access rules + per-document review.
-- Run after 0004 is NOT needed (0004 is the email file and is paused). Safe to run more than once.
-- File path convention used by the app:  <profile_id>/<anything>.pdf|jpg|png|webp
--   - a user can upload / read / replace files inside their own folder only
--   - Super Admin and Support can read every file (Finance cannot)
--   - nobody can open a file by a plain link; the admin panel asks for a 5-minute signed link
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = 10485760,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

drop policy if exists docs_staff_read  on storage.objects;
drop policy if exists docs_owner_read  on storage.objects;
drop policy if exists docs_owner_write on storage.objects;
drop policy if exists docs_owner_edit  on storage.objects;
drop policy if exists docs_owner_del   on storage.objects;

create policy docs_staff_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and can_manage());
create policy docs_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = my_profile_id()::text);
create policy docs_owner_write on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = my_profile_id()::text);
create policy docs_owner_edit on storage.objects for update to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = my_profile_id()::text);
create policy docs_owner_del on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = my_profile_id()::text);

-- Reviewing a document: stamp who/when, and write it to the audit log.
create or replace function on_document_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and is_staff() then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
    perform write_audit(case new.status when 'verified' then 'Verified document' when 'rejected' then 'Rejected document' else 'Reopened document' end,
                        new.label || ' · ' || coalesce((select full_name from profiles where id = new.profile_id), ''));
  end if;
  return new;
end $$;
drop trigger if exists documents_review on documents;
create trigger documents_review before update of status on documents for each row execute function on_document_review();

-- admin_accounts: add the document list (id, label, kind, status, expiry, file path). New column goes last.
create or replace view admin_accounts with (security_invoker = true) as
select p.id, p.full_name as name, p.role, coalesce(c.name, '') as business, coalesce(c.abn, '') as abn,
       p.email, coalesce(p.phone, '') as phone, coalesce(p.state, '') as state, p.created_at as submitted,
       p.status, p.reject_reason as reason,
       coalesce((select array_agg(d.label order by d.created_at) from documents d where d.profile_id = p.id), '{}') as docs,
       case when p.licence_number is null then null else
         jsonb_build_object('number', p.licence_number, 'cls', p.licence_class, 'expiry', p.licence_expiry) end as licence,
       coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'label', d.label, 'kind', d.kind, 'status', d.status,
                                                      'expires_on', d.expires_on, 'path', d.storage_path) order by d.created_at)
                 from documents d where d.profile_id = p.id), '[]'::jsonb) as doc_items
from profiles p
left join companies c on c.id = p.company_id;
