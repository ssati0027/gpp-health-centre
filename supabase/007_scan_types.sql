-- GPP Health Centre : SCAN TYPES
-- The scan centre enters, for each scan type (X-Ray, Ultrasound, ECG, Echo, ...), how many scans
-- and how much was collected. Each scan type can have its own clinic share %; when it is blank,
-- the scan centre's % from Share settings is used. The % is stored with each day's figures, so
-- changing it later does not rewrite history.
-- Run in Supabase -> SQL Editor, after 005_daily_income.sql. Safe to run again.

-- ---------- 1. Let a day's % be a blend of several scan types (more decimal places) ----------
do $$
begin
  if (select numeric_scale from information_schema.columns
       where table_schema = 'public' and table_name = 'daily_entries' and column_name = 'clinic_share_pct') < 6 then
    alter table daily_entries drop column clinic_share_amount;
    alter table daily_entries alter column clinic_share_pct type numeric(9,6);
    alter table daily_entries add column clinic_share_amount numeric(12,2)
      generated always as (round((cash + upi + card) * clinic_share_pct / 100, 2)) stored;
  end if;
end $$;

-- ---------- 2. Scan types (the doctor can add, rename, change % or hide) ----------
create table if not exists scan_types (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  clinic_share_pct numeric(5,2) check (clinic_share_pct between 0 and 100), -- blank = scan centre default
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
insert into scan_types (name, sort_order) values ('X-Ray', 1), ('Ultrasound', 2), ('ECG', 3), ('Echo', 4)
on conflict (name) do nothing;

alter table scan_types enable row level security;
drop policy if exists "read scan types" on scan_types;
create policy "read scan types" on scan_types for select to authenticated using (true);
drop policy if exists "admin scan types" on scan_types;
create policy "admin scan types" on scan_types for all to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');

-- ---------- 3. Per-day figures for each scan type ----------
create table if not exists daily_scan_items (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references daily_entries(id) on delete cascade,
  entry_date date not null,
  scan_type_id uuid not null references scan_types(id),   -- a used type can be hidden, not deleted
  scans int not null default 0 check (scans >= 0),
  amount numeric(12,2) not null default 0 check (amount >= 0),
  clinic_share_pct numeric(5,2) not null check (clinic_share_pct between 0 and 100),
  clinic_share_amount numeric(12,2) generated always as (round(amount * clinic_share_pct / 100, 2)) stored,
  unique (entry_id, scan_type_id)
);
create index if not exists daily_scan_items_date_idx on daily_scan_items (entry_date desc);

alter table daily_scan_items enable row level security;
drop policy if exists "read scan items" on daily_scan_items;
create policy "read scan items" on daily_scan_items for select to authenticated
  using (auth_role() = 'admin' or my_dept() = 'scan');
-- Inserts, updates and deletes only through save_scan_day() below.

-- ---------- 4. Save one scan-centre day: payment split + scan types ----------
-- p_items: [{"type_id": "...", "scans": 4, "amount": 1600}, ...]
create or replace function public.save_scan_day(
  p_date date, p_cash numeric, p_upi numeric, p_card numeric, p_notes text, p_items jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_default numeric;
  v_had boolean;
  v_items numeric;
  v_share numeric;
  v_total numeric := coalesce(p_cash, 0) + coalesce(p_upi, 0) + coalesce(p_card, 0);
begin
  -- same permission and date rules as every other entry
  v_id := save_daily_entry(p_date, 'scan', p_cash, p_upi, p_card, p_notes);

  if exists (
    select 1 from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(type_id uuid, scans int, amount numeric)
    where coalesce(x.scans, 0) < 0 or coalesce(x.amount, 0) < 0
  ) then
    raise exception 'Scan counts and amounts cannot be negative';
  end if;

  select default_clinic_share_pct into v_default from departments where code = 'scan';
  v_had := exists (select 1 from daily_scan_items where entry_id = v_id);
  delete from daily_scan_items where entry_id = v_id;

  insert into daily_scan_items (entry_id, entry_date, scan_type_id, scans, amount, clinic_share_pct)
  select v_id, p_date, t.id, coalesce(x.scans, 0), coalesce(x.amount, 0), coalesce(t.clinic_share_pct, v_default)
  from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(type_id uuid, scans int, amount numeric)
  join scan_types t on t.id = x.type_id
  where coalesce(x.scans, 0) > 0 or coalesce(x.amount, 0) > 0;

  select coalesce(sum(amount), 0), coalesce(sum(clinic_share_amount), 0) into v_items, v_share
  from daily_scan_items where entry_id = v_id;

  if v_items > 0 and v_items <> v_total then
    raise exception 'Scan amounts add up to % but cash + UPI + card is %. Make them match.', v_items, v_total;
  end if;

  if v_items > 0 then
    -- the day's % is the blend of its scan types, so the day's clinic share equals the sum per type
    update daily_entries set clinic_share_pct = round(v_share * 100 / v_total, 6) where id = v_id;
  elsif v_had then
    update daily_entries set clinic_share_pct = v_default where id = v_id;
  end if;
  return v_id;
end $$;
revoke execute on function public.save_scan_day(date, numeric, numeric, numeric, text, jsonb) from public, anon;
grant execute on function public.save_scan_day(date, numeric, numeric, numeric, text, jsonb) to authenticated;

-- ---------- 5. Re-apply % to past days now also understands scan types ----------
create or replace function public.reapply_share(p_department text, p_from date)
returns integer
language plpgsql security definer set search_path = public as $$
declare v_pct numeric; v_n integer;
begin
  if auth_role() is distinct from 'admin' then raise exception 'Admin only'; end if;
  select default_clinic_share_pct into v_pct from departments where code = p_department and code <> 'clinic';
  if v_pct is null then raise exception 'Unknown section'; end if;
  update daily_entries set clinic_share_pct = v_pct, updated_at = now(), updated_by = auth.uid()
   where department = p_department and entry_date >= p_from;
  get diagnostics v_n = row_count;

  if p_department = 'scan' then
    update daily_scan_items i set clinic_share_pct = coalesce(t.clinic_share_pct, v_pct)
      from scan_types t where t.id = i.scan_type_id and i.entry_date >= p_from;
    update daily_entries e set clinic_share_pct = round(s.share * 100 / e.total, 6)
      from (select entry_id, sum(clinic_share_amount) as share from daily_scan_items
             where entry_date >= p_from group by entry_id) s
     where s.entry_id = e.id and e.total > 0;
  end if;
  return v_n;
end $$;
revoke execute on function public.reapply_share(text, date) from public, anon;
grant execute on function public.reapply_share(text, date) to authenticated;

-- ---------- 6. Report: scans and income by type for a period ----------
create or replace function public.scan_type_summary(p_from date, p_to date)
returns table (scan_type_id uuid, name text, sort_order int, active boolean, scans bigint, amount numeric,
               clinic_share numeric, days bigint)
language sql stable as $$
  select t.id, t.name, t.sort_order, t.active,
         coalesce(sum(i.scans), 0), coalesce(sum(i.amount), 0), coalesce(sum(i.clinic_share_amount), 0),
         count(i.id)
  from scan_types t
  left join daily_scan_items i on i.scan_type_id = t.id and i.entry_date between p_from and p_to
  group by t.id
  order by t.sort_order, t.name
$$;
grant execute on function public.scan_type_summary(date, date) to authenticated;
