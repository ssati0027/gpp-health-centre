import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cancelInvoice, markInvoicePaid } from '@/app/actions';
import { getSession, DEPT_LABEL } from '@/lib/auth';
import { fmtDateTime, inr } from '@/lib/format';
import PrintButton from '@/components/PrintButton';

export const dynamic = 'force-dynamic';

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';

  const { data: inv } = await supabase
    .from('invoices')
    .select('*, patients(name, uhid, phone, age, gender), invoice_items(*)')
    .eq('id', id)
    .maybeSingle();
  if (!inv) notFound();

  const items = [...(inv.invoice_items ?? [])];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap gap-2 print:hidden">
        <Link href="/billing" className="btn-ghost">
          ← Bills
        </Link>
        <PrintButton label="Print bill" />
        {isAdmin && inv.status === 'pending' && (
          <form action={markInvoicePaid}>
            <input type="hidden" name="id" value={inv.id} />
            <button className="btn-ghost">Mark as paid</button>
          </form>
        )}
        {isAdmin && inv.status !== 'cancelled' && (
          <form action={cancelInvoice}>
            <input type="hidden" name="id" value={inv.id} />
            <button className="btn-danger">Cancel bill</button>
          </form>
        )}
      </div>

      <div className="card space-y-5 print:border-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <div className="text-lg font-bold text-brand-700">GPP Health Centre</div>
            <div className="text-sm text-slate-600">{DEPT_LABEL[inv.department]}</div>
            {inv.department === 'clinic' && (
              <div className="text-xs text-slate-500">
                Dr Ravikeerti P Goudar, MBBS MD CPCDM
                <br />
                Consultant Physician and Diabetologist
              </div>
            )}
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold">{inv.invoice_no}</div>
            <div className="text-slate-500">{fmtDateTime(inv.created_at)}</div>
            {inv.status === 'cancelled' && <div className="font-semibold text-red-600">CANCELLED</div>}
            {inv.status === 'pending' && <div className="font-semibold text-amber-600">PAYMENT DUE</div>}
          </div>
        </div>

        <div className="text-sm">
          <div className="font-semibold">{inv.patients?.name}</div>
          <div className="text-slate-500">
            {inv.patients?.uhid}
            {inv.patients?.age ? ` · ${inv.patients.age} yrs` : ''}
            {inv.patients?.gender ? ` · ${inv.patients.gender}` : ''}
            {inv.patients?.phone ? ` · ${inv.patients.phone}` : ''}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px]">
            <thead className="border-b border-slate-200">
              <tr>
                <th className="th">Item</th>
                <th className="th text-right">Qty</th>
                <th className="th text-right">Rate</th>
                <th className="th text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it: any) => (
                <tr key={it.id}>
                  <td className="td">{it.description}</td>
                  <td className="td text-right">{Number(it.qty)}</td>
                  <td className="td text-right">{inr(it.unit_price)}</td>
                  <td className="td text-right">{inr(it.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ml-auto max-w-xs space-y-1 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-500">Subtotal</span>
            <span>{inr(inv.subtotal)}</span>
          </div>
          {Number(inv.discount) > 0 && (
            <div className="flex justify-between">
              <span className="text-slate-500">Discount</span>
              <span>− {inr(inv.discount)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-slate-200 pt-1 text-lg font-bold">
            <span>Total</span>
            <span>{inr(inv.total)}</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Payment</span>
            <span className="capitalize">{inv.payment_mode === 'due' ? 'Due' : inv.payment_mode}</span>
          </div>
        </div>
        {inv.notes && <p className="text-sm text-slate-600">Note: {inv.notes}</p>}
      </div>

      {isAdmin && (
        <div className="card print:hidden">
          <h2 className="mb-2 font-semibold">Share breakdown (admin only)</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px]">
              <thead className="border-b border-slate-200">
                <tr>
                  <th className="th">Item</th>
                  <th className="th text-right">Net</th>
                  <th className="th text-right">Clinic %</th>
                  <th className="th text-right">Clinic share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((it: any) => (
                  <tr key={it.id}>
                    <td className="td">{it.description}</td>
                    <td className="td text-right">{inr(it.net_amount)}</td>
                    <td className="td text-right">{Number(it.clinic_share_pct)}%</td>
                    <td className="td text-right">{inr(it.clinic_share_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex justify-between text-sm font-medium">
            <span>Clinic {inr(inv.clinic_share_amount)}</span>
            <span>Partner {inr(inv.partner_amount)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
