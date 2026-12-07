-- GPP Health Centre : partner share collection
-- The pharmacy and scan centre collect payment from patients themselves and later
-- hand over the clinic's share to the doctor. This tracks those handovers and the balance owed.
-- Run once in Supabase -> SQL Editor (after schema.sql and 002_dashboard.sql).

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

-- Doctor sees all; each partner sees only the payments it has handed over.
drop policy if exists "read partner payments" on partner_payments;
create policy "read partner payments" on partner_payments for select to authenticated
  using (auth_role() = 'admin' or department = my_dept());
-- Only the doctor records or removes a payment received.
drop policy if exists "admin partner payments" on partner_payments;
create policy "admin partner payments" on partner_payments for all to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');

-- Running balance per partner: clinic share earned on their bills (all time) minus what they have handed over.
-- Row level security applies, so a partner login only gets its own line.
create or replace function public.partner_balances()
returns table (department text, earned numeric, received numeric, outstanding numeric)
language sql stable as $$
  select d.code,
         coalesce(i.earned, 0),
         coalesce(p.received, 0),
         coalesce(i.earned, 0) - coalesce(p.received, 0)
  from departments d
  left join (
    select department, sum(clinic_share_amount) as earned
    from invoices where status <> 'cancelled' group by department
  ) i on i.department = d.code
  left join (
    select department, sum(amount) as received from partner_payments group by department
  ) p on p.department = d.code
  where d.code in ('pharmacy', 'scan')
    and (public.auth_role() = 'admin' or d.code = public.my_dept())
  order by d.code
$$;

grant execute on function public.partner_balances() to authenticated;
