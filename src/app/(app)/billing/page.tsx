import Link from 'next/link';
import { Plus, Download, ReceiptText, Search } from 'lucide-react';
import { getSession, DEPT_LABEL } from '@/lib/auth';
import { fmtDate, fmtTime, inr, inr0, cleanSearch } from '@/lib/format';
import { PageHeader, StatusBadge, DeptBadge, Avatar, Empty, Pager, PAGE_SIZE, payLabel } from '@/components/ui';
import { RowLink } from '@/components/client-ui';
import DateRange, { resolveRange } from '@/components/DateRange';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Billing' };

type SP = { dept?: string; from?: string; to?: string; preset?: string; status?: string; q?: string; page?: string };

export default async function Billing({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const { from, to, preset } = resolveRange(sp);
  const dept = isAdmin && sp.dept && DEPT_LABEL[sp.dept] ? sp.dept : '';
  const status = ['paid', 'pending', 'cancelled'].includes(sp.status ?? '') ? sp.status! : '';
  const q = cleanSearch(sp.q ?? '');
  const page = Math.max(1, Number(sp.page) || 1);

  let query = supabase
    .from('invoices')
    .select('id, invoice_no, department, total, status, payment_mode, created_at, patients(name, uhid)')
    .gte('created_at', `${from}T00:00:00+05:30`)
    .lte('created_at', `${to}T23:59:59.999+05:30`)
    .order('created_at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  if (dept) query = query.eq('department', dept);
  if (status) query = query.eq('status', status);
  if (q) query = query.ilike('invoice_no', `%${q}%`);

  const [{ data }, summary] = await Promise.all([query, supabase.rpc('settlement_departments', { p_from: from, p_to: to })]);
  const rows = (data ?? []) as any[];
  const hasNext = rows.length > PAGE_SIZE;
  const shown = rows.slice(0, PAGE_SIZE);
  const sum = ((summary.data ?? []) as any[]).filter((r) => !dept || r.department === dept);
  const net = sum.reduce((a, r) => a + Number(r.net), 0);
  const count = sum.reduce((a, r) => a + Number(r.invoice_count), 0);

  const keep = { dept: dept || undefined, status: status || undefined, q: q || undefined };
  const link = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    Object.entries({ from, to, ...keep, ...over }).forEach(([k, v]) => v && p.set(k, v));
    return `/billing?${p}`;
  };
  const exportHref = `/api/export/bills?${new URLSearchParams({ from, to, ...(dept ? { dept } : {}) })}`;

  return (
    <div>
      <PageHeader title="Billing" subtitle="Every bill raised across your sections, newest first.">
        <a href={exportHref} className="btn-ghost">
          <Download size={16} /> Export
        </a>
        <Link href="/billing/new" className="btn-primary">
          <Plus size={16} /> New bill
        </Link>
      </PageHeader>

      <div className="card overflow-hidden">
        {/* toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:px-5 xl:flex-row xl:items-center xl:justify-between">
          <DateRange base="/billing" from={from} to={to} preset={preset} keep={keep} />
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <div className="seg">
                {[['', 'All'], ['clinic', 'Clinic'], ['pharmacy', 'Pharmacy'], ['scan', 'Scan']].map(([k, l]) => (
                  <Link key={k} href={link({ dept: k || undefined, page: undefined })} className={dept === k ? 'on' : ''}>
                    {l}
                  </Link>
                ))}
              </div>
            )}
            <form action="/billing" className="relative">
              {Object.entries({ from, to, ...keep, q: undefined }).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
              <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input name="q" defaultValue={q} placeholder="Bill no." className="input h-9 w-32 pl-8 text-[13px]" />
            </form>
          </div>
        </div>

        {/* summary */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[13px] md:px-5">
          <span className="text-slate-500">
            <span className="font-semibold tabular text-slate-900">{count}</span> bills
          </span>
          <span className="text-slate-500">
            Total <span className="font-semibold tabular text-slate-900">{inr0(net)}</span>
          </span>
          <div className="flex gap-1.5 sm:ml-auto">
            {[['', 'Any status'], ['paid', 'Paid'], ['pending', 'Due'], ['cancelled', 'Cancelled']].map(([k, l]) => (
              <Link
                key={k}
                href={link({ status: k || undefined, page: undefined })}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition ${
                  status === k ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {l}
              </Link>
            ))}
          </div>
        </div>

        {!shown.length ? (
          <Empty
            icon={ReceiptText}
            title="No bills found"
            text="Try a different date range or clear the filters."
            action={
              <Link href="/billing/new" className="btn-primary btn-sm">
                <Plus size={15} /> New bill
              </Link>
            }
          />
        ) : (
          <>
          {/* phone: card list */}
          <ul className="divide-y divide-slate-100 sm:hidden">
            {shown.map((i) => (
              <li key={i.id}>
                <Link href={`/billing/${i.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-slate-50">
                  <Avatar name={i.patients?.name ?? '?'} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-900">{i.patients?.name}</div>
                    <div className="truncate text-xs text-slate-500">
                      {i.invoice_no} · {fmtTime(i.created_at)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-semibold tabular ${i.status === 'cancelled' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{inr(i.total)}</div>
                    <div className="mt-0.5 flex justify-end gap-1">
                      {i.status !== 'paid' ? <StatusBadge status={i.status} /> : <span className="text-xs text-slate-500">{DEPT_LABEL[i.department]} · {payLabel(i.payment_mode)}</span>}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="overflow-x-auto max-sm:hidden">
            <table className="table">
              <thead>
                <tr>
                  <th>Bill</th>
                  <th>Patient</th>
                  <th className="max-md:hidden">Department</th>
                  <th className="max-lg:hidden">Payment</th>
                  <th className="max-sm:hidden">Status</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((i) => (
                  <RowLink key={i.id} href={`/billing/${i.id}`}>
                    <td className="whitespace-nowrap">
                      <div className="font-medium tabular text-slate-900">{i.invoice_no}</div>
                      <div className="text-xs text-slate-500">
                        {fmtDate(i.created_at)}, {fmtTime(i.created_at)}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={i.patients?.name ?? '?'} size={28} />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-800">{i.patients?.name}</div>
                          <div className="text-xs text-slate-500">{i.patients?.uhid}</div>
                        </div>
                      </div>
                    </td>
                    <td className="max-md:hidden">
                      <DeptBadge dept={i.department} />
                    </td>
                    <td className="max-lg:hidden text-slate-600">{i.status === 'pending' ? '—' : payLabel(i.payment_mode)}</td>
                    <td>
                      <StatusBadge status={i.status} />
                    </td>
                    <td className={`num whitespace-nowrap font-medium ${i.status === 'cancelled' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                      {inr(i.total)}
                    </td>
                  </RowLink>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        <Pager page={page} hasNext={hasNext} shown={shown.length} hrefFor={(p) => link({ page: String(p) })} />
      </div>
    </div>
  );
}
