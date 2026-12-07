import Link from 'next/link';
import { ReceiptIndianRupee, Plus, Filter } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { getSession, DEPT_LABEL } from '@/lib/auth';
import { fmtDateTime, inr, istToday } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Billing({
  searchParams,
}: {
  searchParams: Promise<{ dept?: string; from?: string; to?: string }>;
}) {
  const { dept, from, to } = await searchParams;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const today = istToday();
  const f = from || today;
  const t = to || today;

  let q = supabase
    .from('invoices')
    .select('id, invoice_no, department, total, status, payment_mode, created_at, patients(name, uhid)')
    .gte('created_at', `${f}T00:00:00+05:30`)
    .lte('created_at', `${t}T23:59:59.999+05:30`)
    .order('created_at', { ascending: false })
    .limit(300);
  if (isAdmin && dept) q = q.eq('department', dept);
  const { data: invoices } = await q;

  const total = (invoices ?? []).filter((i: any) => i.status !== 'cancelled').reduce((a: number, i: any) => a + Number(i.total), 0);

  return (
    <div className="space-y-4">
      <PageHeader icon={ReceiptIndianRupee} title="Billing" subtitle="All bills for the selected dates">
        <Link href="/billing/new" className="btn-primary">
          <Plus size={16} /> New bill
        </Link>
      </PageHeader>

      <form className="card grid grid-cols-2 items-end gap-3 md:grid-cols-5">
        <div>
          <label className="label">From</label>
          <input type="date" name="from" defaultValue={f} className="input" />
        </div>
        <div>
          <label className="label">To</label>
          <input type="date" name="to" defaultValue={t} className="input" />
        </div>
        {isAdmin && (
          <div>
            <label className="label">Department</label>
            <select name="dept" defaultValue={dept ?? ''} className="input">
              <option value="">All</option>
              {Object.entries(DEPT_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        )}
        <button className="btn-ghost"><Filter size={16} /> Filter</button>
      </form>

      <div className="text-sm text-slate-600">
        {invoices?.length ?? 0} bills · Total <span className="font-semibold">{inr(total)}</span> (cancelled excluded)
      </div>

      <div className="card divide-y divide-slate-100 !p-0">
        {!invoices?.length && <p className="p-4 text-sm text-slate-500">No bills in this range.</p>}
        {invoices?.map((i: any) => (
          <Link key={i.id} href={`/billing/${i.id}`} className="list-row">
            <div className="min-w-0">
              <div className="truncate font-medium">{i.patients?.name}</div>
              <div className="text-xs text-slate-500">
                {i.invoice_no} · {DEPT_LABEL[i.department]} · {fmtDateTime(i.created_at)}
              </div>
            </div>
            <div className="text-right">
              <div className={`font-semibold ${i.status === 'cancelled' ? 'text-slate-400 line-through' : ''}`}>
                {inr(i.total)}
              </div>
              <div className="text-xs text-slate-500">
                {i.status === 'paid' ? i.payment_mode : <span className="text-amber-600">{i.status}</span>}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
