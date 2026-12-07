import { requireRole, DEPT_LABEL } from '@/lib/auth';
import { HandCoins } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { inr, istToday, istMonthStart } from '@/lib/format';
import PrintButton from '@/components/PrintButton';

export const dynamic = 'force-dynamic';

export default async function Settlements({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { from, to } = await searchParams;
  const { supabase } = await requireRole(['admin']);
  const f = from || istMonthStart();
  const t = to || istToday();

  const [deps, items] = await Promise.all([
    supabase.rpc('settlement_departments', { p_from: f, p_to: t }),
    supabase.rpc('settlement_items', { p_from: f, p_to: t }),
  ]);
  const rows = (deps.data ?? []) as any[];
  const detail = (items.data ?? []) as any[];

  return (
    <div className="space-y-5">
      <PageHeader icon={HandCoins} title="Settlements" subtitle="Clinic share and partner payouts">
        <PrintButton />
      </PageHeader>

      <form className="card grid grid-cols-2 items-end gap-3 md:grid-cols-4 print:hidden">
        <div>
          <label className="label">From</label>
          <input type="date" name="from" defaultValue={f} className="input" />
        </div>
        <div>
          <label className="label">To</label>
          <input type="date" name="to" defaultValue={t} className="input" />
        </div>
        <button className="btn-primary">Show</button>
      </form>

      <p className="text-sm text-slate-500">
        {f} to {t}. Cancelled bills are excluded. &ldquo;Clinic share&rdquo; stays with the clinic; &ldquo;Partner
        payable&rdquo; is what belongs to the pharmacy or scan centre.
      </p>

      <div className="grid gap-3 md:grid-cols-3">
        {rows.map((r) => (
          <div key={r.department} className="card space-y-1">
            <div className="font-semibold">{DEPT_LABEL[r.department]}</div>
            <div className="text-xs text-slate-500">{r.invoice_count} bills</div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Billed (after discount)</span>
              <span className="font-semibold">{inr(r.net)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Clinic share</span>
              <span className="font-semibold text-brand-700">{inr(r.clinic_share)}</span>
            </div>
            {r.department !== 'clinic' && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Payable to partner</span>
                <span className="font-semibold">{inr(r.partner_payable)}</span>
              </div>
            )}
          </div>
        ))}
        {!rows.length && <p className="text-sm text-slate-500">No bills in this range.</p>}
      </div>

      {['clinic', 'pharmacy', 'scan'].map((d) => {
        const list = detail.filter((x) => x.department === d);
        if (!list.length) return null;
        return (
          <section key={d} className="card">
            <h2 className="mb-2 font-semibold">{DEPT_LABEL[d]}: item-wise</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px]">
                <thead className="border-b border-slate-200">
                  <tr>
                    <th className="th">Item</th>
                    <th className="th text-right">Qty</th>
                    <th className="th text-right">Net</th>
                    <th className="th text-right">Clinic share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.map((x, i) => (
                    <tr key={i}>
                      <td className="td">{x.description}</td>
                      <td className="td text-right">{Number(x.qty)}</td>
                      <td className="td text-right">{inr(x.net)}</td>
                      <td className="td text-right">{inr(x.clinic_share)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
