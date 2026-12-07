-- GPP Health Centre : OPTIONAL - permanently remove the old patient / billing features
-- The app no longer uses patients, bills, consultation notes, scan reports or prescriptions.
-- This deletes those tables and ALL data in them. It cannot be undone.
-- Run only after 005_daily_income.sql, and only if you are sure nothing there is needed.
-- (Uploaded files stay in Storage: delete the 'scan-reports' and 'prescriptions' buckets
--  in Supabase -> Storage if you want them gone too.)

begin;

drop function if exists public.create_invoice(uuid, text, jsonb, numeric, text, text);
drop function if exists public.settlement_departments(date, date);
drop function if exists public.settlement_items(date, date);
drop function if exists public.dashboard_stats(date, date);

drop table if exists prescriptions cascade;
drop table if exists scan_reports cascade;
drop table if exists invoice_items cascade;
drop table if exists invoices cascade;
drop table if exists visits cascade;
drop table if exists patients cascade;
drop table if exists services cascade;

drop sequence if exists invoice_seq;
drop sequence if exists patient_seq;

drop policy if exists "scan files read" on storage.objects;
drop policy if exists "scan files upload" on storage.objects;
drop policy if exists "scan files delete" on storage.objects;
drop policy if exists "rx files read" on storage.objects;
drop policy if exists "rx files upload" on storage.objects;
drop policy if exists "rx files delete" on storage.objects;

commit;
