-- GPP Health Centre : dashboard analytics + speed indexes
-- Run once in Supabase -> SQL Editor (after schema.sql).
-- Row level security still applies: pharmacy/scan logins only get their own department's numbers.

create index if not exists invoices_created_at_idx on invoices (created_at desc);
create index if not exists patients_created_at_idx on patients (created_at desc);
create index if not exists scan_reports_reviewed_idx on scan_reports (reviewed) where reviewed = false;

create or replace function public.dashboard_stats(p_from date, p_to date)
returns jsonb
language sql stable as $$
  with inv as (
    select i.*, (i.created_at at time zone 'Asia/Kolkata')::date as d
    from invoices i
    where i.status <> 'cancelled'
      and (i.created_at at time zone 'Asia/Kolkata')::date between p_from and p_to
  )
  select jsonb_build_object(
    'daily', coalesce((
      select jsonb_agg(x order by x.day) from (
        select g.day::date as day,
          coalesce(sum(inv.total) filter (where inv.department = 'clinic'), 0) as clinic,
          coalesce(sum(inv.total) filter (where inv.department = 'pharmacy'), 0) as pharmacy,
          coalesce(sum(inv.total) filter (where inv.department = 'scan'), 0) as scan,
          coalesce(sum(inv.clinic_share_amount), 0) as clinic_share,
          count(inv.id) as bills
        from generate_series(p_from, p_to, interval '1 day') g(day)
        left join inv on inv.d = g.day::date
        group by g.day
      ) x), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object('mode', payment_mode, 'amount', amt, 'count', cnt))
      from (select payment_mode, sum(total) amt, count(*) cnt from inv group by payment_mode) p), '[]'::jsonb),
    'top_items', coalesce((
      select jsonb_agg(t) from (
        select it.description as name, sum(it.net_amount) as amount, sum(it.qty) as qty
        from invoice_items it join inv on inv.id = it.invoice_id
        group by it.description order by sum(it.net_amount) desc limit 6
      ) t), '[]'::jsonb),
    'totals', (select jsonb_build_object(
        'net', coalesce(sum(total), 0),
        'clinic_share', coalesce(sum(clinic_share_amount), 0),
        'partner', coalesce(sum(total - clinic_share_amount), 0),
        'bills', count(*),
        'due', coalesce(sum(total) filter (where status = 'pending'), 0)
      ) from inv),
    'patients_new', (select count(*) from patients
        where (created_at at time zone 'Asia/Kolkata')::date between p_from and p_to),
    'patients_total', (select count(*) from patients)
  )
$$;

grant execute on function public.dashboard_stats(date, date) to authenticated;
