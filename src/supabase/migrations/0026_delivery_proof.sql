-- =====================================================================
-- 0026: ePOD proof of delivery.
--   delivery_proofs : one row per booking (receiver name, note, 1-3 photo paths). Cannot be edited or deleted by app users.
--   bucket "pod"    : private, photos live in a folder named after the booking id.
--   submit_delivery_proof(booking, receiver, note, photos) : the driver of the job or the carrier owner submits the proof and
--                     the job moves to "ePOD submitted" in the same step. Step 5 cannot be reached without a proof.
--   Pass-on jobs: the sender's own booking gets a copy of the proof (same photos, no submitter), so the sender can see it
--                 without ever reading the carrier's booking.
--   Who can read: staff, the poster of the load, the booking company, the driver (table RLS follows booking visibility).
-- Safe to run more than once.
-- =====================================================================
create table if not exists delivery_proofs (
  booking_id    text primary key references bookings on delete cascade,
  receiver_name text not null check (char_length(receiver_name) between 2 and 80),
  note          text check (note is null or char_length(note) <= 300),
  photos        text[] not null check (cardinality(photos) between 1 and 3),
  submitted_by  uuid references profiles,
  submitted_at  timestamptz not null default now()
);
alter table delivery_proofs enable row level security;
drop policy if exists proofs_read on delivery_proofs;
create policy proofs_read on delivery_proofs for select to authenticated
  using (is_staff() or exists (select 1 from bookings b where b.id = booking_id));
revoke all on delivery_proofs from anon, authenticated;
grant select on delivery_proofs to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pod', 'pod', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists pod_read   on storage.objects;
drop policy if exists pod_upload on storage.objects;
create policy pod_read on storage.objects for select to authenticated
  using (bucket_id = 'pod' and (is_staff() or exists (select 1 from delivery_proofs p where name = any (p.photos))));
create policy pod_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'pod' and exists (
    select 1 from bookings b
    where b.id = (storage.foldername(name))[1] and b.step = 4
      and (b.driver_id = my_profile_id() or b.company_id = my_carrier_company())));

-- step 5 needs a proof
create or replace function advance_job(p_booking text) returns int language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; me uuid := my_profile_id(); v_new int; l loads%rowtype; v_owner uuid; v_title text; v_body text; v_data jsonb;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception 'Job not found.'; end if;
  if not (coalesce(b.driver_id = me, false) or coalesce(b.company_id = my_carrier_company(), false)) then raise exception 'Job not found.'; end if;
  if b.driver_id is null then raise exception 'Assign a driver before starting the job.'; end if;
  if b.step >= 5 then raise exception 'This job is already finished.'; end if;
  if b.step = 4 and not exists (select 1 from delivery_proofs where booking_id = b.id) then
    raise exception 'Add the proof of delivery first.'; end if;
  v_new := b.step + 1;
  update bookings set step = v_new, events = coalesce(events, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('step', v_new, 'at', now())) where id = b.id;
  select * into l from loads where id = b.load_id;
  if v_new = 5 then update loads set status = 'closed' where id = b.load_id; end if;

  v_title := case when v_new = 5 then 'Job completed' else 'Job update on ' || l.id end;
  v_body := job_step_text(l.id, v_new);
  v_data := jsonb_build_object('load_id', l.id, 'booking_id', b.id, 'step', v_new);
  select id into v_owner from profiles where company_id = b.company_id and member_role = 'owner' limit 1;
  if l.poster_id is distinct from me then perform notify(l.poster_id, 'job_step', v_title, v_body, v_data); end if;
  if v_owner is not null and v_owner is distinct from me and v_owner is distinct from l.poster_id then perform notify(v_owner, 'job_step', v_title, v_body, v_data); end if;
  if b.driver_id is distinct from me then perform notify(b.driver_id, 'job_step', v_title, v_body, v_data); end if;
  return v_new;
end $$;
revoke execute on function advance_job(text) from public, anon;
grant execute on function advance_job(text) to authenticated;

create or replace function submit_delivery_proof(p_booking text, p_receiver text, p_note text, p_photos text[]) returns int
language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; me uuid := my_profile_id(); v_recv text := btrim(coalesce(p_receiver, '')); v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_parent text; v_pb text; p text;
begin
  select * into b from bookings where id = p_booking for update;
  if not found then raise exception 'Job not found.'; end if;
  if not (coalesce(b.driver_id = me, false) or coalesce(b.company_id = my_carrier_company(), false)) then raise exception 'Job not found.'; end if;
  if b.step <> 4 then raise exception 'The job must be Delivered before you submit the proof.'; end if;
  if char_length(v_recv) < 2 or char_length(v_recv) > 80 then raise exception 'Enter the name of the person who received the load.'; end if;
  if v_note is not null and char_length(v_note) > 300 then raise exception 'The note is too long.'; end if;
  if p_photos is null or cardinality(p_photos) < 1 or cardinality(p_photos) > 3 then raise exception 'Add 1 to 3 photos.'; end if;
  foreach p in array p_photos loop
    if split_part(p, '/', 1) <> b.id or not exists (select 1 from storage.objects where bucket_id = 'pod' and name = p) then
      raise exception 'A photo did not upload. Please try again.'; end if;
  end loop;
  insert into delivery_proofs (booking_id, receiver_name, note, photos, submitted_by) values (b.id, v_recv, v_note, p_photos, me);
  -- pass-on job: the sender's booking gets the same proof (without who submitted it)
  select parent_load_id into v_parent from loads where id = b.load_id;
  if v_parent is not null then
    select id into v_pb from bookings where load_id = v_parent;
    if v_pb is not null then
      insert into delivery_proofs (booking_id, receiver_name, note, photos, submitted_by) values (v_pb, v_recv, v_note, p_photos, null) on conflict do nothing;
    end if;
  end if;
  return advance_job(p_booking);
end $$;
revoke execute on function submit_delivery_proof(text, text, text, text[]) from public, anon;
grant execute on function submit_delivery_proof(text, text, text, text[]) to authenticated;
