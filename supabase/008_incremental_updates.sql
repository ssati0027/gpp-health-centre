-- GPP Health Centre : INCREMENTAL DAILY UPDATES
-- Lets clinic staff, partners, and the doctor add each patient's / batch's collection
-- incrementally throughout the day, atomically adding to that day's totals.
-- Also keeps a log of each addition for the day so mistaken entries can be undone.
-- Run in Supabase -> SQL Editor, after 005_daily_income.sql and 007_scan_types.sql. Safe to run again.

-- ---------- 1. Log of incremental additions (no patient details) ----------
create table if not exists daily_entry_logs (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  department text not null references departments(code),
  cash numeric(12,2) not null default 0 check (cash >= 0),
  upi  numeric(12,2) not null default 0 check (upi >= 0),
  card numeric(12,2) not null default 0 check (card >= 0),
  total numeric(12,2) generated always as (cash + upi + card) stored,
  scan_items jsonb,
  notes text,
  created_by uuid default auth.uid(),
  created_by_name text,
  created_at timestamptz not null default now()
);
create index if not exists daily_entry_logs_date_idx on daily_entry_logs (entry_date desc, created_at desc);

alter table daily_entry_logs enable row level security;

drop policy if exists "read daily entry logs" on daily_entry_logs;
create policy "read daily entry logs" on daily_entry_logs for select to authenticated
  using (auth_role() = 'admin' or department = my_dept());
-- Inserts and undos go only through the RPCs below.

-- Clean up logs if an admin deletes the whole day's entry
create or replace function public._cleanup_daily_entry_logs() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from daily_entry_logs where entry_date = old.entry_date and department = old.department;
  return old;
end $$;

drop trigger if exists daily_entries_cleanup_logs on daily_entries;
create trigger daily_entries_cleanup_logs
  after delete on daily_entries
  for each row execute function public._cleanup_daily_entry_logs();

-- ---------- 2. Shared atomic helper (internal only) ----------
create or replace function public._apply_daily_add(
  p_date date, p_department text, p_cash numeric, p_upi numeric, p_card numeric, p_notes text, p_scan_items jsonb default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_role user_role := auth_role();
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_cash numeric := coalesce(p_cash, 0);
  v_upi  numeric := coalesce(p_upi, 0);
  v_card numeric := coalesce(p_card, 0);
  v_note text := nullif(trim(p_notes), '');
  v_pct  numeric;
  v_name text;
  v_id   uuid;
begin
  if v_role is null then raise exception 'Not allowed'; end if;
  if v_role <> 'admin' and my_dept() is distinct from p_department then
    raise exception 'You can only enter income for your own section';
  end if;
  if p_date is null or p_date > v_today then raise exception 'Date cannot be in the future'; end if;
  if v_role <> 'admin' and p_date < v_today - 3 then
    raise exception 'Entries older than 3 days can only be changed by the doctor';
  end if;
  if v_cash < 0 or v_upi < 0 or v_card < 0 then
    raise exception 'Amounts cannot be negative';
  end if;
  if v_cash + v_upi + v_card <= 0 then
    raise exception 'Enter an amount greater than 0 to add';
  end if;

  select case when code = 'clinic' then 100 else default_clinic_share_pct end
    into v_pct from departments where code = p_department;
  if v_pct is null then raise exception 'Unknown section'; end if;

  insert into daily_entries (entry_date, department, cash, upi, card, clinic_share_pct, notes, created_by, updated_by)
  values (p_date, p_department, v_cash, v_upi, v_card, v_pct, v_note, auth.uid(), auth.uid())
  on conflict (entry_date, department) do update
    set cash = daily_entries.cash + excluded.cash,
        upi  = daily_entries.upi  + excluded.upi,
        card = daily_entries.card + excluded.card,
        notes = case
                  when daily_entries.notes = 'Closed' then excluded.notes
                  when excluded.notes is null then daily_entries.notes
                  when daily_entries.notes is null then excluded.notes
                  else daily_entries.notes || '; ' || excluded.notes
                end,
        updated_by = auth.uid(),
        updated_at = now(),
        is_demo = false
  returning id into v_id;

  select full_name into v_name from profiles where id = auth.uid();

  insert into daily_entry_logs (entry_date, department, cash, upi, card, scan_items, notes, created_by, created_by_name)
  values (p_date, p_department, v_cash, v_upi, v_card, p_scan_items, v_note, auth.uid(), v_name);

  return v_id;
end $$;

revoke all on function public._apply_daily_add(date, text, numeric, numeric, numeric, text, jsonb) from public, anon, authenticated;

-- ---------- 3. Public RPC: add to a section's day (Clinic, Pharmacy, or lump-sum Scan) ----------
create or replace function public.add_daily_entry(
  p_date date, p_department text, p_cash numeric, p_upi numeric, p_card numeric, p_notes text
) returns uuid
language plpgsql security definer set search_path = public as $$
begin
  return _apply_daily_add(p_date, p_department, p_cash, p_upi, p_card, p_notes, null);
end $$;

revoke execute on function public.add_daily_entry(date, text, numeric, numeric, numeric, text) from public, anon;
grant execute on function public.add_daily_entry(date, text, numeric, numeric, numeric, text) to authenticated;

-- ---------- 4. Public RPC: add to Scan Centre day with scan types ----------
create or replace function public.add_scan_day(
  p_date date, p_cash numeric, p_upi numeric, p_card numeric, p_notes text, p_items jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id         uuid;
  v_default    numeric;
  v_add_total  numeric := coalesce(p_cash, 0) + coalesce(p_upi, 0) + coalesce(p_card, 0);
  v_items_add  numeric := 0;
  v_log_items  jsonb;
  v_all_items  numeric;
  v_all_share  numeric;
  v_day_total  numeric;
  v_untyped    numeric;
  v_blend      numeric;
begin
  if exists (
    select 1 from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(type_id uuid, scans int, amount numeric)
    where coalesce(x.scans, 0) < 0 or coalesce(x.amount, 0) < 0
  ) then
    raise exception 'Scan counts and amounts cannot be negative';
  end if;

  select coalesce(sum(coalesce(x.amount, 0)), 0),
         jsonb_agg(jsonb_build_object('type_id', t.id, 'name', t.name, 'scans', coalesce(x.scans, 0), 'amount', coalesce(x.amount, 0)))
    into v_items_add, v_log_items
    from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(type_id uuid, scans int, amount numeric)
    join scan_types t on t.id = x.type_id
   where coalesce(x.scans, 0) > 0 or coalesce(x.amount, 0) > 0;

  if v_log_items is not null and v_items_add <> v_add_total then
    raise exception 'Scan amounts add up to % but cash + UPI + card is %. Make them match.', v_items_add, v_add_total;
  end if;

  v_id := _apply_daily_add(p_date, 'scan', p_cash, p_upi, p_card, p_notes, v_log_items);

  if v_log_items is not null then
    select default_clinic_share_pct into v_default from departments where code = 'scan';

    insert into daily_scan_items (entry_id, entry_date, scan_type_id, scans, amount, clinic_share_pct)
    select v_id, p_date, t.id, coalesce(x.scans, 0), coalesce(x.amount, 0), coalesce(t.clinic_share_pct, v_default)
      from jsonb_to_recordset(coalesce(p_items, '[]'::jsonb)) as x(type_id uuid, scans int, amount numeric)
      join scan_types t on t.id = x.type_id
     where coalesce(x.scans, 0) > 0 or coalesce(x.amount, 0) > 0
    on conflict (entry_id, scan_type_id) do update
      set scans  = daily_scan_items.scans  + excluded.scans,
          amount = daily_scan_items.amount + excluded.amount;

    select coalesce(sum(amount), 0), coalesce(sum(clinic_share_amount), 0)
      into v_all_items, v_all_share
      from daily_scan_items where entry_id = v_id;
    select total into v_day_total from daily_entries where id = v_id;

    if v_all_items > 0 and v_day_total > 0 then
      v_untyped := greatest(0, v_day_total - v_all_items);
      v_blend := v_all_share + round(v_untyped * v_default / 100, 2);
      update daily_entries
         set clinic_share_pct = least(100, round(v_blend * 100 / v_day_total, 6))
       where id = v_id;
    end if;
  end if;

  return v_id;
end $$;

revoke execute on function public.add_scan_day(date, numeric, numeric, numeric, text, jsonb) from public, anon;
grant execute on function public.add_scan_day(date, numeric, numeric, numeric, text, jsonb) to authenticated;

-- ---------- 5. Public RPC: undo one incremental update ----------
create or replace function public.undo_daily_entry_log(p_log_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_role      user_role := auth_role();
  v_today     date := (now() at time zone 'Asia/Kolkata')::date;
  v_log       daily_entry_logs%rowtype;
  v_entry_id  uuid;
  v_day_total numeric;
  v_all_items numeric;
  v_all_share numeric;
  v_default   numeric;
  v_untyped   numeric;
  v_blend     numeric;
  v_remaining int;
begin
  if v_role is null then raise exception 'Not allowed'; end if;

  select * into v_log from daily_entry_logs where id = p_log_id;
  if not found then raise exception 'Update entry not found'; end if;

  if v_role <> 'admin' and my_dept() is distinct from v_log.department then
    raise exception 'You can only undo entries for your own section';
  end if;
  if v_role <> 'admin' and v_log.entry_date < v_today - 3 then
    raise exception 'Entries older than 3 days can only be changed by the doctor';
  end if;

  update daily_entries
     set cash = greatest(0, cash - v_log.cash),
         upi  = greatest(0, upi  - v_log.upi),
         card = greatest(0, card - v_log.card),
         updated_by = auth.uid(),
         updated_at = now()
   where entry_date = v_log.entry_date and department = v_log.department
   returning id, total into v_entry_id, v_day_total;

  if v_entry_id is not null and v_log.scan_items is not null then
    update daily_scan_items i
       set scans  = greatest(0, i.scans  - coalesce(x.scans, 0)),
           amount = greatest(0, i.amount - coalesce(x.amount, 0))
      from jsonb_to_recordset(v_log.scan_items) as x(type_id uuid, scans int, amount numeric)
     where i.entry_id = v_entry_id and i.scan_type_id = x.type_id;

    delete from daily_scan_items where entry_id = v_entry_id and scans = 0 and amount = 0;

    if v_day_total > 0 then
      select default_clinic_share_pct into v_default from departments where code = 'scan';
      select coalesce(sum(amount), 0), coalesce(sum(clinic_share_amount), 0)
        into v_all_items, v_all_share
        from daily_scan_items where entry_id = v_entry_id;
      if v_all_items > 0 then
        v_untyped := greatest(0, v_day_total - v_all_items);
        v_blend := v_all_share + round(v_untyped * v_default / 100, 2);
        update daily_entries
           set clinic_share_pct = least(100, round(v_blend * 100 / v_day_total, 6))
         where id = v_entry_id;
      else
        update daily_entries set clinic_share_pct = v_default where id = v_entry_id;
      end if;
    end if;
  end if;

  delete from daily_entry_logs where id = p_log_id;

  if v_entry_id is not null and coalesce(v_day_total, 0) = 0 then
    select count(*) into v_remaining
      from daily_entry_logs
     where entry_date = v_log.entry_date and department = v_log.department;
    if v_remaining = 0 then
      delete from daily_entries where id = v_entry_id and total = 0 and coalesce(notes, '') <> 'Closed';
    end if;
  end if;
end $$;

revoke execute on function public.undo_daily_entry_log(uuid) from public, anon;
grant execute on function public.undo_daily_entry_log(uuid) to authenticated;
