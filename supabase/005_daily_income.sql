-- GPP Health Centre : DAILY INCOME
-- Each section (Clinic, Pharmacy, Scan Centre) enters one total per day, split cash / UPI / card.
-- The clinic's share is worked out from the department % at the time of entry and stored with the row,
-- so changing the % later does not rewrite history (an admin can re-apply it on purpose).
-- Run once in Supabase -> SQL Editor, after schema.sql. Safe to run again.

-- ---------- Daily entries ----------
create table if not exists daily_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  department text not null references departments(code),
  cash numeric(12,2) not null default 0 check (cash >= 0),
  upi  numeric(12,2) not null default 0 check (upi >= 0),
  card numeric(12,2) not null default 0 check (card >= 0),
  total numeric(12,2) generated always as (cash + upi + card) stored,
  clinic_share_pct numeric(5,2) not null check (clinic_share_pct between 0 and 100),
  clinic_share_amount numeric(12,2) generated always as (round((cash + upi + card) * clinic_share_pct / 100, 2)) stored,
  notes text,
  is_demo boolean not null default false,
  created_by uuid default auth.uid(),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (entry_date, department)
);
create index if not exists daily_entries_date_idx on daily_entries (entry_date desc);

alter table daily_entries enable row level security;

-- Doctor sees everything; each partner / clinic staff sees only its own department.
drop policy if exists "read daily entries" on daily_entries;
create policy "read daily entries" on daily_entries for select to authenticated
  using (auth_role() = 'admin' or department = my_dept());
drop policy if exists "admin delete daily entries" on daily_entries;
create policy "admin delete daily entries" on daily_entries for delete to authenticated
  using (auth_role() = 'admin');
-- Inserts and updates go only through save_daily_entry() below.

-- ---------- Save (insert or update) one day for one department ----------
create or replace function public.save_daily_entry(
  p_date date, p_department text, p_cash numeric, p_upi numeric, p_card numeric, p_notes text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_role user_role := auth_role();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_pct numeric;
  v_id uuid;
begin
  if v_role is null then raise exception 'Not allowed'; end if;
  if v_role <> 'admin' and my_dept() is distinct from p_department then
    raise exception 'You can only enter income for your own section';
  end if;
  if p_date is null or p_date > v_today then raise exception 'Date cannot be in the future'; end if;
  if v_role <> 'admin' and p_date < v_today - 3 then
    raise exception 'Entries older than 3 days can only be changed by the doctor';
  end if;
  if coalesce(p_cash, 0) < 0 or coalesce(p_upi, 0) < 0 or coalesce(p_card, 0) < 0 then
    raise exception 'Amounts cannot be negative';
  end if;

  select case when code = 'clinic' then 100 else default_clinic_share_pct end
    into v_pct from departments where code = p_department;
  if v_pct is null then raise exception 'Unknown section'; end if;

  insert into daily_entries (entry_date, department, cash, upi, card, clinic_share_pct, notes, created_by, updated_by)
  values (p_date, p_department, coalesce(p_cash, 0), coalesce(p_upi, 0), coalesce(p_card, 0), v_pct,
          nullif(trim(p_notes), ''), auth.uid(), auth.uid())
  on conflict (entry_date, department) do update
    set cash = excluded.cash, upi = excluded.upi, card = excluded.card,
        notes = excluded.notes, updated_by = auth.uid(), updated_at = now(), is_demo = false
  returning id into v_id;
  return v_id;
end $$;

revoke execute on function public.save_daily_entry(date, text, numeric, numeric, numeric, text) from public, anon;
grant execute on function public.save_daily_entry(date, text, numeric, numeric, numeric, text) to authenticated;

-- ---------- Admin: re-apply the current % to past entries (e.g. % was set late) ----------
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
  return v_n;
end $$;
revoke execute on function public.reapply_share(text, date) from public, anon;
grant execute on function public.reapply_share(text, date) to authenticated;

-- ---------- Reports (row level security applies: partners only see their own) ----------
create or replace function public.income_summary(p_from date, p_to date)
returns table (department text, days_entered bigint, cash numeric, upi numeric, card numeric,
               total numeric, clinic_share numeric, partner_keeps numeric)
language sql stable as $$
  select department, count(*), sum(cash), sum(upi), sum(card), sum(total),
         sum(clinic_share_amount), sum(total - clinic_share_amount)
  from daily_entries
  where entry_date between p_from and p_to
  group by department
  order by department
$$;

create or replace function public.income_monthly(p_year int)
returns table (month int, department text, total numeric, cash numeric, upi numeric, card numeric,
               clinic_share numeric, days_entered bigint)
language sql stable as $$
  select extract(month from entry_date)::int, department, sum(total), sum(cash), sum(upi), sum(card),
         sum(clinic_share_amount), count(*)
  from daily_entries
  where entry_date >= make_date(p_year, 1, 1) and entry_date < make_date(p_year + 1, 1, 1)
  group by 1, 2
  order by 1, 2
$$;

grant execute on function public.income_summary(date, date) to authenticated;
grant execute on function public.income_monthly(int) to authenticated;

-- ---------- Partner share collection (same as 003, included so this file stands alone) ----------
create table if not exists partner_payments (
  id uuid primary key default gen_random_uuid(),
  department text not null references departments(code) check (department in ('pharmacy', 'scan')),
  amount numeric(12,2) not null check (amount > 0),
  paid_on date not null default ((now() at time zone 'Asia/Kolkata')::date),
  mode text not null default 'cash' check (mode in ('cash', 'upi', 'bank', 'cheque')),
  reference text,
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists partner_payments_dept_idx on partner_payments (department, paid_on desc);
alter table partner_payments enable row level security;
drop policy if exists "read partner payments" on partner_payments;
create policy "read partner payments" on partner_payments for select to authenticated
  using (auth_role() = 'admin' or department = my_dept());
drop policy if exists "admin partner payments" on partner_payments;
create policy "admin partner payments" on partner_payments for all to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');

-- Balance per partner: clinic share on their daily income (all time) minus what they have handed over.
create or replace function public.partner_balances()
returns table (department text, earned numeric, received numeric, outstanding numeric)
language sql stable as $$
  select d.code,
         coalesce(e.earned, 0),
         coalesce(p.received, 0),
         coalesce(e.earned, 0) - coalesce(p.received, 0)
  from departments d
  left join (select department, sum(clinic_share_amount) as earned from daily_entries group by department) e
    on e.department = d.code
  left join (select department, sum(amount) as received from partner_payments group by department) p
    on p.department = d.code
  where d.code in ('pharmacy', 'scan')
    and (public.auth_role() = 'admin' or d.code = public.my_dept())
  order by d.code
$$;
grant execute on function public.partner_balances() to authenticated;
