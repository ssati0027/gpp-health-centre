'use client';

import Link from 'next/link';
import { useActionState, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Plus, Minus, Trash2, PackagePlus, Banknote, Smartphone, CreditCard, Clock3, Loader2, ShoppingCart, AlertCircle } from 'lucide-react';
import { createInvoiceAction } from '@/app/actions';
import { LatestPrescriptionLink } from './Prescriptions';

type Svc = { id: string; department: string; name: string; price: number };
type Item = { key: number; service_id: string | null; description: string; qty: number; unit_price: string };

const LABEL: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };
const PAYMENTS = [
  { k: 'cash', l: 'Cash', i: Banknote },
  { k: 'upi', l: 'UPI', i: Smartphone },
  { k: 'card', l: 'Card', i: CreditCard },
  { k: 'due', l: 'Due', i: Clock3 },
];
const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(n || 0);

export default function InvoiceForm({
  patient,
  services,
  fixedDept,
}: {
  patient: { id: string; name: string; uhid: string; phone?: string | null; age?: number | null; gender?: string | null };
  services: Svc[];
  fixedDept: string | null;
}) {
  const [dept, setDept] = useState(fixedDept ?? 'clinic');
  const [items, setItems] = useState<Item[]>([]);
  const [discount, setDiscount] = useState('');
  const [payment, setPayment] = useState('cash');
  const [notes, setNotes] = useState('');
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const [openList, setOpenList] = useState(false);
  const [state, action, pending] = useActionState(createInvoiceAction, null as any);
  const search = useRef<HTMLInputElement>(null);

  const catalogue = useMemo(() => services.filter((s) => s.department === dept), [services, dept]);
  const matches = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? catalogue.filter((x) => x.name.toLowerCase().includes(s)) : catalogue).slice(0, 8);
  }, [q, catalogue]);
  useEffect(() => setHi(0), [q]);

  const subtotal = items.reduce((t, i) => t + i.qty * (Number(i.unit_price) || 0), 0);
  const disc = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const total = subtotal - disc;
  const nextKey = () => Math.max(0, ...items.map((i) => i.key)) + 1;

  function addService(s: Svc) {
    const existing = items.find((i) => i.service_id === s.id);
    if (existing) setItems(items.map((i) => (i.key === existing.key ? { ...i, qty: i.qty + 1 } : i)));
    else setItems([...items, { key: nextKey(), service_id: s.id, description: s.name, qty: 1, unit_price: String(s.price || '') }]);
    setQ('');
    setOpenList(false);
    search.current?.focus();
  }
  function addCustom() {
    const name = q.trim();
    setItems([...items, { key: nextKey(), service_id: null, description: name, qty: 1, unit_price: '' }]);
    setQ('');
    setOpenList(false);
  }
  const patch = (key: number, p: Partial<Item>) => setItems(items.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const payload = JSON.stringify(
    items.map((i) => ({ service_id: i.service_id, description: i.description, qty: i.qty, unit_price: Number(i.unit_price) || 0 }))
  );
  const missingPrice = items.some((i) => !i.description.trim());

  return (
    <form action={action} className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <input type="hidden" name="patient_id" value={patient.id} />
      <input type="hidden" name="department" value={dept} />
      <input type="hidden" name="items" value={payload} />
      <input type="hidden" name="payment_mode" value={payment} />

      <div className="space-y-4">
        {/* patient + dept */}
        <div className="card card-pad flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-800">
              {patient.name.trim().charAt(0).toUpperCase()}
            </span>
            <div>
              <div className="font-semibold text-slate-900">{patient.name}</div>
              <div className="text-xs text-slate-500">
                {patient.uhid}
                {patient.age ? ` · ${patient.age} yrs` : ''}
                {patient.gender ? ` · ${patient.gender}` : ''}
                {patient.phone ? ` · ${patient.phone}` : ''}
              </div>
            </div>
            <Link href="/billing/new" className="btn-subtle btn-sm ml-1">
              Change
            </Link>
          </div>
          {dept === 'pharmacy' && <LatestPrescriptionLink patientId={patient.id} />}
          {fixedDept === null ? (
            <div className="seg">
              {Object.entries(LABEL).map(([k, v]) => (
                <button
                  type="button"
                  key={k}
                  className={dept === k ? 'on' : ''}
                  onClick={() => {
                    if (dept !== k) {
                      setDept(k);
                      setItems([]);
                    }
                  }}
                >
                  {v}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-sm text-slate-500">{LABEL[dept]}</span>
          )}
        </div>

        {/* items */}
        <div className="card">
          <div className="border-b border-slate-100 p-4 md:px-5">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                ref={search}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setOpenList(true);
                }}
                onFocus={() => setOpenList(true)}
                onBlur={() => setTimeout(() => setOpenList(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setHi((h) => Math.min(h + 1, matches.length));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setHi((h) => Math.max(h - 1, 0));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (matches[hi]) addService(matches[hi]);
                    else if (q.trim()) addCustom();
                  } else if (e.key === 'Escape') setOpenList(false);
                }}
                placeholder="Search services or type a custom item…"
                className="input h-11 pl-9"
                autoComplete="off"
              />
              {openList && (matches.length > 0 || q.trim()) && (
                <ul className="absolute z-20 mt-1.5 max-h-80 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl animate-in">
                  {matches.map((s, i) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => addService(s)}
                        onMouseEnter={() => setHi(i)}
                        className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm ${hi === i ? 'bg-slate-50' : ''}`}
                      >
                        <span className="text-slate-800">{s.name}</span>
                        <span className="tabular text-slate-500">{s.price ? money(s.price) : 'Set price'}</span>
                      </button>
                    </li>
                  ))}
                  {q.trim() && (
                    <li>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={addCustom}
                        onMouseEnter={() => setHi(matches.length)}
                        className={`flex w-full items-center gap-2 border-t border-slate-100 px-3.5 py-2.5 text-left text-sm text-brand-700 ${hi === matches.length ? 'bg-slate-50' : ''}`}
                      >
                        <PackagePlus size={16} /> Add “{q.trim()}” as a custom item
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
            {catalogue.length > 0 && items.length === 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {catalogue.slice(0, 6).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => addService(s)}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                  >
                    + {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-400">
                <ShoppingCart size={20} />
              </span>
              <div className="mt-3 text-sm font-semibold text-slate-900">No items yet</div>
              <p className="mt-1 text-sm text-slate-500">Search above or tap a common service to add it.</p>
            </div>
          ) : (
            <>
              <div className="hidden grid-cols-[minmax(0,1fr)_120px_120px_110px_36px] gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-2 text-xs font-medium text-slate-500 md:grid">
                <span>Item</span>
                <span className="text-center">Qty</span>
                <span className="text-right">Rate (₹)</span>
                <span className="text-right">Amount</span>
                <span />
              </div>
              <ul className="divide-y divide-slate-100">
                {items.map((i) => (
                  <li
                    key={i.key}
                    className="grid grid-cols-[minmax(0,1fr)_36px] items-center gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_120px_120px_110px_36px] md:px-5"
                  >
                    <input
                      value={i.description}
                      onChange={(e) => patch(i.key, { description: e.target.value })}
                      placeholder="Item description"
                      className="input h-9 border-transparent px-2 font-medium shadow-none hover:border-slate-200 focus:border-brand-500 md:-ml-2"
                    />
                    <button type="button" onClick={() => setItems(items.filter((x) => x.key !== i.key))} className="icon-btn h-8 w-8 hover:bg-red-50 hover:text-red-600 md:order-last" aria-label="Remove">
                      <Trash2 size={16} />
                    </button>
                    <div className="col-span-2 flex items-center justify-between gap-3 md:contents">
                      <div className="flex h-9 items-center rounded-lg border border-slate-300 md:mx-auto">
                        <button type="button" onClick={() => patch(i.key, { qty: Math.max(1, i.qty - 1) })} className="flex h-full w-8 items-center justify-center text-slate-500 hover:text-slate-900" aria-label="Decrease">
                          <Minus size={14} />
                        </button>
                        <input
                          value={i.qty}
                          inputMode="numeric"
                          onChange={(e) => patch(i.key, { qty: Math.max(1, Math.floor(Number(e.target.value.replace(/\D/g, '')) || 1)) })}
                          className="h-full w-10 border-x border-slate-200 text-center text-sm tabular outline-none"
                          aria-label="Quantity"
                        />
                        <button type="button" onClick={() => patch(i.key, { qty: i.qty + 1 })} className="flex h-full w-8 items-center justify-center text-slate-500 hover:text-slate-900" aria-label="Increase">
                          <Plus size={14} />
                        </button>
                      </div>
                      <input
                        value={i.unit_price}
                        inputMode="decimal"
                        placeholder="0"
                        onChange={(e) => patch(i.key, { unit_price: e.target.value.replace(/[^\d.]/g, '') })}
                        className="input h-9 w-28 text-right tabular md:w-full"
                        aria-label="Rate"
                      />
                      <span className="w-24 text-right text-sm font-semibold tabular text-slate-900 md:w-auto">
                        {money(i.qty * (Number(i.unit_price) || 0))}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      {/* summary */}
      <aside className="card lg:sticky lg:top-20">
        <div className="card-head">
          <div className="card-title">Summary</div>
          <span className="text-xs text-slate-500">{items.length} item{items.length === 1 ? '' : 's'}</span>
        </div>
        <div className="space-y-5 p-5">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="tabular text-slate-800">{money(subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500">Discount</dt>
              <dd className="relative w-28">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>
                <input
                  name="discount"
                  value={discount}
                  inputMode="decimal"
                  placeholder="0"
                  onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ''))}
                  className="input h-9 pl-6 text-right tabular"
                />
              </dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-slate-100 pt-3">
              <dt className="font-semibold text-slate-900">Total</dt>
              <dd className="text-2xl font-bold tabular tracking-tight text-slate-900">{money(total)}</dd>
            </div>
          </dl>

          <div>
            <div className="label">Payment</div>
            <div className="grid grid-cols-4 gap-1.5">
              {PAYMENTS.map(({ k, l, i: Icon }) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPayment(k)}
                  className={`flex flex-col items-center gap-1 rounded-lg border py-2.5 text-xs font-medium transition ${
                    payment === k
                      ? k === 'due'
                        ? 'border-amber-400 bg-amber-50 text-amber-800 ring-1 ring-amber-400'
                        : 'border-brand-500 bg-brand-50 text-brand-800 ring-1 ring-brand-500'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon size={17} />
                  {l}
                </button>
              ))}
            </div>
            {payment === 'due' && <p className="hint text-amber-700">The bill will be saved as unpaid.</p>}
          </div>

          <div>
            <label className="label" htmlFor="notes">
              Notes <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input id="notes" name="notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="Shown on the bill" />
          </div>

          {state?.error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle size={17} className="mt-px shrink-0" /> {state.error}
            </div>
          )}

          <button className="btn-primary h-11 w-full text-[15px]" disabled={pending || items.length === 0 || missingPrice}>
            {pending ? (
              <>
                <Loader2 size={17} className="animate-spin" /> Saving…
              </>
            ) : (
              <>Save bill · {money(total)}</>
            )}
          </button>
        </div>
      </aside>
    </form>
  );
}
