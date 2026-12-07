'use client';

import { useActionState, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Save, Loader2, AlertCircle, Banknote, Smartphone, CreditCard, CheckCircle2, Circle, DoorClosed, RotateCcw } from 'lucide-react';
import { saveDailyEntries } from '@/app/actions';
import { CLOSED_NOTE as CLOSED } from '@/lib/format';

type Entry = { id: string; cash: number; upi: number; card: number; notes: string | null; clinic_share_pct: number };
const LABEL: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };
const COLOR: Record<string, string> = { clinic: '#257de0', pharmacy: '#f47230', scan: '#00b894' };
const FIELDS = [
  { k: 'cash', l: 'Cash', i: Banknote },
  { k: 'upi', l: 'UPI', i: Smartphone },
  { k: 'card', l: 'Card', i: CreditCard },
] as const;

const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n || 0);
const shift = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export default function EntryForm({
  date,
  today,
  minDate,
  depts,
  existing,
  pcts,
}: {
  date: string;
  today: string;
  minDate: string | null;
  depts: string[];
  existing: Record<string, Entry | undefined>;
  pcts: Record<string, number>;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveDailyEntries, null);
  const init = useMemo(
    () =>
      Object.fromEntries(
        depts.map((d) => {
          const e = existing[d];
          const closed = !!e && e.notes === CLOSED && !Number(e.cash) && !Number(e.upi) && !Number(e.card);
          return [d, { cash: e ? String(Number(e.cash) || '') : '', upi: e ? String(Number(e.upi) || '') : '', card: e ? String(Number(e.card) || '') : '', notes: closed ? '' : e?.notes ?? '', touched: false, closed }];
        })
      ),
    [depts, existing]
  );
  const [vals, setVals] = useState<Record<string, { cash: string; upi: string; card: string; notes: string; touched: boolean; closed: boolean }>>(init);
  const total = (d: string) => vals[d].closed ? 0 : (Number(vals[d].cash) || 0) + (Number(vals[d].upi) || 0) + (Number(vals[d].card) || 0);
  const grand = depts.reduce((s, d) => s + total(d), 0);
  const dirty = depts.some((d) => vals[d].touched);
  const set = (d: string, k: string, v: string) => setVals((cur) => ({ ...cur, [d]: { ...cur[d], [k]: v, touched: true } }));
  const setClosed = (d: string, closed: boolean) => setVals((cur) => ({ ...cur, [d]: { ...cur[d], closed, touched: true } }));
  const go = (iso: string) => router.push(`/entry?date=${iso}`, { scroll: false });
  const locked = minDate !== null && date < minDate;

  const dateLabel = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="date" value={date} />

      {/* date bar */}
      <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go(shift(date, -1))} disabled={minDate !== null && shift(date, -1) < minDate} className="icon-btn border border-slate-200" aria-label="Previous day">
            <ChevronLeft size={18} />
          </button>
          <input
            type="date"
            value={date}
            max={today}
            min={minDate ?? undefined}
            onChange={(e) => e.target.value && go(e.target.value)}
            className="input h-9 w-[150px] text-[13px]"
            aria-label="Date"
          />
          <button type="button" onClick={() => go(shift(date, 1))} disabled={date >= today} className="icon-btn border border-slate-200" aria-label="Next day">
            <ChevronRight size={18} />
          </button>
          {date !== today && (
            <button type="button" onClick={() => go(today)} className="btn-subtle btn-sm">
              Today
            </button>
          )}
        </div>
        <div className="text-sm font-medium text-slate-700">{date === today ? `Today · ${dateLabel}` : dateLabel}</div>
      </div>

      {locked && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          <AlertCircle size={16} className="mt-px shrink-0" /> Entries older than 3 days can only be changed by the doctor.
        </div>
      )}

      <div className={`grid gap-4 ${depts.length > 1 ? 'lg:grid-cols-3' : 'max-w-xl'}`}>
        {depts.map((d) => {
          const e = existing[d];
          const pct = d === 'clinic' ? 100 : e ? Number(e.clinic_share_pct) : pcts[d] ?? 0;
          return (
            <section key={d} className="card overflow-hidden">
              <input type="hidden" name="dept" value={d} />
              <input type="hidden" name={`${d}_touched`} value={vals[d].touched ? '1' : '0'} />
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLOR[d] }} />
                  <span className="text-[15px] font-semibold text-slate-900">{LABEL[d]}</span>
                </div>
                {vals[d].closed && !vals[d].touched ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <DoorClosed size={14} /> Closed
                  </span>
                ) : e ? (
                  <span className={`inline-flex items-center gap-1 text-xs font-medium ${vals[d].touched ? 'text-amber-600' : 'text-emerald-600'}`}>
                    <CheckCircle2 size={14} /> {vals[d].touched ? 'Edited, not saved' : 'Saved'}
                  </span>
                ) : (
                  <span className={`inline-flex items-center gap-1 text-xs font-medium ${vals[d].touched ? 'text-amber-600' : 'text-slate-400'}`}>
                    <Circle size={13} /> {vals[d].touched ? 'Not saved yet' : 'Not entered'}
                  </span>
                )}
              </div>
              {vals[d].closed ? (
                <div className="flex min-h-[236px] flex-col items-center justify-center gap-3 p-4 text-center">
                  <input type="hidden" name={`${d}_cash`} value="0" />
                  <input type="hidden" name={`${d}_upi`} value="0" />
                  <input type="hidden" name={`${d}_card`} value="0" />
                  <input type="hidden" name={`${d}_notes`} value={CLOSED} />
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                    <DoorClosed size={20} />
                  </span>
                  <div>
                    <div className="text-sm font-medium text-slate-800">Closed for the day</div>
                    <div className="text-xs text-slate-500">Counts as entered, with no income.</div>
                  </div>
                  {!locked && (
                    <button type="button" onClick={() => setClosed(d, false)} className="btn-ghost btn-sm">
                      <RotateCcw size={13} /> Was open, enter income
                    </button>
                  )}
                </div>
              ) : (
              <div className="space-y-3 p-4">
                {FIELDS.map(({ k, l, i: Icon }) => (
                  <label key={k} className="flex items-center gap-3">
                    <span className="flex w-16 shrink-0 items-center gap-1.5 text-[13px] font-medium text-slate-600">
                      <Icon size={15} className="text-slate-400" /> {l}
                    </span>
                    <span className="relative flex-1">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">₹</span>
                      <input
                        name={`${d}_${k}`}
                        value={(vals[d] as any)[k]}
                        onChange={(ev) => set(d, k, ev.target.value.replace(/[^\d.]/g, ''))}
                        inputMode="decimal"
                        placeholder="0"
                        disabled={locked}
                        className="input pl-7 text-right tabular"
                      />
                    </span>
                  </label>
                ))}
                <input
                  name={`${d}_notes`}
                  value={vals[d].notes}
                  onChange={(ev) => set(d, 'notes', ev.target.value)}
                  placeholder="Note (optional)"
                  disabled={locked}
                  className="input h-9 text-[13px]"
                />
                {!locked && !total(d) && (
                  <button type="button" onClick={() => setClosed(d, true)} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
                    <DoorClosed size={14} /> {date === today ? 'Closed today?' : 'Closed that day?'} Mark it
                  </button>
                )}
              </div>
              )}

              <div className="flex items-baseline justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                <span className="text-[13px] text-slate-500">{d === 'clinic' ? 'Total' : `Total · clinic share ${pct}%`}</span>
                <span className="text-right">
                  <span className="block text-lg font-semibold tabular text-slate-900">{money(total(d))}</span>
                  <span className="block text-xs tabular text-brand-700">{d === 'clinic' ? 'All to the clinic' : `Clinic gets ${money((total(d) * pct) / 100)}`}</span>
                </span>
              </div>
            </section>
          );
        })}
      </div>

      {state?.error && (
        <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle size={16} className="mt-px shrink-0" /> {state.error}
        </div>
      )}

      {/* save bar */}
      <div className="card sticky bottom-3 z-10 flex items-center justify-between gap-3 px-4 py-3 shadow-lg shadow-slate-900/5">
        <div>
          <div className="text-xs text-slate-500">{depts.length > 1 ? 'Day total, all sections' : 'Day total'}</div>
          <div className="text-xl font-bold tabular tracking-tight text-slate-900">{money(grand)}</div>
        </div>
        <button className="btn-primary h-11 px-6" disabled={pending || !dirty || locked}>
          {pending ? (
            <>
              <Loader2 size={17} className="animate-spin" /> Saving…
            </>
          ) : (
            <>
              <Save size={17} /> Save
            </>
          )}
        </button>
      </div>
    </form>
  );
}
