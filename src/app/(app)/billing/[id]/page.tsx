import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Stethoscope, Ban, CheckCircle2, ArrowLeft, User } from 'lucide-react';
import { cancelInvoice, markInvoicePaid } from '@/app/actions';
import { getSession, DEPT_LABEL } from '@/lib/auth';
import { fmtDateTime, inr, amountInWords } from '@/lib/format';
import { CLINIC } from '@/lib/clinic';
import { PageHeader, StatusBadge, DeptBadge, payLabel } from '@/components/ui';
import PrintButton from '@/components/PrintButton';
import ConfirmAction from '@/components/ConfirmAction';

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  return { title: 'Bill' };
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';

  const { data: inv } = await supabase
    .from('invoices')
    .select('*, patients(id, name, uhid, phone, age, gender, address), invoice_items(*)')
    .eq('id', id)
    .maybeSingle();
  if (!inv) notFound();

  const items = [...(inv.invoice_items ?? [])];
  const p = inv.patients ?? {};
  const stamp = inv.status === 'paid' ? { t: 'PAID', c: 'text-emerald-600/25 border-emerald-600/25' } : inv.status === 'cancelled' ? { t: 'CANCELLED', c: 'text-red-600/25 border-red-600/25' } : null;

  return (
    <div>
      <PageHeader
        crumbs={[{ label: 'Billing', href: '/billing' }, { label: inv.invoice_no }]}
        title={
          <span className="flex items-center gap-3">
            {inv.invoice_no} <StatusBadge status={inv.status} />
          </span>
        }
        subtitle={`${DEPT_LABEL[inv.department]} · ${fmtDateTime(inv.created_at)}`}
      >
        <Link href="/billing" className="btn-subtle max-sm:hidden">
          <ArrowLeft size={16} /> Back
        </Link>
        <PrintButton label="Print" />
        {isAdmin && inv.status === 'pending' && (
          <ConfirmAction
            action={markInvoicePaid}
            fields={{ id: inv.id }}
            label="Mark as paid"
            icon={<CheckCircle2 size={16} />}
            title="Mark this bill as paid?"
            text={`Confirm that ${inr(inv.total)} has been received from ${p.name}.`}
            confirmLabel="Mark as paid"
            className="btn-primary"
          />
        )}
        {isAdmin && inv.status !== 'cancelled' && (
          <ConfirmAction
            action={cancelInvoice}
            fields={{ id: inv.id }}
            label="Cancel bill"
            icon={<Ban size={16} />}
            title="Cancel this bill?"
            text="The bill stays on record marked as cancelled and is removed from all totals and settlements. This cannot be undone."
            confirmLabel="Cancel bill"
            danger
            className="btn-danger"
          />
        )}
      </PageHeader>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Document */}
        <article className="card relative mx-auto w-full max-w-[820px] overflow-hidden print:max-w-none print:border-0 print:shadow-none">
          <div className="h-1.5 bg-gradient-to-r from-brand-500 to-brand-700" />
          <div className="p-6 md:p-10">
            {/* letterhead */}
            <header className="flex flex-wrap items-start justify-between gap-6">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                  <Stethoscope size={22} />
                </span>
                <div>
                  <div className="text-lg font-bold tracking-tight text-slate-900">{CLINIC.name}</div>
                  <div className="text-[13px] text-slate-500">{DEPT_LABEL[inv.department]}</div>
                  {CLINIC.address && <div className="text-xs text-slate-500">{CLINIC.address}</div>}
                  {CLINIC.phone && <div className="text-xs text-slate-500">Ph: {CLINIC.phone}</div>}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  {inv.status === 'pending' ? 'Bill' : 'Bill / Receipt'}
                </div>
                <div className="mt-1 text-lg font-semibold tabular text-slate-900">{inv.invoice_no}</div>
              </div>
            </header>

            {inv.department === 'clinic' && (
              <div className="mt-5 text-[13px] text-slate-600">
                <span className="font-semibold text-slate-800">{CLINIC.doctor}</span>, {CLINIC.qualifications} · {CLINIC.title}
              </div>
            )}

            {/* meta */}
            <section className="mt-8 grid gap-6 rounded-xl bg-slate-50 p-5 sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Billed to</div>
                <div className="mt-1.5 font-semibold text-slate-900">{p.name}</div>
                <div className="text-[13px] text-slate-600">
                  {p.uhid}
                  {p.age ? ` · ${p.age} yrs` : ''}
                  {p.gender ? ` · ${p.gender}` : ''}
                </div>
                {p.phone && <div className="text-[13px] text-slate-600">{p.phone}</div>}
                {p.address && <div className="text-[13px] text-slate-600">{p.address}</div>}
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-[13px] sm:text-right">
                <dt className="text-slate-500 sm:text-left">Date</dt>
                <dd className="font-medium text-slate-900">{fmtDateTime(inv.created_at)}</dd>
                <dt className="text-slate-500 sm:text-left">Payment</dt>
                <dd className="font-medium text-slate-900">{inv.status === 'pending' ? 'Due' : payLabel(inv.payment_mode)}</dd>
                <dt className="text-slate-500 sm:text-left">Status</dt>
                <dd className="sm:flex sm:justify-end">
                  <StatusBadge status={inv.status} />
                </dd>
              </dl>
            </section>

            {/* items */}
            <div className="mt-8 overflow-x-auto">
              <table className="w-full min-w-[460px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                    <th className="w-10 pb-2.5 font-medium">#</th>
                    <th className="pb-2.5 font-medium">Description</th>
                    <th className="pb-2.5 text-right font-medium">Qty</th>
                    <th className="pb-2.5 text-right font-medium">Rate</th>
                    <th className="pb-2.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((it: any, i: number) => (
                    <tr key={it.id} className="border-b border-slate-100">
                      <td className="py-3 text-slate-400 tabular">{i + 1}</td>
                      <td className="py-3 font-medium text-slate-800">{it.description}</td>
                      <td className="py-3 text-right tabular text-slate-600">{Number(it.qty)}</td>
                      <td className="py-3 text-right tabular text-slate-600">{inr(it.unit_price)}</td>
                      <td className="py-3 text-right font-medium tabular text-slate-900">{inr(it.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* totals */}
            <section className="relative mt-6 flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between">
              {stamp && (
                <div className="pointer-events-none absolute left-1/2 top-2 hidden -translate-x-1/2 rotate-[-12deg] select-none sm:block print:block">
                  <span className={`rounded-lg border-[3px] px-4 py-1 text-4xl font-black tracking-widest ${stamp.c}`}>{stamp.t}</span>
                </div>
              )}
              <div className="max-w-xs text-[13px]">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Amount in words</div>
                <div className="mt-1 font-medium text-slate-700">{amountInWords(Number(inv.total))}</div>
                {inv.notes && (
                  <>
                    <div className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Notes</div>
                    <div className="mt-1 text-slate-600">{inv.notes}</div>
                  </>
                )}
              </div>
              <dl className="w-full space-y-2 text-sm sm:w-64">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Subtotal</dt>
                  <dd className="tabular text-slate-800">{inr(inv.subtotal)}</dd>
                </div>
                {Number(inv.discount) > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Discount</dt>
                    <dd className="tabular text-slate-800">− {inr(inv.discount)}</dd>
                  </div>
                )}
                <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
                  <dt className="font-semibold text-slate-900">Total</dt>
                  <dd className="text-xl font-bold tabular text-slate-900">{inr(inv.total)}</dd>
                </div>
              </dl>
            </section>

            <footer className="mt-14 flex items-end justify-between gap-6 border-t border-dashed border-slate-200 pt-6 text-xs text-slate-400">
              <div>
                Thank you. Get well soon.
                <br />
                This is a computer-generated bill.
              </div>
              <div className="text-center">
                <div className="mb-1 h-8 w-40 border-b border-slate-300" />
                Authorised signatory
              </div>
            </footer>
          </div>
        </article>

        {/* Side panel */}
        <aside className="space-y-4 print:hidden xl:sticky xl:top-20">
          <div className="card card-pad">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">Patient</div>
            <Link href={`/patients/${p.id}`} className="mt-2 flex items-center gap-3 rounded-lg p-1 -m-1 hover:bg-slate-50">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                <User size={17} />
              </span>
              <span>
                <span className="block text-sm font-medium text-slate-900">{p.name}</span>
                <span className="block text-xs text-slate-500">Open patient record →</span>
              </span>
            </Link>
          </div>

          {isAdmin && (
            <div className="card overflow-hidden">
              <div className="card-head">
                <div className="card-title">Revenue share</div>
                <DeptBadge dept={inv.department} />
              </div>
              <ul className="divide-y divide-slate-100 text-[13px]">
                {items.map((it: any) => (
                  <li key={it.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate text-slate-700">{it.description}</span>
                      <span className="text-xs text-slate-400">
                        {Number(it.clinic_share_pct)}% of {inr(it.net_amount)}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium tabular text-slate-900">{inr(it.clinic_share_amount)}</span>
                  </li>
                ))}
              </ul>
              <dl className="space-y-1.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5 text-[13px]">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Clinic share</dt>
                  <dd className="font-semibold tabular text-brand-700">{inr(inv.clinic_share_amount)}</dd>
                </div>
                {inv.department !== 'clinic' && (
                  <>
                    <div className="flex justify-between">
                      <dt className="text-slate-600">{DEPT_LABEL[inv.department]} keeps</dt>
                      <dd className="font-semibold tabular text-slate-900">{inr(inv.partner_amount)}</dd>
                    </div>
                    <p className="pt-1 text-xs leading-relaxed text-slate-500">
                      Paid to the {DEPT_LABEL[inv.department].toLowerCase()}. The clinic share is added to what they owe on the Settlements page.
                    </p>
                  </>
                )}
              </dl>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
