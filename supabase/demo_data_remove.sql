-- GPP Health Centre : REMOVE SAMPLE DATA
-- Deletes only the rows added by demo_data.sql. Anything you entered or edited yourself is kept
-- (editing a sample day turns it into a real entry).
-- Run in Supabase -> SQL Editor.

begin;
delete from partner_payments where reference = 'DEMO';
delete from daily_entries where is_demo;
commit;

select
  (select count(*) from daily_entries where is_demo) as sample_entries_left,
  (select count(*) from partner_payments where reference = 'DEMO') as sample_payments_left;
