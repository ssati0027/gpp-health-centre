import Link from 'next/link';
import { Download, HandCoins, Building2, CheckCircle2, AlertTriangle, Trash2, Wallet } from 'lucide-react';
import { requireRole, DEPT_LABEL } from '@/lib/auth';
import { inr, inr0, fmtDate } from '@/lib/format';
import { PageHeader, Empty, DeptBadge, Badge } from '@/components/ui';
import PrintButton from '@/components/PrintButton';
import DateRange, { resolveRange } from '@/components/DateRange';
import { RecordPaymentButton, PartnerStatementButton } from '@/components/AdminModals';
import ConfirmAction from '@/components/ConfirmAction';
import { recordPartnerPayment, deletePartnerPayment } from '@/app/actions';
import { DEPT_COLOR } from '@/lib/colors';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Settlements' };

const MODE: Record<string, string> = { cash: 'Cash', upi: 'UPI', bank: 'Bank transfer', cheque: 'Cheque' };

export default async function Settlements({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; preset?: string; partner?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['admin']);
  const { from, to, preset } = resolveRange(sp, 'month');
  const partnerFilter = sp.partner === 'pharmacy' || sp.partner === 'scan' ? sp.partner : 'all';
  const back = `/settlements?from=${from}&to=${to}${partnerFilter !== 'all' ? `&partner=${partnerFilter}` : ''}`;

  const [deps, bal, pays] = await Promise.all([
    supabase.rpc('income_summary', { p_from: from, p_to: to }),
    supabase.rpc('partner_balances'),
    supabase.from('partner_payments').select('*').gte('paid_on', from).lte('paid_on', to).order('paid_on', { ascending: false }),
  ]);
  const rows = (deps.data ?? []) as any[];
  const balances = (bal.data ?? []) as any[];
  const payments = (pays.data ?? []) as any[];
  const ledgerReady = !bal.error && !pays.error;

  const get = (d: string) => rows.find((r) => r.department === d);
  const totalNet = rows.reduce((s, r) => s + Number(r.total), 0);
  const totalShare = rows.reduce((s, r) => s + Number(r.clinic_share), 0);
  const receivedIn = (d: string) => payments.filter((p) => p.department === d).reduce((s, p) => s + Number(p.amount), 0);
  const shownPayments = partnerFilter === 'all' ? payments : payments.filter((p) => p.department === partnerFilter);
  const partners: ('pharmacy' | 'scan')[] = ['pharmacy', 'scan'];
  const periodLabel = `${fmtDate(from)} – ${fmtDate(to)}`;

  return (
    <div>
      <PageHeader title="Settlements" subtitle="The pharmacy and scan centre collect from patients themselves and hand over the clinic’s share. Track what each one owes.">
        <a href={`/api/export/settlements?from=${from}&to=${to}`} className="btn-ghost">
          <Download size={16} /> Excel
        </a>
        <PrintButton />
      </PageHeader>

      {!ledgerReady && (
        <div className="card card-pad mb-5 flex items-start gap-3 border-amber-200 bg-amber-50 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            To track payments received from partners, run <code className="font-mono">supabase/005_daily_income.sql</code> in the Supabase SQL
            Editor, then refresh.
          </div>
        </div>
      )}

      {/* Balances: all-time, independent of date range */}
      <section className="grid gap-4 md:grid-cols-2">
        {partners.map((d) => {
          const b = balances.find((x) => x.department === d);
          const owed = Number(b?.outstanding ?? 0);
          const settled = ledgerReady && owed <= 0.009;
          return (
            <div key={d} className="card card-pad">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                  {DEPT_LABEL[d]} owes the clinic
                </div>
                {ledgerReady && (
                  <div className="flex items-center gap-1.5">
                    <PartnerStatementButton
                      dept={d}
                      earned={Number(b?.earned ?? 0)}
                      received={Number(b?.received ?? 0)}
                      outstanding={owed}
                      periodLabel={periodLabel}
                      periodEarned={Number(get(d)?.total ?? 0)}
                      periodShare={Number(get(d)?.clinic_share ?? 0)}
                    />
                    <RecordPaymentButton dept={d} outstanding={owed} action={recordPartnerPayment} back={back} />
                  </div>
                )}
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <span className={`text-2xl font-semibold tabular tracking-tight ${settled ? 'text-slate-900' : 'text-amber-600'}`}>
                  {ledgerReady ? inr0(Math.max(0, owed)) : '—'}
                </span>
                {settled && (
                  <Badge tone="green">
                    <CheckCircle2 size={12} /> Settled
                  </Badge>
                )}
                {ledgerReady && owed < -0.009 && <Badge tone="blue">Advance {inr0(-owed)}</Badge>}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Outstanding balance to date
                {ledgerReady && ` · share earned ${inr0(b?.earned ?? 0)} · received ${inr0(b?.received ?? 0)}`}
              </div>
            </div>
          );
        })}
      </section>

      <div className="mb-5 mt-8 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h2 className="text-base font-semibold text-slate-900">Selected period</h2>
        <DateRange base="/settlements" from={from} to={to} preset={preset} />
      </div>
      <div className="mb-4 hidden text-sm text-slate-600 print:block">
        Period: {fmtDate(from)} to {fmtDate(to)}
      </div>

      {!rows.length && !payments.length ? (
        <div className="card">
          <Empty icon={HandCoins} title="No income or payments in this period" text="Choose another date range." />
        </div>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-3">
            <div className="card card-pad bg-gradient-to-br from-brand-700 to-brand-900 text-white">
              <div className="flex items-center justify-between text-[13px] font-medium text-brand-100">
                Clinic earnings <Building2 size={16} />
              </div>
              <div className="mt-2 text-2xl font-semibold tabular tracking-tight">{inr0(totalShare)}</div>
              <div className="mt-1 text-xs text-brand-200">
                Clinic {inr0(get('clinic')?.clinic_share ?? 0)} + partner shares {inr0(totalShare - Number(get('clinic')?.clinic_share ?? 0))}
              </div>
            </div>
            {partners.map((d) => {
              const r = get(d);
              const share = Number(r?.clinic_share ?? 0);
              const rec = receivedIn(d);
              return (
                <div key={d} className="card card-pad">
                  <div className="flex items-center justify-between text-[13px] font-medium text-slate-500">
                    Share from {DEPT_LABEL[d]}
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                  </div>
                  <div className="mt-2 text-2xl font-semibold tabular tracking-tight text-slate-900">{inr0(share)}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    on {inr0(r?.total ?? 0)} they collected · {r?.days_entered ?? 0} days
                  </div>
                  {ledgerReady && (
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="text-slate-500">Received this period</span>
                      <span className="font-semibold tabular text-slate-900">{inr0(rec)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {ledgerReady && (
            <section className="card mt-6 overflow-hidden">
              <div className="card-head flex-wrap">
                <div className="flex items-center gap-2">
                  <Wallet size={16} className="text-slate-400" />
                  <span className="card-title">Payments received from partners</span>
                  <span className="text-xs text-slate-500">({shownPayments.length})</span>
                </div>
                {payments.length > 0 && (
                  <div className="seg print:hidden">
                    <Link href={`/settlements?from=${from}&to=${to}`} scroll={false} className={partnerFilter === 'all' ? 'on' : ''}>
                      All
                    </Link>
                    <Link href={`/settlements?from=${from}&to=${to}&partner=pharmacy`} scroll={false} className={partnerFilter === 'pharmacy' ? 'on' : ''}>
                      Pharmacy
                    </Link>
                    <Link href={`/settlements?from=${from}&to=${to}&partner=scan`} scroll={false} className={partnerFilter === 'scan' ? 'on' : ''}>
                      Scan
                    </Link>
                  </div>
                )}
              </div>
              {!shownPayments.length ? (
                <p className="px-5 py-6 text-sm text-slate-500">
                  {payments.length ? 'No payments from this partner in this period.' : 'No payments recorded in this period. Use “Record payment” when the pharmacy or scan centre hands over the share.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>From</th>
                        <th className="max-sm:hidden">Mode</th>
                        <th className="max-md:hidden">Reference</th>
                        <th className="num">Amount</th>
                        <th className="w-px print:hidden" />
                      </tr>
                    </thead>
                    <tbody>
                      {shownPayments.map((p) => (
                        <tr key={p.id}>
                          <td className="whitespace-nowrap">{fmtDate(p.paid_on)}</td>
                          <td>
                            <DeptBadge dept={p.department} />
                          </td>
                          <td className="max-sm:hidden text-slate-600">{MODE[p.mode] ?? p.mode}</td>
                          <td className="max-md:hidden text-slate-500">{p.reference || '—'}</td>
                          <td className="num font-medium text-slate-900">{inr(p.amount)}</td>
                          <td className="print:hidden">
                            <ConfirmAction
                              action={deletePartnerPayment}
                              fields={{ id: p.id, back }}
                              label=""
                              icon={<Trash2 size={15} />}
                              title="Remove this payment entry?"
                              text={`${inr(p.amount)} from ${DEPT_LABEL[p.department]} on ${fmtDate(p.paid_on)} will be removed, and their outstanding balance goes up by the same amount. Use this only to fix a wrong entry.`}
                              confirmLabel="Remove"
                              danger
                              className="icon-btn hover:bg-red-50 hover:text-red-600"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={2}>Total received</td>
                        <td className="max-sm:hidden" />
                        <td className="max-md:hidden" />
                        <td className="num">{inr(shownPayments.reduce((s, p) => s + Number(p.amount), 0))}</td>
                        <td className="print:hidden" />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </section>
          )}

          {rows.length > 0 && (
            <section className="card mt-6 overflow-hidden">
              <div className="card-head">
                <div className="card-title">Section summary</div>
                <span className="text-xs text-slate-500">Each section collects its own income</span>
              </div>
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Section</th>
                      <th className="num max-sm:hidden">Days</th>
                      <th className="num max-lg:hidden">Cash</th>
                      <th className="num max-lg:hidden">UPI</th>
                      <th className="num max-lg:hidden">Card</th>
                      <th className="num">Collected</th>
                      <th className="num">Clinic share</th>
                      <th className="num max-sm:hidden">Section keeps</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.department}>
                        <td>
                          <DeptBadge dept={r.department} />
                        </td>
                        <td className="num max-sm:hidden">{r.days_entered}</td>
                        <td className="num max-lg:hidden text-slate-600">{inr(r.cash)}</td>
                        <td className="num max-lg:hidden text-slate-600">{inr(r.upi)}</td>
                        <td className="num max-lg:hidden text-slate-600">{inr(r.card)}</td>
                        <td className="num font-medium text-slate-900">{inr(r.total)}</td>
                        <td className="num font-medium text-brand-700">{inr(r.clinic_share)}</td>
                        <td className="num max-sm:hidden text-slate-600">{r.department === 'clinic' ? '—' : inr(r.partner_keeps)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total</td>
                      <td className="num max-sm:hidden" />
                      <td className="num max-lg:hidden">{inr(rows.reduce((s, r) => s + Number(r.cash), 0))}</td>
                      <td className="num max-lg:hidden">{inr(rows.reduce((s, r) => s + Number(r.upi), 0))}</td>
                      <td className="num max-lg:hidden">{inr(rows.reduce((s, r) => s + Number(r.card), 0))}</td>
                      <td className="num">{inr(totalNet)}</td>
                      <td className="num text-brand-700">{inr(totalShare)}</td>
                      <td className="num max-sm:hidden">{inr(totalNet - totalShare)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
