-- GPP Health Centre : SAMPLE DAILY INCOME for testing
-- Adds about 2 years of daily totals for Clinic, Pharmacy and Scan Centre (up to yesterday),
-- plus a few partner share payments. All rows are marked as sample data so
-- demo_data_remove.sql deletes exactly these and nothing you entered yourself.
-- Days that already have a real entry are left alone.
-- Run in Supabase -> SQL Editor, after 005_daily_income.sql.
-- Tip: set the Pharmacy and Scan Centre % in "Share settings" first.

do $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_n int;
begin
  if exists (select 1 from daily_entries where is_demo) then
    raise notice 'Sample data already exists. Run demo_data_remove.sql first if you want to reload it.';
    return;
  end if;
  perform setseed(0.42);

  insert into daily_entries (entry_date, department, cash, upi, card, clinic_share_pct, notes, is_demo)
  select d::date, dep.code,
         round(base * mix_cash, -1),
         round(base * mix_upi, -1),
         round(base * (1 - mix_cash - mix_upi), -1),
         case when dep.code = 'clinic' then 100 else dep.default_clinic_share_pct end,
         null, true
  from generate_series(v_today - 730, v_today - 1, interval '1 day') d
  cross join departments dep
  cross join lateral (
    select
      -- typical day size per section, quieter on Sundays, slowly growing over time, a bit of noise
      ((case dep.code when 'clinic' then 4200 when 'pharmacy' then 3600 else 2600 end)
        * (case when extract(dow from d) = 0 then 0.35 else 1 end)
        * (0.85 + 0.30 * (d::date - (v_today - 730))::numeric / 730)
        * (0.70 + random() * 0.60)
        * (case when extract(month from d) in (7, 8, 9) then 1.15 else 1 end))::numeric   -- monsoon season busier
        as base,
      (0.30 + random() * 0.15)::numeric as mix_cash,
      (0.40 + random() * 0.15)::numeric as mix_upi
  ) x
  where not (extract(dow from d) = 0 and dep.code = 'scan' and random() < 0.5)  -- scan often closed Sunday
  on conflict (entry_date, department) do nothing;
  get diagnostics v_n = row_count;

  -- a few share handovers from partners
  insert into partner_payments (department, amount, paid_on, mode, reference, notes)
  select e.department, round(sum(e.clinic_share_amount) * 0.9, -2), (date_trunc('month', m) + interval '1 month' + interval '4 days')::date,
         case when e.department = 'pharmacy' then 'upi' else 'cash' end, 'DEMO', 'Sample payment'
  from daily_entries e
  cross join lateral (select date_trunc('month', e.entry_date) as m) mm
  where e.is_demo and e.department in ('pharmacy', 'scan') and e.entry_date < date_trunc('month', v_today)
  group by e.department, m
  having sum(e.clinic_share_amount) > 0;

  raise notice 'Sample data added: % daily entries.', v_n;
end $$;

select
  (select count(*) from daily_entries where is_demo) as sample_entries,
  (select min(entry_date) from daily_entries where is_demo) as from_date,
  (select max(entry_date) from daily_entries where is_demo) as to_date,
  (select count(*) from partner_payments where reference = 'DEMO') as sample_payments;
