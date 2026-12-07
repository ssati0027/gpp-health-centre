'use client';

import { useActionState, useCallback, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Save,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  CalendarDays,
  DoorClosed,
  RotateCcw,
  StickyNote,
  Trash2,
  Lock,
  Check,
  History,
  Undo2,
} from 'lucide-react';
import { addDailyEntries, saveDailyEntries, deleteDailyEntry, undoDailyEntryLog } from '@/app/actions';
import { CLOSED_NOTE, fmtTime } from '@/lib/format';

type Entry = { id: string; cash: number; upi: number; card: number; notes: string | null; clinic_share_pct: number };
export type StripDay = { date: string; total: number; state: 'done' | 'partial' | 'none' | 'closed' };
export type ScanType = { id: string; name: string; pct: number | null; active: boolean };
export type EntryLog = {
  id: string;
  department: string;
  cash: number;
  upi: number;
  card: number;
  total: number;
  scan_items: { type_id: string; name: string; scans: number; amount: number }[] | null;
  notes: string | null;
  created_by_name: string | null;
  created_at: string;
};
type Row = { cash: string; upi: string; card: string; notes: string; showNote: boolean; touched: boolean; closed: boolean };

const LABEL: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };
const COLOR: Record<string, string> = { clinic: '#257de0', pharmacy: '#f47230', scan: '#00b894' };
const FIELDS = [
  { k: 'cash', l: 'Cash' },
  { k: 'upi', l: 'UPI' },
  { k: 'card', l: 'Card' },
] as const;

const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Math.round(n || 0));
const grouped = (raw: string) => {
  if (!raw) return '';
  const [i, d] = raw.split('.');
  const g = Number(i || 0).toLocaleString('en-IN');
  return d !== undefined ? `${g}.${d}` : g;
};
const shortAmt = (n: number) => (n >= 100000 ? `₹${Number((n / 100000).toFixed(1))}L` : n >= 1000 ? `₹${Number((n / 1000).toFixed(1))}k` : n > 0 ? `₹${Math.round(n)}` : '');
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Amount box: shows 12,340 with Indian commas. Focus selects it, so typing replaces. Enter jumps to the next box. */
function Amount({
  name,
  value,
  onChange,
  label,
  idx,
  disabled,
  prefix = '₹',
  integer,
  showLabel = 'mobile',
}: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  label: string;
  idx: number;
  disabled?: boolean;
  prefix?: string;
  integer?: boolean;
  showLabel?: 'mobile' | 'always' | 'never';
}) {
  return (
    <label className="block min-w-0">
      {showLabel !== 'never' && (
        <span className={`mb-1 block text-[11px] font-medium uppercase tracking-wide text-slate-400 ${showLabel === 'mobile' ? 'md:hidden' : ''}`}>{label}</span>
      )}
      <span className="relative block">
        {prefix && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">{prefix}</span>}
        <input type="hidden" name={name} value={value} />
        <input
          data-amt={idx}
          aria-label={label}
          value={grouped(value)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const v = integer ? e.target.value.replace(/\D/g, '') : e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');
            onChange(v.replace(/^0+(?=\d)/, ''));
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const next = document.querySelector<HTMLInputElement>(`[data-amt="${idx + 1}"]`);
            if (next) next.focus();
            else (e.currentTarget.form?.querySelector('button[data-save]') as HTMLButtonElement | null)?.click();
          }}
          inputMode="decimal"
          enterKeyHint="next"
          autoComplete="off"
          placeholder="0"
          disabled={disabled}
          className={`input h-11 text-right text-[15px] font-medium tabular md:h-10 ${prefix ? 'pl-6' : ''}`}
        />
      </span>
    </label>
  );
}

/** Scan centre with scan types: scans + amount per type, then how it was paid. */
function ScanBlock({
  mode,
  status,
  total,
  share,
  existingTotal,
  existingCount,
  existingScanItems,
  types,
  vals,
  pctFor,
  setVal,
  count,
  typesTotal,
  gap,
  row,
  setPay,
  base,
}: {
  mode: 'add' | 'edit';
  status: React.ReactNode;
  total: number;
  share: number;
  existingTotal: number;
  existingCount: number;
  existingScanItems: Record<string, { scans: number; amount: number; clinic_share_pct: number }>;
  types: ScanType[];
  vals: Record<string, { n: string; amt: string }>;
  pctFor: (t: ScanType) => number;
  setVal: (id: string, k: 'n' | 'amt', v: string) => void;
  count: number;
  typesTotal: number;
  gap: number;
  row: Row;
  setPay: (k: 'cash' | 'upi' | 'card', v: string) => void;
  base: number;
}) {
  const payIdx = base + types.length * 2;
  const shown = typesTotal > 0 ? typesTotal : total;
  const isAdd = mode === 'add';
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: COLOR.scan }} />
            <span className="truncate text-[15px] font-semibold text-slate-900">Scan Centre</span>
          </div>
          <div className="mt-0.5 pl-[18px]">{status}</div>
        </div>
        <div className="text-right">
          {isAdd ? (
            <>
              <div className={`text-lg font-semibold tabular md:text-base ${shown > 0 ? 'text-brand-700' : 'text-slate-900'}`}>
                {shown > 0 ? `+ ${inr(shown)}` : inr(0)}
              </div>
              <div className="text-[11px] tabular text-slate-500">
                {shown > 0
                  ? `${count > 0 ? `${count} scan${count === 1 ? '' : 's'} · ` : ''}New total ${inr(existingTotal + shown)}`
                  : existingTotal > 0
                    ? `${existingCount > 0 ? `${existingCount} scans · ` : ''}Current ${inr(existingTotal)}`
                    : `Clinic ${inr(share)}`}
              </div>
            </>
          ) : (
            <>
              <div className="text-lg font-semibold tabular text-slate-900 md:text-base">{inr(shown)}</div>
              <div className="text-[11px] tabular text-slate-500">
                {count > 0 ? `${count} scan${count === 1 ? '' : 's'} · ` : ''}Clinic {inr(share)}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 1. scans by type */}
      <div className="mt-3 md:pl-[18px]">
        <div className="mb-1 text-xs font-medium text-slate-500">{isAdd ? 'Scans to add' : 'Scans done'}</div>
        <div className="grid gap-x-6 rounded-lg border border-slate-200 bg-white px-3 py-1 sm:grid-cols-2">
          {[0, 1].map((h) => (
            <div key={h} className={`grid grid-cols-[1fr_72px_120px] gap-2 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400 ${h ? 'max-sm:hidden' : ''}`}>
              <span>Scan type</span>
              <span className="text-right">{isAdd ? '+ Scans' : 'Scans'}</span>
              <span className="text-right">{isAdd ? '+ Amount' : 'Amount'}</span>
            </div>
          ))}
          {types.map((t, i) => {
            const v = vals[t.id] ?? { n: '', amt: '' };
            const filled = Number(v.n) > 0 || Number(v.amt) > 0;
            const prev = existingScanItems[t.id];
            return (
              <div key={t.id} className="grid grid-cols-[1fr_72px_120px] items-center gap-2 border-t border-slate-100 py-2">
                <div className="min-w-0">
                  <div className={`truncate text-sm font-medium ${filled ? 'text-slate-900' : t.active ? 'text-slate-700' : 'text-slate-500'}`}>{t.name}</div>
                  <div className="text-[11px] text-slate-400">
                    clinic {Number(pctFor(t))}%
                    {isAdd && prev && (prev.scans > 0 || prev.amount > 0) && (
                      <span className="ml-1.5 text-slate-500">· so far {prev.scans} ({inr(prev.amount)})</span>
                    )}
                  </div>
                </div>
                <Amount name={`scan_t_${t.id}_n`} label={`${t.name} scans`} idx={base + i * 2} value={v.n} onChange={(x) => setVal(t.id, 'n', x)} prefix="" integer showLabel="never" />
                <Amount name={`scan_t_${t.id}_amt`} label={`${t.name} amount`} idx={base + i * 2 + 1} value={v.amt} onChange={(x) => setVal(t.id, 'amt', x)} showLabel="never" />
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. how it was paid */}
      <div className="mt-3 md:pl-[18px]">
        <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-medium text-slate-500">
          <span>{isAdd ? 'How this was paid' : 'How it was paid'}</span>
          <span className="tabular text-slate-400">Cash + UPI + Card = {inr(total)}</span>
        </div>
        <div className="grid grid-cols-3 gap-2 xl:max-w-[calc(75%-6px)]">
          {FIELDS.map(({ k, l }, i) => (
            <Amount key={k} name={`scan_${k}`} label={l} idx={payIdx + i} value={row[k]} onChange={(v) => setPay(k, v)} showLabel="always" />
          ))}
        </div>
        {Math.abs(gap) > 0.004 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
            <AlertCircle size={15} className="shrink-0" />
            {gap > 0 ? (
              <>
                <span>
                  Scans add up to <b className="tabular">{inr(typesTotal)}</b>. {total > 0 ? <>Still <b className="tabular">{inr(gap)}</b> to split.</> : 'How was it paid?'}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {FIELDS.map(({ k, l }) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setPay(k, String(Math.round(((Number(row[k]) || 0) + gap) * 100) / 100))}
                      className="rounded-md border border-amber-300 bg-white px-2 py-0.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                    >
                      {total > 0 ? `Add to ${l}` : `All ${l}`}
                    </button>
                  ))}
                </span>
              </>
            ) : (
              <span>
                Cash + UPI + Card is <b className="tabular">{inr(-gap)}</b> more than the scans (<b className="tabular">{inr(typesTotal)}</b>). Make them match to save.
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function EntryForm({
  date,
  today,
  depts,
  existing,
  pcts,
  strip,
  isAdmin,
  scanTypes = [],
  scanItems = {},
  logs = [],
  initialMode = 'add',
  incrementalReady = true,
}: {
  date: string;
  today: string;
  depts: string[];
  existing: Record<string, Entry | undefined>;
  pcts: Record<string, number>;
  strip: StripDay[];
  isAdmin: boolean;
  scanTypes?: ScanType[];
  scanItems?: Record<string, { scans: number; amount: number; clinic_share_pct: number }>;
  logs?: EntryLog[];
  initialMode?: 'add' | 'edit';
  incrementalReady?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'add' | 'edit'>(initialMode);
  const [saveState, saveAction, saving] = useActionState(saveDailyEntries, null);
  const [addState, addAction, adding] = useActionState(addDailyEntries, null);
  const [deleting, startDelete] = useTransition();
  const [undoing, startUndo] = useTransition();
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [confirmUndo, setConfirmUndo] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const buildRows = useCallback(
    (m: 'add' | 'edit'): Record<string, Row> =>
      Object.fromEntries(
        depts.map((d) => {
          if (m === 'add') {
            return [d, { cash: '', upi: '', card: '', notes: '', showNote: false, touched: false, closed: false } as Row];
          }
          const e = existing[d];
          const closed = !!e && e.notes === CLOSED_NOTE && !Number(e.cash) && !Number(e.upi) && !Number(e.card);
          const notes = closed ? '' : e?.notes ?? '';
          const v = (x: number | undefined) => (e && Number(x) ? String(Number(x)) : '');
          return [d, { cash: v(e?.cash), upi: v(e?.upi), card: v(e?.card), notes, showNote: !!notes, touched: false, closed } as Row];
        })
      ),
    [depts, existing]
  );

  const buildScan = useCallback(
    (m: 'add' | 'edit'): Record<string, { n: string; amt: string }> =>
      Object.fromEntries(
        scanTypes.map((t) => [
          t.id,
          m === 'add'
            ? { n: '', amt: '' }
            : { n: scanItems[t.id]?.scans ? String(scanItems[t.id].scans) : '', amt: scanItems[t.id]?.amount ? String(Number(scanItems[t.id].amount)) : '' },
        ])
      ),
    [scanTypes, scanItems]
  );

  const [rows, setRows] = useState<Record<string, Row>>(() => buildRows(initialMode));
  const hasTypes = depts.includes('scan') && scanTypes.length > 0;
  const [scan, setScan] = useState<Record<string, { n: string; amt: string }>>(() => buildScan(initialMode));

  const setScanVal = (id: string, k: 'n' | 'amt', v: string) => {
    setScan((cur) => ({ ...cur, [id]: { ...cur[id], [k]: v } }));
    setRows((cur) => ({ ...cur, scan: { ...cur.scan, touched: true } }));
  };
  const typePct = (t: ScanType) => (mode === 'edit' && scanItems[t.id] && !rows.scan?.touched ? Number(scanItems[t.id].clinic_share_pct) : t.pct ?? pcts.scan ?? 0);
  const scanCount = scanTypes.reduce((a, t) => a + (Number(scan[t.id]?.n) || 0), 0);
  const scanTypesTotal = scanTypes.reduce((a, t) => a + (Number(scan[t.id]?.amt) || 0), 0);
  const scanTypesShare = scanTypes.reduce((a, t) => a + ((Number(scan[t.id]?.amt) || 0) * typePct(t)) / 100, 0);
  const patch = (d: string, p: Partial<Row>, touch = true) => setRows((cur) => ({ ...cur, [d]: { ...cur[d], ...p, ...(touch ? { touched: true } : {}) } }));

  const existingTotal = (d: string) => {
    const e = existing[d];
    return e ? (Number(e.cash) || 0) + (Number(e.upi) || 0) + (Number(e.card) || 0) : 0;
  };
  const isDayClosed = (d: string) => {
    const e = existing[d];
    return !!e && e.notes === CLOSED_NOTE && existingTotal(d) === 0;
  };
  const total = (d: string) => (rows[d].closed ? 0 : (Number(rows[d].cash) || 0) + (Number(rows[d].upi) || 0) + (Number(rows[d].card) || 0));
  const pctOf = (d: string) => (d === 'clinic' ? 100 : existing[d] ? Number(existing[d]!.clinic_share_pct) : pcts[d] ?? 0);
  const grand = depts.reduce((s, d) => s + total(d), 0);
  const existingGrand = depts.reduce((s, d) => s + existingTotal(d), 0);
  const existingClinicGets = depts.reduce((s, d) => s + (existingTotal(d) * pctOf(d)) / 100, 0);
  const shareOf = (d: string) => (d === 'scan' && hasTypes && !rows.scan.closed && scanTypesTotal > 0 ? scanTypesShare : (total(d) * pctOf(d)) / 100);
  const clinicGets = depts.reduce((s, d) => s + shareOf(d), 0);
  const scanGap = hasTypes && !rows.scan.closed && scanTypesTotal > 0 ? scanTypesTotal - total('scan') : 0;
  const mismatch = Math.abs(scanGap) > 0.004;
  const changed = depts.filter((d) => rows[d].touched);
  const dirty = changed.length > 0;
  const allSaved = mode === 'edit' && !dirty && depts.every((d) => existing[d]);
  const existingScanCount = Object.values(scanItems).reduce((a, x) => a + x.scans, 0);

  const switchMode = (next: 'add' | 'edit') => {
    if (next === mode) return;
    if (dirty && !window.confirm('You have changes that are not saved. Switch mode and discard them?')) return;
    setMode(next);
    setRows(buildRows(next));
    setScan(buildScan(next));
    setConfirmDel(null);
  };

  const go = (d: string) => {
    if (d === date) return;
    if (dirty && !window.confirm('You have changes that are not saved. Leave this day without saving?')) return;
    router.push(`/entry?date=${d}${mode === 'edit' ? '&mode=edit' : ''}`, { scroll: false });
  };

  const longDate = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const shortDate = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const yesterday = iso(new Date(new Date(today + 'T00:00:00Z').getTime() - 86400000));
  const inStrip = strip.some((s) => s.date === date);

  const isAdd = mode === 'add';
  const formAction = isAdd ? addAction : saveAction;
  const pending = isAdd ? adding : saving;
  const state = isAdd ? addState : saveState;
  const addTargets = depts.filter((d) => total(d) > 0);
  let idx = 0;

  return (
    <div className="space-y-4">
      <form action={formAction} className="space-y-4">
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="mode" value={mode} />

        {/* ---------- 1. pick the day ---------- */}
        <section className="card p-3 sm:p-4">
          <div className="mb-2.5 flex items-center justify-between gap-3 px-1">
            <div className="text-sm font-semibold text-slate-900">
              {date === today ? 'Today' : date === yesterday ? 'Yesterday' : 'Day'} · <span className="font-normal text-slate-600">{longDate}</span>
            </div>
          </div>
          <div className="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {strip.map((s) => {
              const dt = new Date(s.date + 'T00:00:00');
              const on = s.date === date;
              const top = s.date === today ? 'Today' : s.date === yesterday ? 'Yest.' : dt.toLocaleDateString('en-IN', { weekday: 'short' });
              const dot =
                s.state === 'done' ? 'bg-emerald-500' : s.state === 'closed' ? 'bg-slate-300' : s.state === 'partial' ? 'bg-amber-400' : s.date === today ? 'bg-slate-200' : 'bg-rose-400';
              return (
                <button
                  key={s.date}
                  type="button"
                  onClick={() => go(s.date)}
                  aria-pressed={on}
                  title={dt.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                  className={`flex w-[62px] shrink-0 snap-start flex-col items-center rounded-xl border px-1 py-2 transition ${
                    on ? 'border-slate-900 bg-slate-900 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className={`text-[11px] font-medium ${on ? 'text-white/70' : 'text-slate-500'}`}>{top}</span>
                  <span className="text-lg font-semibold leading-6 tabular">{dt.getDate()}</span>
                  <span className={`mt-0.5 flex h-4 items-center gap-1 text-[10.5px] tabular ${on ? 'text-white/80' : 'text-slate-500'}`}>
                    {s.state === 'closed' ? 'Closed' : shortAmt(s.total) || <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />}
                  </span>
                  <span className={`mt-1 h-1 w-5 rounded-full ${s.state === 'done' ? 'bg-emerald-500' : s.state === 'partial' ? 'bg-amber-400' : s.state === 'none' && s.date !== today ? 'bg-rose-400' : 'bg-transparent'}`} />
                </button>
              );
            })}
            {isAdmin && (
              <button
                type="button"
                onClick={() => (picker.current?.showPicker ? picker.current.showPicker() : picker.current?.click())}
                className={`relative flex w-[62px] shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-1 py-2 text-[11px] font-medium transition ${
                  !inStrip ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 text-slate-500 hover:border-slate-400 hover:text-slate-700'
                }`}
              >
                <CalendarDays size={18} />
                {!inStrip ? new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Older'}
                <input
                  ref={picker}
                  type="date"
                  max={today}
                  value={date}
                  onChange={(e) => e.target.value && go(e.target.value)}
                  className="pointer-events-none absolute inset-0 opacity-0"
                  tabIndex={-1}
                  aria-label="Pick an older date"
                />
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5"><span className="h-1 w-4 rounded-full bg-emerald-500" /> Entered</span>
            {depts.length > 1 && <span className="flex items-center gap-1.5"><span className="h-1 w-4 rounded-full bg-amber-400" /> Some sections missing</span>}
            <span className="flex items-center gap-1.5"><span className="h-1 w-4 rounded-full bg-rose-400" /> Not entered</span>
            {!isAdmin && <span className="flex items-center gap-1.5"><Lock size={11} /> Older days: ask the doctor</span>}
          </div>
        </section>

        {/* ---------- 2. amounts ---------- */}
        <section className="card overflow-hidden">
          {incrementalReady && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 md:px-5">
              <div className="seg" role="tablist" aria-label="Entry mode">
                <button type="button" role="tab" aria-selected={isAdd} onClick={() => switchMode('add')} className={isAdd ? 'on' : ''}>
                  + Add to day
                </button>
                <button type="button" role="tab" aria-selected={!isAdd} onClick={() => switchMode('edit')} className={!isAdd ? 'on' : ''}>
                  Edit day totals
                </button>
              </div>
              <span className="text-xs text-slate-500">
                {isAdd
                  ? `Type what you just collected — it adds onto ${date === today ? 'today’s' : `${shortDate}'s`} running total.`
                  : 'View or adjust the full day’s total, or mark a section closed.'}
              </span>
            </div>
          )}

          <div className="hidden grid-cols-[minmax(150px,1.1fr)_repeat(3,minmax(0,1fr))_minmax(130px,0.9fr)] items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs font-medium text-slate-500 md:grid">
            <span>Section</span>
            <span className="text-right">{isAdd ? '+ Cash' : 'Cash'}</span>
            <span className="text-right">{isAdd ? '+ UPI' : 'UPI'}</span>
            <span className="text-right">{isAdd ? '+ Card' : 'Card'}</span>
            <span className="text-right">{isAdd ? 'Adding' : 'Total'}</span>
          </div>

          <div className="divide-y divide-slate-100">
            {depts.map((d) => {
              const e = existing[d];
              const r = rows[d];
              const pct = pctOf(d);
              const curTotal = existingTotal(d);
              const closedDay = isDayClosed(d);

              const status = isAdd ? (
                closedDay ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                    <DoorClosed size={12} /> Marked closed · adding will reopen
                  </span>
                ) : curTotal > 0 ? (
                  <span className="text-[11px] text-slate-500 tabular">
                    So far: <b className="font-semibold text-slate-700">{inr(curTotal)}</b>
                    {d !== 'scan' && e && (
                      <span className="text-slate-400">
                        {' '}
                        ({[
                          Number(e.cash) > 0 ? `Cash ${inr(Number(e.cash))}` : '',
                          Number(e.upi) > 0 ? `UPI ${inr(Number(e.upi))}` : '',
                          Number(e.card) > 0 ? `Card ${inr(Number(e.card))}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')})
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-slate-400">No entries yet</span>
                )
              ) : r.touched ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">● Not saved</span>
              ) : r.closed ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  <DoorClosed size={12} /> Closed
                </span>
              ) : e ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                  <CheckCircle2 size={12} /> Saved
                </span>
              ) : (
                <span className="text-[11px] font-medium text-slate-400">Not entered yet</span>
              );

              const base = idx;
              const typed = d === 'scan' && hasTypes && !r.closed;
              if (!r.closed) idx += 3 + (typed ? scanTypes.length * 2 : 0);
              const rowTotal = total(d);

              return (
                <div key={d} className={`px-4 py-4 md:px-5 ${r.touched ? 'bg-amber-50/30' : ''}`}>
                  <input type="hidden" name="dept" value={d} />
                  <input type="hidden" name={`${d}_touched`} value={r.touched ? '1' : '0'} />
                  {!isAdd && r.closed && (
                    <>
                      <input type="hidden" name={`${d}_cash`} value="0" />
                      <input type="hidden" name={`${d}_upi`} value="0" />
                      <input type="hidden" name={`${d}_card`} value="0" />
                      <input type="hidden" name={`${d}_notes`} value={CLOSED_NOTE} />
                    </>
                  )}
                  {d === 'scan' && hasTypes && scanTypes.map((t) => <input key={t.id} type="hidden" name="scan_type_id" value={t.id} />)}

                  {typed ? (
                    <ScanBlock
                      mode={mode}
                      status={status}
                      total={rowTotal}
                      share={shareOf('scan')}
                      existingTotal={curTotal}
                      existingCount={existingScanCount}
                      existingScanItems={scanItems}
                      types={scanTypes}
                      vals={scan}
                      pctFor={typePct}
                      setVal={setScanVal}
                      count={scanCount}
                      typesTotal={scanTypesTotal}
                      gap={scanGap}
                      row={r}
                      setPay={(k, v) => patch('scan', { [k]: v } as Partial<Row>)}
                      base={base}
                    />
                  ) : (
                    <div className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-3 md:grid-cols-[minmax(150px,1.1fr)_repeat(3,minmax(0,1fr))_minmax(130px,0.9fr)] md:items-center">
                      {/* name */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: COLOR[d] }} />
                          <span className="truncate text-[15px] font-semibold text-slate-900">{LABEL[d]}</span>
                        </div>
                        <div className="mt-0.5 pl-[18px]">{status}</div>
                      </div>

                      {/* total (mobile: top-right) */}
                      <div className="text-right md:order-last">
                        {isAdd ? (
                          <>
                            <div className={`text-lg font-semibold tabular md:text-base ${rowTotal > 0 ? 'text-brand-700' : 'text-slate-900'}`}>
                              {rowTotal > 0 ? `+ ${inr(rowTotal)}` : inr(0)}
                            </div>
                            <div className="text-[11px] tabular text-slate-500">
                              {rowTotal > 0
                                ? `New total ${inr(curTotal + rowTotal)}`
                                : d === 'clinic'
                                  ? 'All to clinic'
                                  : `Clinic ${Number(pct.toFixed(2))}%`}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="text-lg font-semibold tabular text-slate-900 md:text-base">{inr(rowTotal)}</div>
                            <div className="text-[11px] tabular text-slate-500">
                              {d === 'clinic' ? 'All to clinic' : `Clinic ${Number(pct.toFixed(2))}% · ${inr(shareOf(d))}`}
                            </div>
                          </>
                        )}
                      </div>

                      {/* amounts */}
                      {!isAdd && r.closed ? (
                        <div className="col-span-2 flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5 md:col-span-3">
                          <span className="flex items-center gap-2 text-sm text-slate-600">
                            <DoorClosed size={16} className="text-slate-400" /> Closed this day, no income
                          </span>
                          <button type="button" onClick={() => patch(d, { closed: false })} className="btn-subtle btn-sm">
                            <RotateCcw size={13} /> It was open
                          </button>
                        </div>
                      ) : (
                        <div className="col-span-2 grid grid-cols-3 gap-2 md:contents">
                          {FIELDS.map(({ k, l }, i) => (
                            <Amount key={k} name={`${d}_${k}`} label={isAdd ? `+ ${l}` : l} idx={base + i} value={r[k]} onChange={(v) => patch(d, { [k]: v } as Partial<Row>)} />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* note + small actions */}
                  {(isAdd || !r.closed) && r.showNote && (
                    <input
                      name={`${d}_notes`}
                      value={r.notes}
                      onChange={(ev) => patch(d, { notes: ev.target.value })}
                      placeholder={isAdd ? 'Optional note, e.g. patient / camp / lab' : 'Note, e.g. camp day, doctor on leave'}
                      className="input mt-3 h-9 text-[13px] md:ml-[calc(18px)] md:w-auto md:min-w-[360px]"
                      autoFocus={!r.notes}
                    />
                  )}
                  {(isAdd || !r.closed) && !r.showNote && <input type="hidden" name={`${d}_notes`} value={r.notes} />}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 pl-[18px] text-xs">
                    {(isAdd || !r.closed) && !r.showNote && (
                      <button type="button" onClick={() => patch(d, { showNote: true }, false)} className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800">
                        <StickyNote size={13} /> Add note
                      </button>
                    )}
                    {!isAdd && !r.closed && rowTotal === 0 && !(d === 'scan' && scanTypesTotal > 0) && (
                      <button type="button" onClick={() => patch(d, { closed: true })} className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800">
                        <DoorClosed size={13} /> Closed {date === today ? 'today' : 'that day'}
                      </button>
                    )}
                    {!isAdd && isAdmin && e && !r.touched && (
                      confirmDel === d ? (
                        <span className="inline-flex items-center gap-2 text-red-700">
                          Remove this entry?
                          <button
                            type="button"
                            disabled={deleting}
                            onClick={() =>
                              startDelete(async () => {
                                const fd = new FormData();
                                fd.set('id', e.id);
                                fd.set('date', date);
                                await deleteDailyEntry(fd);
                              })
                            }
                            className="rounded bg-red-600 px-2 py-0.5 font-medium text-white hover:bg-red-700"
                          >
                            {deleting ? 'Removing…' : 'Yes, remove'}
                          </button>
                          <button type="button" onClick={() => setConfirmDel(null)} className="font-medium text-slate-500 hover:text-slate-800">
                            Keep
                          </button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => setConfirmDel(d)} className="inline-flex items-center gap-1 font-medium text-slate-400 hover:text-red-600">
                          <Trash2 size={13} /> Remove
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {state?.error && (
            <div className="mx-4 mb-4 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 md:mx-5">
              <AlertCircle size={16} className="mt-px shrink-0" /> {state.error}
            </div>
          )}

          {/* ---------- 3. save / add ---------- */}
          <div className="sticky bottom-0 z-10 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:px-5">
            {isAdd ? (
              <>
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">
                    {grand > 0 ? 'Adding now' : existingGrand > 0 ? `${date === today ? 'Today’s' : shortDate} total so far` : 'Adding now'}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className={`text-xl font-bold tabular tracking-tight ${grand > 0 ? 'text-brand-700' : 'text-slate-900'}`}>
                      {grand > 0 ? `+ ${inr(grand)}` : inr(existingGrand)}
                    </span>
                    {grand > 0 && existingGrand > 0 && (
                      <span className="text-xs tabular text-slate-600">new total {inr(existingGrand + grand)}</span>
                    )}
                    {isAdmin && depts.length > 1 && (grand > 0 || existingGrand > 0) && (
                      <span className="text-xs tabular text-brand-700">clinic earns {inr(existingClinicGets + clinicGets)}</span>
                    )}
                  </div>
                </div>
                <button
                  data-save
                  className="btn-primary h-11 shrink-0 px-5"
                  disabled={pending || grand <= 0 || mismatch}
                  title={mismatch ? 'Scan amounts and cash + UPI + card must match' : undefined}
                >
                  {pending ? (
                    <>
                      <Loader2 size={17} className="animate-spin" /> Adding…
                    </>
                  ) : (
                    <>
                      <Plus size={17} />
                      <span>
                        Add to {date === today ? 'today' : shortDate}
                        {depts.length > 1 && addTargets.length > 0 && addTargets.length < depts.length && (
                          <span className="max-sm:hidden">{' · ' + addTargets.map((d) => LABEL[d]).join(' & ')}</span>
                        )}
                      </span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">{depts.length > 1 ? 'Day total' : 'Total'}</div>
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-xl font-bold tabular tracking-tight text-slate-900">{inr(grand)}</span>
                    {isAdmin && depts.length > 1 && <span className="text-xs tabular text-brand-700">clinic earns {inr(clinicGets)}</span>}
                  </div>
                </div>
                {allSaved ? (
                  <span className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-emerald-50 px-4 text-sm font-medium text-emerald-700">
                    <Check size={16} /> All saved
                  </span>
                ) : (
                  <button
                    data-save
                    className="btn-primary h-11 shrink-0 px-5"
                    disabled={pending || !dirty || mismatch}
                    title={mismatch ? 'Scan amounts and cash + UPI + card must match' : undefined}
                  >
                    {pending ? (
                      <>
                        <Loader2 size={17} className="animate-spin" /> Saving…
                      </>
                    ) : (
                      <>
                        <Save size={17} />
                        <span>
                          Save
                          {dirty && depts.length > 1 && changed.length < depts.length && <span className="max-sm:hidden">{' ' + changed.map((d) => LABEL[d]).join(' & ')}</span>}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </>
            )}
          </div>
        </section>
      </form>

      {/* ---------- 4. incremental updates log for this day ---------- */}
      {incrementalReady && logs.length > 0 && (
        <section className="card overflow-hidden">
          <div className="card-head">
            <div className="flex items-center gap-2">
              <History size={16} className="text-slate-400" />
              <div>
                <div className="card-title">Updates on {date === today ? 'today' : shortDate}</div>
                <div className="card-sub">
                  {logs.length} {logs.length === 1 ? 'addition' : 'additions'} · newest first
                </div>
              </div>
            </div>
          </div>
          <ul className="divide-y divide-slate-100">
            {logs.map((l) => {
              const parts = [
                Number(l.cash) > 0 ? `Cash ${inr(Number(l.cash))}` : '',
                Number(l.upi) > 0 ? `UPI ${inr(Number(l.upi))}` : '',
                Number(l.card) > 0 ? `Card ${inr(Number(l.card))}` : '',
              ].filter(Boolean);
              const scanDesc = (l.scan_items ?? [])
                .map((x) => `${x.scans ? `${x.scans}× ` : ''}${x.name} (${inr(Number(x.amount))})`)
                .join(', ');
              return (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm md:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: COLOR[l.department] }} />
                      <span className="font-medium text-slate-900">{LABEL[l.department] ?? l.department}</span>
                      <span className="text-xs text-slate-400 tabular">{fmtTime(l.created_at)}</span>
                      {parts.length > 0 && <span className="text-xs text-slate-500">{parts.join(' · ')}</span>}
                    </div>
                    {(scanDesc || l.notes || l.created_by_name) && (
                      <div className="mt-0.5 pl-4 text-xs text-slate-500">
                        {scanDesc && <span className="text-slate-600">{scanDesc}</span>}
                        {scanDesc && (l.notes || l.created_by_name) && ' · '}
                        {l.notes && <span>{l.notes}</span>}
                        {l.notes && l.created_by_name && ' · '}
                        {l.created_by_name && <span className="text-slate-400">by {l.created_by_name}</span>}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold tabular text-brand-700">+ {inr(Number(l.total))}</span>
                    {confirmUndo === l.id ? (
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          disabled={undoing}
                          onClick={() =>
                            startUndo(async () => {
                              const fd = new FormData();
                              fd.set('id', l.id);
                              fd.set('date', date);
                              await undoDailyEntryLog(fd);
                            })
                          }
                          className="rounded bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700"
                        >
                          {undoing ? 'Removing…' : 'Undo'}
                        </button>
                        <button type="button" onClick={() => setConfirmUndo(null)} className="px-1 font-medium text-slate-500 hover:text-slate-800">
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmUndo(l.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-400 hover:bg-slate-100 hover:text-red-600"
                        title="Undo this addition"
                      >
                        <Undo2 size={13} /> Undo
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
