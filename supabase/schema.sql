-- GPP Health Centre : database schema
-- Run this whole file once in Supabase -> SQL Editor.

-- ---------- Roles & profiles ----------
create type user_role as enum ('admin', 'staff', 'pharmacy', 'scan');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  role user_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Helpers used by every policy (security definer avoids recursive RLS)
create or replace function public.auth_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

-- Which billing department a role belongs to (admin = all = null)
create or replace function public.my_dept() returns text
language sql stable security definer set search_path = public as $$
  select case role when 'staff' then 'clinic' when 'pharmacy' then 'pharmacy' when 'scan' then 'scan' else null end
  from profiles where id = auth.uid() and active
$$;

-- ---------- Departments & service catalogue ----------
create table departments (
  code text primary key check (code in ('clinic', 'pharmacy', 'scan')),
  name text not null,
  -- % of every bill that comes to the clinic (doctor). The rest belongs to the partner.
  default_clinic_share_pct numeric(5,2) not null default 100 check (default_clinic_share_pct between 0 and 100)
);

create table services (
  id uuid primary key default gen_random_uuid(),
  department text not null references departments(code),
  name text not null,
  price numeric(12,2) not null default 0,
  -- null = use the department default
  clinic_share_pct numeric(5,2) check (clinic_share_pct between 0 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- Patients & clinical notes ----------
create sequence patient_seq start 1;

create table patients (
  id uuid primary key default gen_random_uuid(),
  uhid text unique not null default ('P' || lpad(nextval('patient_seq')::text, 5, '0')),
  name text not null,
  phone text,
  age int,
  gender text,
  address text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on patients (name);
create index on patients (phone);

-- Clinical records: doctor (admin) only
create table visits (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  visit_date date not null default ((now() at time zone 'Asia/Kolkata')::date),
  complaint text,
  vitals text,
  diagnosis text,
  prescription text,
  advice text,
  follow_up_date date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on visits (patient_id, visit_date desc);

-- ---------- Billing ----------
create sequence invoice_seq start 1;

create table invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_no text unique not null default ('GPP-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMM') || '-' || lpad(nextval('invoice_seq')::text, 5, '0')),
  patient_id uuid not null references patients(id),
  department text not null references departments(code),
  subtotal numeric(12,2) not null,
  discount numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  clinic_share_amount numeric(12,2) not null default 0,
  partner_amount numeric(12,2) generated always as (total - clinic_share_amount) stored,
  payment_mode text not null check (payment_mode in ('cash', 'upi', 'card', 'due')),
  status text not null default 'paid' check (status in ('paid', 'pending', 'cancelled')),
  notes text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on invoices (department, created_at desc);
create index on invoices (patient_id);

create table invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  service_id uuid references services(id),
  description text not null,
  qty numeric(10,2) not null check (qty > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) not null,          -- qty * unit_price
  net_amount numeric(12,2) not null,          -- after proportional discount
  clinic_share_pct numeric(5,2) not null,
  clinic_share_amount numeric(12,2) not null
);
create index on invoice_items (invoice_id);

-- ---------- Scan reports ----------
create table scan_reports (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  title text not null,
  notes text,
  file_path text not null,
  file_name text,
  content_type text,
  uploaded_by uuid default auth.uid(),
  reviewed boolean not null default false,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on scan_reports (patient_id);
create index on scan_reports (created_at desc);

-- ---------- Row level security ----------
alter table profiles enable row level security;
alter table departments enable row level security;
alter table services enable row level security;
alter table patients enable row level security;
alter table visits enable row level security;
alter table invoices enable row level security;
alter table invoice_items enable row level security;
alter table scan_reports enable row level security;

-- profiles
create policy "own profile" on profiles for select to authenticated using (id = auth.uid());
create policy "admin profiles" on profiles for all to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');

-- departments
create policy "read departments" on departments for select to authenticated using (auth_role() is not null);
create policy "admin departments" on departments for all to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');

-- services: each role only sees its own department's catalogue
create policy "read services" on services for select to authenticated
  using (auth_role() = 'admin' or (auth_role() is not null and department = my_dept()));
create policy "admin services" on services for all to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');

-- patients: all active users can find/register patients (demographics only)
create policy "read patients" on patients for select to authenticated using (auth_role() is not null);
create policy "add patients" on patients for insert to authenticated with check (auth_role() is not null);
create policy "edit patients" on patients for update to authenticated
  using (auth_role() is not null) with check (auth_role() is not null);
create policy "admin delete patients" on patients for delete to authenticated using (auth_role() = 'admin');

-- visits: doctor only
create policy "admin visits" on visits for all to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');

-- invoices: partners see only their own department. Creation goes through create_invoice().
create policy "read invoices" on invoices for select to authenticated
  using (auth_role() = 'admin' or department = my_dept());
create policy "admin update invoices" on invoices for update to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');

create policy "read invoice items" on invoice_items for select to authenticated
  using (exists (select 1 from invoices i where i.id = invoice_id));

-- scan reports: doctor + scan centre
create policy "read scan reports" on scan_reports for select to authenticated
  using (auth_role() in ('admin', 'scan'));
create policy "upload scan reports" on scan_reports for insert to authenticated
  with check (auth_role() in ('admin', 'scan'));
create policy "admin review scan reports" on scan_reports for update to authenticated
  using (auth_role() = 'admin') with check (auth_role() = 'admin');
create policy "admin delete scan reports" on scan_reports for delete to authenticated
  using (auth_role() = 'admin');

-- ---------- Invoice creation (atomic, server-side maths) ----------
create or replace function public.create_invoice(
  p_patient uuid,
  p_department text,
  p_items jsonb,
  p_discount numeric,
  p_payment_mode text,
  p_notes text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_role user_role := auth_role();
  v_my text := my_dept();
  v_default numeric;
  v_subtotal numeric := 0;
  v_discount numeric := coalesce(p_discount, 0);
  v_factor numeric;
  v_invoice uuid;
  v_share_total numeric := 0;
  it jsonb;
  v_qty numeric;
  v_price numeric;
  v_line numeric;
  v_net numeric;
  v_pct numeric;
  v_share numeric;
  v_sid uuid;
  v_svc_pct numeric;
begin
  if v_role is null then raise exception 'Not allowed'; end if;
  if v_role <> 'admin' and v_my is distinct from p_department then
    raise exception 'You can only bill for your own department';
  end if;
  select default_clinic_share_pct into v_default from departments where code = p_department;
  if v_default is null then raise exception 'Unknown department'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one item';
  end if;
  if p_payment_mode not in ('cash', 'upi', 'card', 'due') then raise exception 'Invalid payment mode'; end if;
  if not exists (select 1 from patients where id = p_patient) then raise exception 'Patient not found'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it->>'qty')::numeric;
    v_price := (it->>'unit_price')::numeric;
    if v_qty is null or v_qty <= 0 or v_price is null or v_price < 0 then
      raise exception 'Invalid quantity or price';
    end if;
    v_subtotal := v_subtotal + round(v_qty * v_price, 2);
  end loop;

  if v_discount < 0 or v_discount > v_subtotal then raise exception 'Invalid discount'; end if;
  v_factor := case when v_subtotal = 0 then 1 else (v_subtotal - v_discount) / v_subtotal end;

  insert into invoices (patient_id, department, subtotal, discount, total, clinic_share_amount, payment_mode, status, notes)
  values (p_patient, p_department, v_subtotal, v_discount, v_subtotal - v_discount, 0, p_payment_mode,
          case when p_payment_mode = 'due' then 'pending' else 'paid' end, nullif(trim(p_notes), ''))
  returning id into v_invoice;

  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it->>'qty')::numeric;
    v_price := (it->>'unit_price')::numeric;
    v_pct := v_default;
    v_sid := null;
    if nullif(it->>'service_id', '') is not null then
      select s.id, s.clinic_share_pct into v_sid, v_svc_pct
      from services s where s.id = (it->>'service_id')::uuid and s.department = p_department;
      if v_sid is not null and v_svc_pct is not null then v_pct := v_svc_pct; end if;
    end if;
    v_line := round(v_qty * v_price, 2);
    v_net := round(v_line * v_factor, 2);
    v_share := round(v_net * v_pct / 100, 2);
    insert into invoice_items (invoice_id, service_id, description, qty, unit_price, line_total, net_amount, clinic_share_pct, clinic_share_amount)
    values (v_invoice, v_sid, left(trim(it->>'description'), 200), v_qty, v_price, v_line, v_net, v_pct, v_share);
    v_share_total := v_share_total + v_share;
  end loop;

  update invoices set clinic_share_amount = v_share_total where id = v_invoice;
  return v_invoice;
end $$;

revoke execute on function public.create_invoice(uuid, text, jsonb, numeric, text, text) from public, anon;
grant execute on function public.create_invoice(uuid, text, jsonb, numeric, text, text) to authenticated;

-- ---------- Settlement reports (RLS still applies: partners only see themselves) ----------
create or replace function public.settlement_departments(p_from date, p_to date)
returns table (department text, invoice_count bigint, gross numeric, discount numeric, net numeric, clinic_share numeric, partner_payable numeric)
language sql stable as $$
  select i.department, count(*), sum(i.subtotal), sum(i.discount), sum(i.total),
         sum(i.clinic_share_amount), sum(i.total - i.clinic_share_amount)
  from invoices i
  where i.status <> 'cancelled'
    and (i.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to
  group by i.department
  order by i.department
$$;

create or replace function public.settlement_items(p_from date, p_to date)
returns table (department text, description text, qty numeric, gross numeric, net numeric, clinic_share numeric)
language sql stable as $$
  select i.department, it.description, sum(it.qty), sum(it.line_total), sum(it.net_amount), sum(it.clinic_share_amount)
  from invoice_items it
  join invoices i on i.id = it.invoice_id
  where i.status <> 'cancelled'
    and (i.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to
  group by i.department, it.description
  order by i.department, sum(it.net_amount) desc
$$;

-- ---------- Storage bucket for scan reports (private) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scan-reports', 'scan-reports', false, 20971520,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "scan files read" on storage.objects for select to authenticated
  using (bucket_id = 'scan-reports' and public.auth_role() in ('admin', 'scan'));
create policy "scan files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'scan-reports' and public.auth_role() in ('admin', 'scan'));
create policy "scan files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'scan-reports' and public.auth_role() = 'admin');

-- ---------- Live updates: doctor sees new scan uploads instantly ----------
alter publication supabase_realtime add table scan_reports;

-- ---------- Starter data ----------
-- Partner percentages start at 0 so nothing is assumed. Set them in the app: Services page.
insert into departments (code, name, default_clinic_share_pct) values
  ('clinic', 'Clinic', 100),
  ('pharmacy', 'Pharmacy', 0),
  ('scan', 'Scan Centre', 0);

-- Prices start at 0. Edit them in the app: Services page.
insert into services (department, name, price) values
  ('clinic', 'Consultation', 0),
  ('clinic', 'Follow-up consultation', 0),
  ('clinic', 'Dressing - small', 0),
  ('clinic', 'Dressing - large', 0),
  ('clinic', 'Injection', 0),
  ('clinic', 'IV fluids', 0),
  ('clinic', 'Nebulisation', 0),
  ('clinic', 'ECG', 0),
  ('clinic', 'Blood sugar check', 0),
  ('clinic', 'Suture removal', 0),
  ('pharmacy', 'Medicines', 0),
  ('scan', 'X-Ray', 0),
  ('scan', 'Ultrasound abdomen', 0),
  ('scan', '2D Echo', 0);

-- ---------- Your first admin (doctor) login ----------
-- 1. Supabase -> Authentication -> Users -> Add user (email + password, tick Auto Confirm).
-- 2. Copy that user's UID and run (edit the values):
--
-- insert into profiles (id, full_name, email, role)
-- values ('PASTE-USER-UID-HERE', 'Dr Ravikeerti P Goudar', 'doctor@example.com', 'admin');
