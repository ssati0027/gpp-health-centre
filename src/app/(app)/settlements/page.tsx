import { Download, HandCoins, Building2 } from 'lucide-react';
import { requireRole, DEPT_LABEL } from '@/lib/auth';
import { inr, inr0, fmtDate } from '@/lib/format';
import { PageHeader, Empty, DeptBadge } from '@/components/ui';
import PrintButton from '@/components/PrintButton';
import DateRange, { resolveRange } from '@/components/DateRange';
import { DEPT_COLOR } from '@/lib/colors';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Settlements' };

export default async function Settlements({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; preset?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['admin']);
  const { from, to, preset } = resolveRange(sp, 'month');

  const [deps, items] = await Promise.all([
    supabase.rpc('settlement_departments', { p_from: from, p_to: to }),
    supabase.rpc('settlement_items', { p_from: from, p_to: to }),
  ]);
  const rows = (deps.data ?? []) as any[];
  const detail = (items.data ?? []) as any[];
  const get = (d: string) => rows.find((r) => r.department === d);
  const totalNet = rows.reduce((s, r) => s + Number(r.net), 0);
  const totalShare = rows.reduce((s, r) => s + Number(r.clinic_share), 0);
  const partners = ['pharmacy', 'scan'];

  return (
    <div>
      <PageHeader title="Settlements" subtitle="What the clinic keeps, and what to pay each partner, for the selected period.">
        <a href={`/api/export/settlements?from=${from}&to=${to}`} className="btn-ghost">
          <Download size={16} /> Export
        </a>
        <PrintButton />
      </PageHeader>

      <div className="mb-5 print:hidden">
        <DateRange base="/settlements" from={from} to={to} preset={preset} />
      </div>
      <div className="mb-4 hidden text-sm text-slate-600 print:block">
        Settlement for {fmtDate(from)} to {fmtDate(to)}
      </div>

      {!rows.length ? (
        <div className="card">
          <Empty icon={HandCoins} title="No bills in this period" text="Choose another date range." />
        </div>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-3">
            <div className="card card-pad bg-gradient-to-br from-brand-700 to-brand-900 text-white">
              <div className="flex items-center justify-between text-[13px] font-medium text-brand-100">
                Clinic keeps <Building2 size={16} />
              </div>
              <div className="mt-2 text-3xl font-semibold tabular tracking-tight">{inr0(totalShare)}</div>
              <div className="mt-1 text-xs text-brand-200">
                of {inr0(totalNet)} billed · {totalNet ? Math.round((totalShare / totalNet) * 100) : 0}%
              </div>
            </div>
            {partners.map((d) => {
              const r = get(d);
              return (
                <div key={d} className="card card-pad">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-slate-500">Pay {DEPT_LABEL[d]}</span>
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                  </div>
                  <div className="mt-2 text-3xl font-semibold tabular tracking-tight text-slate-900">{inr0(r?.partner_payable ?? 0)}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    {r?.invoice_count ?? 0} bills · {inr0(r?.net ?? 0)} billed · clinic share {inr0(r?.clinic_share ?? 0)}
                  </div>
                </div>
              );
            })}
          </section>

          <section className="card mt-6 overflow-hidden">
            <div className="card-head">
              <div className="card-title">Department summary</div>
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th className="num">Bills</th>
                    <th className="num max-sm:hidden">Gross</th>
                    <th className="num max-md:hidden">Discount</th>
                    <th className="num">Net billed</th>
                    <th className="num">Clinic share</th>
                    <th className="num">Partner payable</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.department}>
                      <td>
                        <DeptBadge dept={r.department} />
                      </td>
                      <td className="num">{r.invoice_count}</td>
                      <td className="num max-sm:hidden">{inr(r.gross)}</td>
                      <td className="num max-md:hidden text-slate-500">{Number(r.discount) ? `− ${inr(r.discount)}` : '—'}</td>
                      <td className="num font-medium text-slate-900">{inr(r.net)}</td>
                      <td className="num font-medium text-brand-700">{inr(r.clinic_share)}</td>
                      <td className="num font-medium text-slate-900">{r.department === 'clinic' ? '—' : inr(r.partner_payable)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td className="num">{rows.reduce((s, r) => s + Number(r.invoice_count), 0)}</td>
                    <td className="num max-sm:hidden">{inr(rows.reduce((s, r) => s + Number(r.gross), 0))}</td>
                    <td className="num max-md:hidden">{inr(rows.reduce((s, r) => s + Number(r.discount), 0))}</td>
                    <td className="num">{inr(totalNet)}</td>
                    <td className="num text-brand-700">{inr(totalShare)}</td>
                    <td className="num">{inr(totalNet - totalShare)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
            {['clinic', 'pharmacy', 'scan'].map((d) => {
              const list = detail.filter((x) => x.department === d);
              if (!list.length) return null;
              const net = list.reduce((s, x) => s + Number(x.net), 0);
              const share = list.reduce((s, x) => s + Number(x.clinic_share), 0);
              return (
                <section key={d} className="card overflow-hidden break-inside-avoid">
                  <div className="card-head">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                      <span className="card-title">{DEPT_LABEL[d]}</span>
                    </div>
                    <span className="text-xs text-slate-500">item-wise</span>
                  </div>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th className="num">Qty</th>
                        <th className="num">Net</th>
                        <th className="num">Clinic</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((x, i) => (
                        <tr key={i}>
                          <td className="text-slate-800">{x.description}</td>
                          <td className="num text-slate-500">{Number(x.qty)}</td>
                          <td className="num">{inr0(x.net)}</td>
                          <td className="num text-brand-700">{inr0(x.clinic_share)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={2}>Total</td>
                        <td className="num">{inr0(net)}</td>
                        <td className="num text-brand-700">{inr0(share)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
