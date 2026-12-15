-- =====================================================================
-- 0015: approving an account also marks its pending documents as verified.
-- Staff review the documents before approving, so an approved account should not keep showing
-- "waiting for review" on its documents in the app. Rejected documents stay rejected.
-- Also fixes accounts that were approved earlier with documents still pending.
-- Safe to run more than once.
-- =====================================================================
create or replace function verify_docs_on_approve() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'verified' and old.status is distinct from 'verified' then
    update documents set status = 'verified', reviewed_at = coalesce(reviewed_at, now())
     where profile_id = new.id and status = 'pending';
  end if;
  return new;
end $$;
drop trigger if exists profiles_verify_docs on profiles;
create trigger profiles_verify_docs after update of status on profiles for each row execute function verify_docs_on_approve();

update documents d set status = 'verified', reviewed_at = coalesce(d.reviewed_at, now())
  from profiles p where p.id = d.profile_id and p.status = 'verified' and d.status = 'pending';
