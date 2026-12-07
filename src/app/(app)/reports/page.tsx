import Link from 'next/link';
import { ChevronLeft, ChevronRight, Download, IndianRupee, Building2, Trophy, TrendingUp, AlertTriangle, X, CalendarDays, Wallet, ScanLine } from 'lucide-react';
import { getSession, DEPT_LABEL, deptForRole } from '@/lib/auth';
import { inr0, istToday, isClosed } from '@/lib/format';
import { PageHeader, Kpi } from '@/components/ui';
import PrintButton from '@/components/PrintButton';
import { YearChart, HBarList } from '@/components/DashboardCharts';
import MonthCalendar, { type CalDay } from '@/components/MonthCalendar';
import { DEPT_COLOR } from '@/lib/colors';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reports' };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Fetch every row of a query in pages of 1000 (Supabase's default limit). */
async function all(make: (from: number, to: number) => PromiseLike<{ data: any[] | null }>) {
  const out: any[] = [];
  for (let i = 0; i < 20; i++) {
    const { data } = await make(i * 1000, i * 1000 + 999);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}
const pctChange = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

function Change({ v }: { v: number | null }) {
  if (v == null || !Number.isFinite(v)) return <span className="text-slate-300">—</span>;
  return <span className={`font-medium ${v >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{v >= 0 ? '+' : ''}{v.toFixed(0)}%</span>;
}

export default async function Reports({ searchParams }: { searchParams: Promise<{ year?: string; month?: string; dept?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const own = deptForRole(profile.role);
  const allDepts = isAdmin ? ['clinic', 'pharmacy', 'scan'] : own ? [own] : [];
  const deptFilter = isAdmin && sp.dept && allDepts.includes(sp.dept) ? sp.dept : 'all';
  const depts = deptFilter === 'all' ? allDepts : [deptFilter];

  const today = istToday();
  const thisYear = Number(today.slice(0, 4));
  const thisMonth = Number(today.slice(5, 7));
  const year = Math.min(thisYear, Math.max(2000, Number(sp.year) || thisYear));
  const month = Number(sp.month) >= 1 && Number(sp.month) <= 12 ? Number(sp.month) : null;
  const isCurrent = year === thisYear;

  const monthFrom = month ? `${year}-${String(month).padStart(2, '0')}-01` : null;
  const monthTo = month ? new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) : null;

  // for the running month of the current year, compare with the same days last year (not the whole month)
  const partialFrom = `${year - 1}-${String(thisMonth).padStart(2, '0')}-01`;
  const partialTo = (() => {
    const last = new Date(Date.UTC(year - 1, thisMonth, 0)).getUTCDate();
    return `${year - 1}-${String(thisMonth).padStart(2, '0')}-${String(Math.min(Number(today.slice(8, 10)), last)).padStart(2, '0')}`;
  })();
  const showScan = (isAdmin && (deptFilter === 'all' || deptFilter === 'scan')) || own === 'scan';
  const periodFrom = month ? monthFrom! : `${year}-01-01`;
  const periodTo = month ? (monthTo! < today ? monthTo! : today) : isCurrent ? today : `${year}-12-31`;
  const lastYear = (d: string) => `${Number(d.slice(0, 4)) - 1}${d.slice(4)}`.replace(/-02-29$/, '-02-28');
  const [cur, prev, days, partial, yearDays, scanNow, scanPrev] = await Promise.all([
    supabase.rpc('income_monthly', { p_year: year }),
    supabase.rpc('income_monthly', { p_year: year - 1 }),
    month
      ? supabase.from('daily_entries').select('entry_date, department, cash, upi, card, total, clinic_share_amount, notes').gte('entry_date', monthFrom!).lte('entry_date', monthTo!).order('entry_date')
      : Promise.resolve({ data: [] as any[] }),
    isCurrent ? supabase.rpc('income_summary', { p_from: partialFrom, p_to: partialTo }) : Promise.resolve({ data: [] as any[] }),
    all((a, b) => supabase.from('daily_entries').select('entry_date, department, total').gte('entry_date', `${year}-01-01`).lte('entry_date', `${year}-12-31`).order('entry_date').range(a, b)),
    showScan ? supabase.rpc('scan_type_summary', { p_from: periodFrom, p_to: periodTo }) : Promise.resolve({ data: null, error: null }),
    showScan ? supabase.rpc('scan_type_summary', { p_from: lastYear(periodFrom), p_to: lastYear(periodTo) }) : Promise.resolve({ data: null, error: null }),
  ]);

  if (cur.error) {
    return (
      <div>
        <PageHeader title="Reports" />
        <div className="card card-pad flex items-start gap-3 border-amber-200 bg-amber-50 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            One database step is needed: run <code className="font-mono">supabase/005_daily_income.sql</code> in the Supabase SQL Editor, then refresh.
          </div>
        </div>
      </div>
    );
  }

  const byDept = <T extends { department?: string }>(rows: T[]) => (deptFilter === 'all' ? rows : rows.filter((r) => r.department === deptFilter));
  const C = byDept((cur.data ?? []) as any[]);
  const P = byDept((prev.data ?? []) as any[]);
  const val = (rows: any[], m: number, dep: string | null, k = 'total') =>
    rows.filter((r) => r.month === m && (!dep || r.department === dep)).reduce((s, r) => s + Number(r[k] ?? 0), 0);

  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const shownMonths = isCurrent ? months.filter((m) => m <= thisMonth) : months;
  const chart = months.map((m) => {
    const row: any = { m, last: val(P, m, null) };
    depts.forEach((d) => (row[d] = val(C, m, d)));
    return row;
  });

  const yearTotal = shownMonths.reduce((s, m) => s + val(C, m, null), 0);
  const partialPrev = byDept((partial.data ?? []) as any[]).reduce((s, r) => s + Number(r.total ?? 0), 0);
  // last year's figure to compare a month with: same days for the running month, whole month otherwise
  const cmp = (m: number) => (isCurrent && m === thisMonth ? partialPrev : val(P, m, null));
  const lastComparable = shownMonths.reduce((s, m) => s + cmp(m), 0);
  const dayNo = Number(today.slice(8, 10));
  const yearShare = shownMonths.reduce((s, m) => s + val(C, m, null, 'clinic_share'), 0);
  const best = shownMonths.reduce((b, m) => (val(C, m, null) > val(C, b, null) ? m : b), shownMonths[0] ?? 1);
  const activeMonths = shownMonths.filter((m) => val(C, m, null) > 0).length || 1;
  const hasLast = P.length > 0;

  const D = byDept((days.data ?? []) as any[]);
  const dayList = month ? Array.from({ length: Number(monthTo!.slice(8, 10)) }, (_, i) => `${monthFrom!.slice(0, 8)}${String(i + 1).padStart(2, '0')}`).filter((d) => d <= today) : [];
  const dval = (d: string, dep: string | null, k = 'total') => D.filter((r) => r.entry_date === d && (!dep || r.department === dep)).reduce((s, r) => s + Number(r[k] ?? 0), 0);
  const hasDay = (d: string, dep: string) => D.some((r) => r.entry_date === d && r.department === dep);

  // average income per weekday across the year (days with income only)
  const perDate = new Map<string, number>();
  for (const r of byDept(yearDays)) perDate.set(r.entry_date, (perDate.get(r.entry_date) ?? 0) + Number(r.total));
  const wk = WEEKDAYS.map(() => ({ sum: 0, n: 0 }));
  for (const [d, t] of perDate) {
    if (t <= 0) continue;
    const i = (new Date(d + 'T00:00:00').getDay() + 6) % 7;
    wk[i].sum += t;
    wk[i].n += 1;
  }
  const weekday = WEEKDAYS.map((w, i) => ({ name: w, amount: wk[i].n ? wk[i].sum / wk[i].n : 0, note: wk[i].n ? `${wk[i].n} days` : undefined }));
  const busiest = weekday.reduce((b, x) => (x.amount > b.amount ? x : b), weekday[0]);
  const quietest = weekday.filter((x) => x.amount > 0).reduce((b, x) => (x.amount < b.amount ? x : b), busiest);
  const modes = [
    { name: 'UPI', amount: C.reduce((s, r) => s + Number(r.upi ?? 0), 0) },
    { name: 'Cash', amount: C.reduce((s, r) => s + Number(r.cash ?? 0), 0) },
    { name: 'Card', amount: C.reduce((s, r) => s + Number(r.card ?? 0), 0) },
  ].sort((a, b) => b.amount - a.amount);

  const cal: CalDay[] = month
    ? Array.from({ length: Number(monthTo!.slice(8, 10)) }, (_, i) => {
        const d = `${monthFrom!.slice(0, 8)}${String(i + 1).padStart(2, '0')}`;
        if (d > today) return { date: d, total: 0, state: 'future' as const };
        const rows = D.filter((r) => r.entry_date === d);
        const total = rows.reduce((s, r) => s + Number(r.total), 0);
        if (!rows.length) return { date: d, total, state: d === today ? ('future' as const) : ('missing' as const) };
        if (rows.every((r) => isClosed(r))) return { date: d, total, state: 'closed' as const };
        return { date: d, total, state: rows.length < depts.length && d !== today ? ('partial' as const) : ('entered' as const) };
      })
    : [];

  const ST = ((scanNow.error ? [] : scanNow.data ?? []) as any[]).filter((t) => t.active || Number(t.scans) > 0 || Number(t.amount) > 0);
  const STp = (scanPrev.error ? [] : scanPrev.data ?? []) as any[];
  const stScans = ST.reduce((a, t) => a + Number(t.scans), 0);
  const stAmount = ST.reduce((a, t) => a + Number(t.amount), 0);
  const stShare = ST.reduce((a, t) => a + Number(t.clinic_share), 0);
  const stPrevScans = STp.reduce((a, t) => a + Number(t.scans), 0);
  const scanPeriodLabel = month ? `${MONTHS[month - 1]} ${year}` : isCurrent ? `${year} so far` : String(year);

  const exportHref = `/api/export/income?year=${year}${month ? `&month=${month}` : ''}`;
  const reportHref = (opts: { y?: number; m?: number | null; d?: string }) => {
    const q = new URLSearchParams({ year: String(opts.y ?? year) });
    const mVal = opts.m === undefined ? month : opts.m;
    if (mVal) q.set('month', String(mVal));
    const dVal = opts.d ?? deptFilter;
    if (dVal && dVal !== 'all') q.set('dept', dVal);
    return `/reports?${q}`;
  };
  const openDaysCount = cal.filter((c) => c.state === 'entered' || c.state === 'partial').length;
  const closedDaysCount = cal.filter((c) => c.state === 'closed').length;
  const monthTotal = D.reduce((s, r) => s + Number(r.total), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" subtitle={isAdmin ? 'Income by month and day, compared with last year.' : `${DEPT_LABEL[own ?? 'clinic']} income by month and day.`}>
        {allDepts.length > 1 && (
          <div className="seg">
            <Link href={reportHref({ d: 'all' })} className={deptFilter === 'all' ? 'on' : ''}>
              All
            </Link>
            {allDepts.map((d) => (
              <Link key={d} href={reportHref({ d })} className={`inline-flex items-center gap-1.5 ${deptFilter === d ? 'on' : ''}`}>
                <span className="h-2 w-2 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                {d === 'scan' ? 'Scan' : DEPT_LABEL[d]}
              </Link>
            ))}
          </div>
        )}
        <div className="seg">
          <Link href={reportHref({ y: year - 1, m: null })} aria-label="Previous year">
            <ChevronLeft size={15} />
          </Link>
          <span className="on tabular">{year}</span>
          {year < thisYear ? (
            <Link href={reportHref({ y: year + 1, m: null })} aria-label="Next year">
              <ChevronRight size={15} />
            </Link>
          ) : (
            <span className="pointer-events-none opacity-30">
              <ChevronRight size={15} />
            </span>
          )}
        </div>
        <a href={exportHref} className="btn-ghost btn-sm">
          <Download size={14} /> Excel
        </a>
        <PrintButton />
      </PageHeader>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={IndianRupee} label={isCurrent ? `${year} so far` : `${year} total`} value={inr0(yearTotal)} delta={pctChange(yearTotal, lastComparable)} sub={hasLast ? (isCurrent ? `vs same period ${year - 1}` : `vs ${year - 1}`) : 'No data for last year'} />
        <Kpi icon={Building2} label={isAdmin ? 'Clinic earnings' : 'Clinic share'} value={inr0(yearShare)} sub={yearTotal ? `${Math.round((yearShare / yearTotal) * 100)}% of income` : '—'} />
        <Kpi icon={TrendingUp} label="Monthly average" value={inr0(yearTotal / activeMonths)} sub={`${activeMonths} month${activeMonths === 1 ? '' : 's'} with entries`} />
        <Kpi icon={Trophy} label="Best month" value={val(C, best, null) ? MONTHS[best - 1] : '—'} sub={val(C, best, null) ? inr0(val(C, best, null)) : 'No entries yet'} />
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Month by month</div>
            <div className="card-sub">{hasLast ? `Bars: ${year}. Dashed line: ${year - 1} total.` : `${year}`}</div>
          </div>
          <div className="hidden flex-wrap gap-4 text-xs text-slate-600 sm:flex">
            {depts.map((d) => (
              <span key={d} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                {DEPT_LABEL[d]}
              </span>
            ))}
            {hasLast && (
              <span className="flex items-center gap-1.5">
                <span className="h-0 w-4 border-t-2 border-dashed border-slate-600" />
                {year - 1}
              </span>
            )}
          </div>
        </div>
        <div className="px-3 pb-3 pt-4 md:px-4">
          <YearChart data={chart} depts={depts} showLast={hasLast} />
        </div>
      </section>

      {perDate.size > 0 && (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="card">
            <div className="card-head">
              <div>
                <div className="flex items-center gap-2 card-title">
                  <CalendarDays size={16} className="text-slate-400" /> Average day, by weekday
                </div>
                <div className="card-sub">
                  {busiest.amount > 0 && quietest !== busiest
                    ? `Busiest: ${busiest.name}s · Quietest: ${quietest.name}s`
                    : `Average income on days with entries, ${year}`}
                </div>
              </div>
            </div>
            <div className="p-5">
              <HBarList items={weekday} showShare={false} />
            </div>
          </div>
          <div className="card">
            <div className="card-head">
              <div>
                <div className="flex items-center gap-2 card-title">
                  <Wallet size={16} className="text-slate-400" /> How patients paid
                </div>
                <div className="card-sub">{isCurrent ? `${year} so far` : year}</div>
              </div>
            </div>
            <div className="p-5">
              <HBarList items={modes} />
            </div>
          </div>
        </section>
      )}

      <section className="card overflow-hidden">
        <div className="card-head">
          <div>
            <div className="card-title">Monthly totals</div>
            <div className="card-sub">Tap a month to see each day</div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Month</th>
                {depts.length > 1 && depts.map((d) => <th key={d} className="num max-md:hidden">{DEPT_LABEL[d]}</th>)}
                <th className="num">Total</th>
                <th className="num max-sm:hidden">{isAdmin ? 'Clinic earnings' : 'Clinic share'}</th>
                {hasLast && <th className="num max-sm:hidden">{year - 1}</th>}
                {hasLast && <th className="num">Change</th>}
              </tr>
            </thead>
            <tbody>
              {months.map((m) => {
                const t = val(C, m, null);
                const future = isCurrent && m > thisMonth;
                return (
                  <tr key={m} className={`${month === m ? 'bg-brand-50/60' : ''} ${future ? 'opacity-40' : ''}`}>
                    <td>
                      {future ? (
                        <span className="text-slate-500">{MONTHS[m - 1]}</span>
                      ) : (
                        <Link href={`${reportHref({ m })}#days`} scroll={false} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">
                          {MONTHS[m - 1]}
                        </Link>
                      )}
                    </td>
                    {depts.length > 1 && depts.map((d) => <td key={d} className="num max-md:hidden text-slate-600">{val(C, m, d) ? inr0(val(C, m, d)) : '—'}</td>)}
                    <td className="num font-semibold text-slate-900">{t ? inr0(t) : '—'}</td>
                    <td className="num max-sm:hidden text-brand-700">{t ? inr0(val(C, m, null, 'clinic_share')) : '—'}</td>
                    {hasLast && (
                      <td className="num max-sm:hidden text-slate-500">
                        {cmp(m) ? inr0(cmp(m)) : '—'}
                        {isCurrent && m === thisMonth && cmp(m) > 0 && <span className="block text-[11px] text-slate-400">1–{dayNo} {MONTHS[m - 1].slice(0, 3)}</span>}
                      </td>
                    )}
                    {hasLast && <td className="num">{t && !future ? <Change v={pctChange(t, cmp(m))} /> : <span className="text-slate-300">—</span>}</td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                {depts.length > 1 && depts.map((d) => <td key={d} className="num max-md:hidden">{inr0(months.reduce((s, m) => s + val(C, m, d), 0))}</td>)}
                <td className="num">{inr0(months.reduce((s, m) => s + val(C, m, null), 0))}</td>
                <td className="num max-sm:hidden text-brand-700">{inr0(months.reduce((s, m) => s + val(C, m, null, 'clinic_share'), 0))}</td>
                {hasLast && <td className="num max-sm:hidden">{inr0(lastComparable)}</td>}
                {hasLast && (
                  <td className="num">
                    <Change v={pctChange(yearTotal, lastComparable)} />
                  </td>
                )}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {showScan && !scanNow.error && ST.length > 0 && (
        <section className="card overflow-hidden">
          <div className="card-head">
            <div>
              <div className="flex items-center gap-2 card-title">
                <ScanLine size={16} className="text-slate-400" /> Scan centre by scan type
              </div>
              <div className="card-sub">
                {scanPeriodLabel}
                {month ? '' : ' · tap a month above to see one month'}
              </div>
            </div>
            <div className="text-right text-sm">
              <div className="font-semibold tabular text-slate-900">{stScans.toLocaleString('en-IN')} scans</div>
              {stPrevScans > 0 && <div className="text-xs"><Change v={pctChange(stScans, stPrevScans)} /> <span className="text-slate-500">vs last year</span></div>}
            </div>
          </div>
          {stScans + stAmount > 0 ? (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Scan type</th>
                    <th className="num">Scans</th>
                    <th className="num">Amount</th>
                    <th className="num max-sm:hidden">Per scan</th>
                    <th className="num max-md:hidden">Clinic share</th>
                    <th className="max-md:hidden w-[22%]">Share of scan income</th>
                    {stPrevScans > 0 && <th className="num max-sm:hidden">Scans last year</th>}
                  </tr>
                </thead>
                <tbody>
                  {ST.map((t) => {
                    const p = STp.find((x) => x.scan_type_id === t.scan_type_id);
                    const share = stAmount ? (Number(t.amount) / stAmount) * 100 : 0;
                    return (
                      <tr key={t.scan_type_id}>
                        <td className={`font-medium ${t.active ? 'text-slate-900' : 'text-slate-500'}`}>
                          {t.name}
                          {!t.active && <span className="ml-1.5 text-xs font-normal text-slate-400">hidden</span>}
                        </td>
                        <td className="num font-semibold text-slate-900">{Number(t.scans).toLocaleString('en-IN')}</td>
                        <td className="num">{inr0(t.amount)}</td>
                        <td className="num max-sm:hidden text-slate-500">{Number(t.scans) ? inr0(Number(t.amount) / Number(t.scans)) : '—'}</td>
                        <td className="num max-md:hidden text-brand-700">{inr0(t.clinic_share)}</td>
                        <td className="max-md:hidden">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                              <div className="h-full rounded-full" style={{ width: `${share}%`, background: DEPT_COLOR.scan }} />
                            </div>
                            <span className="w-9 text-right text-xs tabular text-slate-500">{Math.round(share)}%</span>
                          </div>
                        </td>
                        {stPrevScans > 0 && (
                          <td className="num max-sm:hidden text-slate-500">
                            {p ? Number(p.scans).toLocaleString('en-IN') : '—'}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td className="num">{stScans.toLocaleString('en-IN')}</td>
                    <td className="num">{inr0(stAmount)}</td>
                    <td className="num max-sm:hidden">{stScans ? inr0(stAmount / stScans) : '—'}</td>
                    <td className="num max-md:hidden text-brand-700">{inr0(stShare)}</td>
                    <td className="max-md:hidden" />
                    {stPrevScans > 0 && <td className="num max-sm:hidden">{stPrevScans.toLocaleString('en-IN')}</td>}
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <p className="px-5 py-6 text-sm text-slate-500">No scans entered by type for this period yet. The scan centre fills them in on Daily income.</p>
          )}
        </section>
      )}


      {month && (
        <section id="days" className="card scroll-mt-20 overflow-hidden">
          <div className="card-head">
            <div>
              <div className="card-title">
                {MONTHS[month - 1]} {year}, day by day
              </div>
              <div className="card-sub">
                {openDaysCount > 0 ? `${openDaysCount} open day${openDaysCount === 1 ? '' : 's'} · avg ${inr0(monthTotal / openDaysCount)}/day` : 'No entries yet'}
                {closedDaysCount > 0 ? ` · ${closedDaysCount} closed` : ''}
                {isAdmin ? ' · Tap a day to edit.' : ''}
              </div>
            </div>
            <Link href={reportHref({ m: null })} scroll={false} className="icon-btn print:hidden" aria-label="Close">
              <X size={17} />
            </Link>
          </div>
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <MonthCalendar days={cal} linkDays={isAdmin} />
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  {depts.length > 1 && depts.map((d) => <th key={d} className="num max-sm:hidden">{DEPT_LABEL[d]}</th>)}
                  <th className="num max-md:hidden">Cash</th>
                  <th className="num max-md:hidden">UPI</th>
                  <th className="num max-md:hidden">Card</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {dayList.map((d) => {
                  const t = dval(d, null);
                  const dayRows = D.filter((r) => r.entry_date === d);
                  const allClosed = dayRows.length > 0 && dayRows.every((r) => isClosed(r));
                  const dayNotes = dayRows.map((r) => (r.notes && r.notes !== 'Closed' ? r.notes : '')).filter(Boolean);
                  const label = new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
                  return (
                    <tr key={d}>
                      <td className="whitespace-nowrap">
                        {isAdmin ? (
                          <Link href={`/entry?date=${d}${deptFilter !== 'all' ? `&dept=${deptFilter}` : ''}`} className="text-slate-800 hover:text-brand-700 hover:underline">
                            {label}
                          </Link>
                        ) : (
                          <span className="text-slate-800">{label}</span>
                        )}
                        {dayNotes.length > 0 && <div className="max-w-[220px] truncate text-[11px] text-slate-400">{dayNotes.join(' · ')}</div>}
                      </td>
                      {depts.length > 1 &&
                        depts.map((dep) => {
                          const row = dayRows.find((r) => r.department === dep);
                          return (
                            <td key={dep} className="num max-sm:hidden">
                              {row && isClosed(row) ? (
                                <span className="text-[11px] text-slate-400">Closed</span>
                              ) : hasDay(d, dep) ? (
                                inr0(dval(d, dep))
                              ) : (
                                <span className="text-xs text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}
                      <td className="num max-md:hidden text-slate-500">{t ? inr0(dval(d, null, 'cash')) : ''}</td>
                      <td className="num max-md:hidden text-slate-500">{t ? inr0(dval(d, null, 'upi')) : ''}</td>
                      <td className="num max-md:hidden text-slate-500">{t ? inr0(dval(d, null, 'card')) : ''}</td>
                      <td className="num font-semibold text-slate-900">
                        {allClosed ? <span className="text-xs font-normal text-slate-400">Closed</span> : t ? inr0(t) : <span className="text-xs font-normal text-slate-300">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  {depts.length > 1 && depts.map((dep) => <td key={dep} className="num max-sm:hidden">{inr0(D.filter((r) => r.department === dep).reduce((s, r) => s + Number(r.total), 0))}</td>)}
                  <td className="num max-md:hidden">{inr0(D.reduce((s, r) => s + Number(r.cash), 0))}</td>
                  <td className="num max-md:hidden">{inr0(D.reduce((s, r) => s + Number(r.upi), 0))}</td>
                  <td className="num max-md:hidden">{inr0(D.reduce((s, r) => s + Number(r.card), 0))}</td>
                  <td className="num">{inr0(D.reduce((s, r) => s + Number(r.total), 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
