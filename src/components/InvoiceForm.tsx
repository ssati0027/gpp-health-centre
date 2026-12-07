'use client';

import { useActionState, useState } from 'react';
import { createInvoiceAction } from '@/app/actions';
import { inr } from '@/lib/format';

type Svc = { id: string; department: string; name: string; price: number };
type Item = { key: number; service_id: string | null; description: string; qty: string; unit_price: string };

const LABEL: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };

export default function InvoiceForm({
  patient,
  services,
  fixedDept,
}: {
  patient: { id: string; name: string; uhid: string };
  services: Svc[];
  fixedDept: string | null; // null = admin may choose
}) {
  const [dept, setDept] = useState(fixedDept ?? 'clinic');
  const [items, setItems] = useState<Item[]>([]);
  const [discount, setDiscount] = useState('0');
  const [payment, setPayment] = useState('cash');
  const [state, action, pending] = useActionState(createInvoiceAction, null as any);

  const catalogue = services.filter((s) => s.department === dept);
  const subtotal = items.reduce((t, i) => t + (Number(i.qty) || 0) * (Number(i.unit_price) || 0), 0);
  const disc = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const total = subtotal - disc;

  const nextKey = () => Math.max(0, ...items.map((i) => i.key)) + 1;
  const addService = (id: string) => {
    const s = catalogue.find((x) => x.id === id);
    if (!s) return;
    setItems([...items, { key: nextKey(), service_id: s.id, description: s.name, qty: '1', unit_price: String(s.price) }]);
  };
  const addCustom = () =>
    setItems([...items, { key: nextKey(), service_id: null, description: '', qty: '1', unit_price: '' }]);
  const patch = (key: number, p: Partial<Item>) => setItems(items.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const payload = JSON.stringify(
    items.map((i) => ({
      service_id: i.service_id,
      description: i.description,
      qty: Number(i.qty),
      unit_price: Number(i.unit_price) || 0,
    }))
  );

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="patient_id" value={patient.id} />
      <input type="hidden" name="department" value={dept} />
      <input type="hidden" name="items" value={payload} />

      <div className="card">
        <div className="text-sm text-slate-500">Billing for</div>
        <div className="text-lg font-semibold">
          {patient.name} <span className="text-sm font-normal text-slate-400">({patient.uhid})</span>
        </div>
        {fixedDept === null ? (
          <div className="mt-3">
            <label className="label">Department</label>
            <select
              className="input md:w-60"
              value={dept}
              onChange={(e) => {
                setDept(e.target.value);
                setItems([]);
              }}
            >
              {Object.entries(LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="mt-1 text-sm text-slate-500">Department: {LABEL[dept]}</div>
        )}
      </div>

      <div className="card space-y-3">
        <div className="flex flex-col gap-2 md:flex-row">
          <select
            className="input md:max-w-xs"
            value=""
            onChange={(e) => {
              addService(e.target.value);
            }}
          >
            <option value="">+ Add from catalogue</option>
            {catalogue.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.price ? `- ${inr(s.price)}` : ''}
              </option>
            ))}
          </select>
          <button type="button" className="btn-ghost" onClick={addCustom}>
            + Custom item
          </button>
        </div>

        {items.length === 0 && <p className="text-sm text-slate-500">No items yet.</p>}

        <div className="space-y-3">
          {items.map((i) => (
            <div key={i.key} className="grid grid-cols-6 gap-2 rounded-lg border border-slate-200 p-3 md:grid-cols-12">
              <div className="col-span-6 md:col-span-5">
                <label className="label md:hidden">Item</label>
                <input
                  className="input"
                  placeholder="Description"
                  value={i.description}
                  onChange={(e) => patch(i.key, { description: e.target.value })}
                />
              </div>
              <div className="col-span-2 md:col-span-2">
                <label className="label md:hidden">Qty</label>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={i.qty}
                  onChange={(e) => patch(i.key, { qty: e.target.value })}
                />
              </div>
              <div className="col-span-2 md:col-span-2">
                <label className="label md:hidden">Price</label>
                <input
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="Price"
                  value={i.unit_price}
                  onChange={(e) => patch(i.key, { unit_price: e.target.value })}
                />
              </div>
              <div className="col-span-2 flex items-center justify-between gap-2 md:col-span-3">
                <span className="font-medium">{inr((Number(i.qty) || 0) * (Number(i.unit_price) || 0))}</span>
                <button
                  type="button"
                  className="text-sm text-red-600"
                  onClick={() => setItems(items.filter((x) => x.key !== i.key))}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <div>
            <label className="label">Discount (₹)</label>
            <input
              className="input"
              name="discount"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Payment</label>
            <select className="input" name="payment_mode" value={payment} onChange={(e) => setPayment(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="due">Not paid yet (due)</option>
            </select>
          </div>
          <div>
            <label className="label">Notes (optional)</label>
            <input className="input" name="notes" />
          </div>
        </div>
        <div className="flex flex-col justify-end space-y-1 text-right">
          <div className="text-sm text-slate-500">Subtotal {inr(subtotal)}</div>
          <div className="text-sm text-slate-500">Discount − {inr(disc)}</div>
          <div className="text-2xl font-bold">{inr(total)}</div>
        </div>
      </div>

      {state?.error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button className="btn-primary w-full md:w-auto" disabled={pending || items.length === 0}>
        {pending ? 'Saving…' : 'Save bill'}
      </button>
    </form>
  );
}
