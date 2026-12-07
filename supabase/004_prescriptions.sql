-- GPP Health Centre : prescription uploads
-- Photos or PDFs of prescriptions attached to a patient (optionally to a consultation).
-- Doctor + clinic staff upload; pharmacy can view (to dispense); scan centre cannot see them.
-- Run once in Supabase -> SQL Editor (after schema.sql).

create table if not exists prescriptions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  visit_id uuid references visits(id) on delete set null,
  title text not null default 'Prescription',
  notes text,
  file_path text not null,
  file_name text,
  content_type text,
  uploaded_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists prescriptions_patient_idx on prescriptions (patient_id, created_at desc);

alter table prescriptions enable row level security;

drop policy if exists "read prescriptions" on prescriptions;
create policy "read prescriptions" on prescriptions for select to authenticated
  using (auth_role() in ('admin', 'staff', 'pharmacy'));
drop policy if exists "upload prescriptions" on prescriptions;
create policy "upload prescriptions" on prescriptions for insert to authenticated
  with check (auth_role() in ('admin', 'staff'));
drop policy if exists "delete prescriptions" on prescriptions;
create policy "delete prescriptions" on prescriptions for delete to authenticated
  using (auth_role() = 'admin');

-- Private file bucket (max 20 MB, PDF or image)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prescriptions', 'prescriptions', false, 20971520,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

drop policy if exists "rx files read" on storage.objects;
create policy "rx files read" on storage.objects for select to authenticated
  using (bucket_id = 'prescriptions' and public.auth_role() in ('admin', 'staff', 'pharmacy'));
drop policy if exists "rx files upload" on storage.objects;
create policy "rx files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'prescriptions' and public.auth_role() in ('admin', 'staff'));
drop policy if exists "rx files delete" on storage.objects;
create policy "rx files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'prescriptions' and public.auth_role() = 'admin');

-- Live updates: the pharmacy sees a new prescription without refreshing
do $$ begin
  alter publication supabase_realtime add table prescriptions;
exception when duplicate_object then null;
end $$;
