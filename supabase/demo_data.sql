-- GPP Health Centre : SAMPLE DAILY INCOME for testing
-- Adds about 2 years of daily totals for Clinic, Pharmacy and Scan Centre (up to yesterday),
-- plus a few partner share payments. All rows are marked as sample data so
-- demo_data_remove.sql deletes exactly these and nothing you entered yourself.
-- Days that already have a real entry are left alone.
-- Run in Supabase -> SQL Editor, after 005_daily_income.sql (and 007_scan_types.sql for scan types).
-- Safe to run again: it only adds what is missing.
-- Tip: set the Pharmacy and Scan Centre % in "Share settings" first.

do $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_n int;
begin
  if exists (select 1 from daily_entries where is_demo) then
    raise notice 'Sample daily totals already exist, skipping them. Run demo_data_remove.sql first to reload.';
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

-- Scan types breakdown for the sample scan-centre days (only if 007_scan_types.sql has been run).
-- Splits each sample day's total across the first four scan types with typical prices.
do $$
declare
  r record;
  t record;
  v_left numeric;
  v_amt numeric;
  v_i int;
  v_n int := 0;
  v_default numeric;
  v_cnt int;
begin
  if to_regclass('public.daily_scan_items') is null then
    raise notice 'Scan types not set up yet (run 007_scan_types.sql, then this file again for a scan breakdown).';
    return;
  end if;
  select default_clinic_share_pct into v_default from departments where code = 'scan';
  select least(4, count(*)) into v_cnt from scan_types where active;
  if v_cnt = 0 then return; end if;
  perform setseed(0.7);
  for r in
    select e.id, e.entry_date, e.total from daily_entries e
    where e.is_demo and e.department = 'scan' and e.total > 0
      and not exists (select 1 from daily_scan_items i where i.entry_id = e.id)
  loop
    v_left := r.total;
    v_i := 0;
    for t in select id, coalesce(clinic_share_pct, v_default) as pct,
                    row_number() over (order by sort_order, name) as k
             from scan_types where active order by sort_order, name limit 4
    loop
      v_i := v_i + 1;
      -- rough mix: X-Ray 35%, Ultrasound 40%, ECG 10%, then the rest
      v_amt := case when t.k = v_cnt then v_left
                    else least(v_left, round(r.total * (case t.k when 1 then 0.35 when 2 then 0.40 else 0.10 end) * (0.85 + random() * 0.3)::numeric, -1)) end;
      if v_amt > 0 then
        insert into daily_scan_items (entry_id, entry_date, scan_type_id, scans, amount, clinic_share_pct)
        values (r.id, r.entry_date, t.id,
                greatest(1, round(v_amt / (case t.k when 1 then 400 when 2 then 900 when 3 then 250 else 1500 end)))::int,
                v_amt, t.pct);
        v_left := v_left - v_amt;
      end if;
    end loop;
    update daily_entries e set clinic_share_pct = round(s.share * 100 / e.total, 6)
      from (select sum(clinic_share_amount) as share from daily_scan_items where entry_id = r.id) s
     where e.id = r.id;
    v_n := v_n + 1;
  end loop;
  raise notice 'Scan breakdown added for % sample days.', v_n;
end $$;

select
  (select count(*) from daily_entries where is_demo) as sample_entries,
  (select min(entry_date) from daily_entries where is_demo) as from_date,
  (select max(entry_date) from daily_entries where is_demo) as to_date,
  (select count(*) from partner_payments where reference = 'DEMO') as sample_payments;
