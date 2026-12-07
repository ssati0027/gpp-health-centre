import Link from 'next/link';
import { IndianRupee, CalendarRange, Building2, HandCoins, ArrowRight, AlertTriangle, Plus, CheckCircle2, CircleDashed, DoorClosed } from 'lucide-react';
import { getSession, DEPT_LABEL, deptForRole } from '@/lib/auth';
import { inr0, istToday, addDays, isClosed } from '@/lib/format';
import { PageHeader, Kpi } from '@/components/ui';
import { DailyChart, HBarList } from '@/components/DashboardCharts';
import { DEPT_COLOR } from '@/lib/colors';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };

const sum = (rows: any[], k: string) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);
const delta = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

function greeting() {
  const h = Number(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/** Same day-of-month in an earlier month, clamped to that month's length */
function sameDayIn(year: number, month0: number, day: number) {
  const last = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month0, Math.min(day, last))).toISOString().slice(0, 10);
}

export default async function Dashboard() {
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const own = deptForRole(profile.role);
  const depts = isAdmin ? ['clinic', 'pharmacy', 'scan'] : own ? [own] : [];

  const today = istToday();
  const [y, m, d] = today.split('-').map(Number);
  const monthStart = today.slice(0, 8) + '01';
  const prevMonthStart = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
  const prevMonthSame = sameDayIn(y, m - 2, d);
  const yearStart = `${y}-01-01`;
  const prevYearStart = `${y - 1}-01-01`;
  const prevYearSame = sameDayIn(y - 1, m - 1, d);

  const [todayRes, mtd, pmtd, ytd, pytd, last30, bal, scansToday] = await Promise.all([
    supabase.from('daily_entries').select('department, cash, upi, card, total, clinic_share_amount, notes').eq('entry_date', today),
    supabase.rpc('income_summary', { p_from: monthStart, p_to: today }),
    supabase.rpc('income_summary', { p_from: prevMonthStart, p_to: prevMonthSame }),
    supabase.rpc('income_summary', { p_from: yearStart, p_to: today }),
    supabase.rpc('income_summary', { p_from: prevYearStart, p_to: prevYearSame }),
    supabase.from('daily_entries').select('entry_date, department, total, notes').gte('entry_date', addDays(today, -29)).lte('entry_date', today),
    supabase.rpc('partner_balances'),
    depts.includes('scan') ? supabase.from('daily_scan_items').select('scans').eq('entry_date', today) : Promise.resolve({ data: [] as any[], error: null }),
  ]);
  const scanCountToday = ((scansToday.error ? [] : scansToday.data ?? []) as any[]).reduce((a, r) => a + Number(r.scans), 0);

  const firstName = profile.full_name.match(/^dr\.?\s/i) ? profile.full_name.split(' ').slice(0, 2).join(' ') : profile.full_name.split(' ')[0];

  if (todayRes.error) {
    return (
      <div>
        <PageHeader title={`${greeting()}, ${firstName}`} />
        <div className="card card-pad flex items-start gap-3 border-amber-200 bg-amber-50 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            One database step is needed: run <code className="font-mono">supabase/005_daily_income.sql</code> in the Supabase SQL Editor, then refresh.
          </div>
        </div>
      </div>
    );
  }

  const todayRows = (todayRes.data ?? []) as any[];
  const M = (mtd.data ?? []) as any[];
  const Y = (ytd.data ?? []) as any[];
  const balances = (bal.data ?? []) as any[];
  const owed = balances.reduce((a, b) => a + Math.max(0, Number(b.outstanding)), 0);
  const owedSub = balances
    .filter((b) => Number(b.outstanding) > 0.009)
    .map((b) => `${DEPT_LABEL[b.department]} ${inr0(b.outstanding)}`)
    .join(' · ');

  const monthName = new Date(today + 'T00:00:00').toLocaleDateString('en-IN', { month: 'long' });
  const daily = Array.from({ length: 30 }, (_, i) => {
    const day = addDays(today, i - 29);
    const row: any = { day };
    depts.forEach((dep) => {
      row[dep] = Number(((last30.data ?? []) as any[]).find((r) => r.entry_date === day && r.department === dep)?.total ?? 0);
    });
    return row;
  });
  const mix = depts.map((dep) => ({ name: DEPT_LABEL[dep], amount: Number(M.find((r) => r.department === dep)?.total ?? 0), color: DEPT_COLOR[dep] }));
  const modes = [
    { name: 'UPI', amount: sum(M, 'upi') },
    { name: 'Cash', amount: sum(M, 'cash') },
    { name: 'Card', amount: sum(M, 'card') },
  ].sort((a, b) => b.amount - a.amount);
  const missing = depts.filter((dep) => !todayRows.find((r) => r.department === dep));

  return (
    <div className="space-y-6">
      <PageHeader title={`${greeting()}, ${firstName}`} subtitle={isAdmin ? 'Income across the clinic, pharmacy and scan centre.' : `${DEPT_LABEL[own ?? 'clinic']} income at a glance.`}>
        <Link href="/reports" className="btn-ghost btn-sm">
          Year report <ArrowRight size={14} />
        </Link>
      </PageHeader>

      {/* Today */}
      <section className="card overflow-hidden">
        <div className="card-head">
          <div className="card-title">Today</div>
          {missing.length > 0 ? (
            <Link href="/entry" className="btn-primary btn-sm">
              <Plus size={14} /> Enter {missing.length === depts.length ? 'today’s income' : missing.map((x) => DEPT_LABEL[x]).join(', ')}
            </Link>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                <CheckCircle2 size={14} /> All entered
              </span>
              <Link href="/entry" className="btn-ghost btn-sm">
                <Plus size={14} /> Add income
              </Link>
            </div>
          )}
        </div>
        <div className={`grid grid-cols-2 gap-px bg-slate-100 ${depts.length > 1 ? 'sm:grid-cols-4' : ''}`}>
          {depts.map((dep) => {
            const r = todayRows.find((x) => x.department === dep);
            return (
              <Link key={dep} href="/entry" className="bg-white px-4 py-3 transition hover:bg-slate-50">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <span className="h-2 w-2 rounded-sm" style={{ background: DEPT_COLOR[dep] }} />
                  {DEPT_LABEL[dep]}
                </div>
                {r && isClosed(r) ? (
                  <div className="mt-1 inline-flex items-center gap-1 text-sm text-slate-500">
                    <DoorClosed size={14} /> Closed today
                  </div>
                ) : r ? (
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="text-lg font-semibold tabular text-slate-900">{inr0(r.total)}</span>
                    {dep === 'scan' && scanCountToday > 0 && <span className="text-xs text-slate-500">{scanCountToday} scans</span>}
                  </div>
                ) : (
                  <div className="mt-1 inline-flex items-center gap-1 text-sm text-amber-600">
                    <CircleDashed size={14} /> Not entered
                  </div>
                )}
              </Link>
            );
          })}
          <div className="bg-slate-50 px-4 py-3">
            <div className="text-xs font-medium text-slate-500">{isAdmin ? 'Clinic earnings today' : 'Clinic share today'}</div>
            <div className="mt-0.5 text-lg font-semibold tabular text-brand-700">{inr0(sum(todayRows, 'clinic_share_amount'))}</div>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          icon={IndianRupee}
          label={`${monthName} so far`}
          value={inr0(sum(M, 'total'))}
          delta={delta(sum(M, 'total'), sum((pmtd.data ?? []) as any[], 'total'))}
          sub="vs same days last month"
        />
        <Kpi
          icon={CalendarRange}
          label={`${y} so far`}
          value={inr0(sum(Y, 'total'))}
          delta={delta(sum(Y, 'total'), sum((pytd.data ?? []) as any[], 'total'))}
          sub={`vs same period ${y - 1}`}
        />
        <Kpi icon={Building2} label={isAdmin ? `Clinic earnings, ${monthName}` : `Clinic share, ${monthName}`} value={inr0(sum(M, 'clinic_share'))} sub={isAdmin ? 'Clinic + partner shares' : 'Owed to the clinic'} />
        {isAdmin ? (
          <Link href="/settlements" className="block transition hover:-translate-y-0.5">
            <Kpi icon={HandCoins} label="Due from partners" value={inr0(owed)} sub={owedSub || 'All settled'} />
          </Link>
        ) : (
          <Kpi icon={HandCoins} label="Balance owed to clinic" value={inr0(owed)} sub="All time, after payments" />
        )}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="card-head">
            <div>
              <div className="card-title">Last 30 days</div>
              <div className="card-sub">Daily income{depts.length > 1 ? ' by section' : ''}</div>
            </div>
            {depts.length > 1 && (
              <div className="hidden flex-wrap gap-4 text-xs text-slate-600 sm:flex">
                {depts.map((dep) => (
                  <span key={dep} className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[dep] }} />
                    {DEPT_LABEL[dep]}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="px-3 pb-3 pt-4 md:px-4">
            <DailyChart data={daily} depts={depts} />
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <div className="card-title">{monthName} breakdown</div>
              <div className="card-sub">Month to date</div>
            </div>
          </div>
          <div className="space-y-6 p-5">
            {depts.length > 1 && (
              <>
                <HBarList items={mix} />
                <div className="border-t border-slate-100" />
              </>
            )}
            <div className="-mb-2 text-xs font-medium text-slate-500">How patients paid</div>
            {sum(M, 'total') > 0 ? <HBarList items={modes} /> : <p className="text-sm text-slate-500">Nothing entered this month yet.</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
