import Link from 'next/link';
import {
  IndianRupee,
  Building2,
  HandCoins,
  Users,
  ReceiptText,
  ArrowRight,
  AlertTriangle,
  ScanLine,
  CalendarDays,
} from 'lucide-react';
import { getSession, DEPT_LABEL, deptForRole } from '@/lib/auth';
import { inr, inr0, fmtTime, fmtDate, istToday, addDays } from '@/lib/format';
import { PageHeader, Kpi, StatusBadge, DeptBadge, Avatar, Empty } from '@/components/ui';
import { RowLink } from '@/components/client-ui';
import LiveReports from '@/components/LiveReports';
import { RevenueChart, ShareTrendChart, HBarList } from '@/components/DashboardCharts';
import { DEPT_COLOR } from '@/lib/colors';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };

const RANGES = [
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: '90', label: '90 days' },
];
const PAY_LABEL: Record<string, string> = { cash: 'Cash', upi: 'UPI', card: 'Card', due: 'Due (unpaid)' };

const sumRows = (rows: any[], k: string) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);
const delta = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

function greeting() {
  const h = Number(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const days = RANGES.some((r) => r.key === range) ? Number(range) : 30;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const canScans = isAdmin || profile.role === 'scan';
  const today = istToday();
  const from = addDays(today, -(days - 1));
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(days - 1));

  const [statsRes, prevRes, todayRes, yestRes, recent, balRes] = await Promise.all([
    supabase.rpc('dashboard_stats', { p_from: from, p_to: today }),
    supabase.rpc('settlement_departments', { p_from: prevFrom, p_to: prevTo }),
    supabase.rpc('settlement_departments', { p_from: today, p_to: today }),
    supabase.rpc('settlement_departments', { p_from: addDays(today, -1), p_to: addDays(today, -1) }),
    supabase
      .from('invoices')
      .select('id, invoice_no, department, total, status, payment_mode, created_at, patients(name, uhid)')
      .order('created_at', { ascending: false })
      .limit(7),
    supabase.rpc('partner_balances'),
  ]);
  const balances = (balRes.data ?? []) as any[];
  const owed = balRes.error ? null : balances.reduce((a, b) => a + Math.max(0, Number(b.outstanding)), 0);
  const owedSub = balances
    .filter((b) => Number(b.outstanding) > 0.009)
    .map((b) => `${DEPT_LABEL[b.department]} ${inr0(b.outstanding)}`)
    .join(' · ');

  const stats: any = statsRes.data;
  const prev = (prevRes.data ?? []) as any[];
  const todayRows = (todayRes.data ?? []) as any[];
  const yest = (yestRes.data ?? []) as any[];
  const todayNet = sumRows(todayRows, 'net');

  const myDept = deptForRole(profile.role);
  const depts = isAdmin ? ['clinic', 'pharmacy', 'scan'] : myDept ? [myDept] : [];
  const daily = ((stats?.daily ?? []) as any[]).map((d) => ({
    day: d.day,
    clinic: Number(d.clinic),
    pharmacy: Number(d.pharmacy),
    scan: Number(d.scan),
    clinic_share: Number(d.clinic_share),
  }));
  const totals = stats?.totals ?? {};
  const payments = ((stats?.payments ?? []) as any[])
    .map((p) => ({ name: PAY_LABEL[p.mode] ?? p.mode, amount: Number(p.amount), note: `${p.count}` }))
    .sort((a, b) => b.amount - a.amount);
  const top = ((stats?.top_items ?? []) as any[]).map((t) => ({ name: t.name, amount: Number(t.amount), note: `×${Number(t.qty)}` }));
  const mix = depts.map((d) => ({ name: DEPT_LABEL[d], amount: daily.reduce((s, x) => s + ((x as any)[d] || 0), 0), color: DEPT_COLOR[d] }));
  const rangeText = `Last ${days} days`;
  const firstName = profile.full_name.replace(/^(dr\.?\s+)/i, 'Dr ').split(' ').slice(0, profile.full_name.match(/^dr/i) ? 2 : 1).join(' ');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        subtitle={
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays size={14} />
            {new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        }
      >
        <div className="seg">
          {RANGES.map((r) => (
            <Link key={r.key} href={`/dashboard?range=${r.key}`} scroll={false} className={Number(r.key) === days ? 'on' : ''}>
              {r.label}
            </Link>
          ))}
        </div>
      </PageHeader>

      {/* Today strip */}
      <div className="card flex flex-wrap items-stretch divide-slate-100 max-md:divide-y md:divide-x">
        {[
          { label: 'Billed today', value: inr0(todayNet), d: delta(todayNet, sumRows(yest, 'net')) },
          { label: 'Bills today', value: String(sumRows(todayRows, 'invoice_count')), d: null },
          ...(isAdmin
            ? [
                { label: 'Clinic earnings today', value: inr0(sumRows(todayRows, 'clinic_share')), d: null },
                { label: 'Collected by partners today', value: inr0(sumRows(todayRows.filter((r) => r.department !== 'clinic'), 'net')), d: null },
              ]
            : []),
        ].map((x) => (
          <div key={x.label} className="min-w-[50%] flex-1 px-4 py-3 md:min-w-0">
            <div className="truncate text-xs font-medium text-slate-500">{x.label}</div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-lg font-semibold tabular text-slate-900">{x.value}</span>
              {x.d != null && Math.abs(x.d) >= 1 && (
                <span className={`text-xs font-medium ${x.d >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {x.d >= 0 ? '↑' : '↓'} {Math.abs(x.d).toFixed(0)}% vs yesterday
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {statsRes.error ? (
        <div className="card card-pad flex items-start gap-3 border-amber-200 bg-amber-50 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            Analytics need one more database step. Run <code className="font-mono">supabase/002_dashboard.sql</code> in the
            Supabase SQL Editor, then refresh this page.
          </div>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi icon={IndianRupee} label="Revenue" value={inr0(totals.net)} delta={delta(totals.net, sumRows(prev, 'net'))} sub={delta(totals.net, sumRows(prev, 'net')) != null ? `vs previous ${days} days` : rangeText} />
            {isAdmin ? (
              <>
                <Kpi icon={Building2} label="Clinic earnings" value={inr0(totals.clinic_share)} delta={delta(totals.clinic_share, sumRows(prev, 'clinic_share'))} sub={delta(totals.clinic_share, sumRows(prev, 'clinic_share')) != null ? `vs previous ${days} days` : rangeText} />
                <Link href="/settlements" className="block transition hover:-translate-y-0.5">
                  <Kpi icon={HandCoins} label="Due from partners" value={owed == null ? '—' : inr0(owed)} sub={owed == null ? 'Run 003 SQL to track' : owedSub || 'All settled'} />
                </Link>
              </>
            ) : (
              <>
                <Kpi icon={ReceiptText} label="Bills" value={String(totals.bills ?? 0)} delta={delta(totals.bills, sumRows(prev, 'invoice_count'))} sub={delta(totals.bills, sumRows(prev, 'invoice_count')) != null ? `vs previous ${days} days` : rangeText} />
                <Kpi icon={HandCoins} label="Share owed to clinic" value={owed == null ? '—' : inr0(owed)} sub="Balance to hand over" />
              </>
            )}
            <Kpi icon={Users} label="Patients" value={Number(stats.patients_total).toLocaleString('en-IN')} sub={`${stats.patients_new} new · ${rangeText.toLowerCase()}`} />
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <div className="card lg:col-span-2">
              <div className="card-head">
                <div>
                  <div className="card-title">Daily revenue</div>
                  <div className="card-sub">{isAdmin ? 'By department' : DEPT_LABEL[myDept ?? 'clinic']} · after discounts</div>
                </div>
                {depts.length > 1 && (
                  <div className="hidden flex-wrap gap-4 text-xs text-slate-600 sm:flex">
                    {depts.map((d) => (
                      <span key={d} className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                        {DEPT_LABEL[d]}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="px-3 pb-3 pt-4 md:px-4">
                <RevenueChart data={daily} depts={depts} />
              </div>
            </div>

            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">{isAdmin ? 'Revenue mix' : 'Payment modes'}</div>
                  <div className="card-sub">{rangeText}</div>
                </div>
              </div>
              <div className="space-y-6 p-5">
                {isAdmin && <HBarList items={mix} />}
                {isAdmin && <div className="border-t border-slate-100" />}
                {isAdmin && <div className="-mb-2 text-xs font-medium text-slate-500">Payment modes</div>}
                {payments.length ? <HBarList items={payments} /> : <p className="text-sm text-slate-500">No bills yet.</p>}
              </div>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            {isAdmin && (
              <div className="card lg:col-span-2">
                <div className="card-head">
                  <div>
                    <div className="card-title">Clinic share trend</div>
                    <div className="card-sub">Your earnings per day, all departments</div>
                  </div>
                  <span className="text-sm font-semibold tabular text-slate-900">{inr0(totals.clinic_share)}</span>
                </div>
                <div className="px-3 pb-3 pt-4 md:px-4">
                  <ShareTrendChart data={daily} />
                </div>
              </div>
            )}
            <div className={`card ${isAdmin ? '' : 'lg:col-span-3'}`}>
              <div className="card-head">
                <div>
                  <div className="card-title">Top services & items</div>
                  <div className="card-sub">By revenue · {rangeText.toLowerCase()}</div>
                </div>
              </div>
              <div className="p-5">{top.length ? <HBarList items={top} /> : <p className="text-sm text-slate-500">No bills yet.</p>}</div>
            </div>
          </section>
        </>
      )}

      <section className={`grid gap-4 ${canScans ? 'xl:grid-cols-5' : ''}`}>
        <div className={`card overflow-hidden ${canScans ? 'xl:col-span-3' : ''}`}>
          <div className="card-head">
            <div className="card-title">Recent bills</div>
            <Link href="/billing" className="btn-subtle btn-sm -mr-2">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {!recent.data?.length ? (
            <Empty icon={ReceiptText} title="No bills yet" text="Bills you create will appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th className="max-sm:hidden">Department</th>
                    <th className="max-md:hidden">Status</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.data.map((i: any) => (
                    <RowLink key={i.id} href={`/billing/${i.id}`}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar name={i.patients?.name ?? '?'} size={32} />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-slate-900">{i.patients?.name}</div>
                            <div className="text-xs text-slate-500">
                              {i.invoice_no} · {fmtDate(i.created_at) === fmtDate(new Date()) ? fmtTime(i.created_at) : fmtDate(i.created_at)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="max-sm:hidden">
                        <DeptBadge dept={i.department} />
                      </td>
                      <td className="max-md:hidden">
                        <StatusBadge status={i.status} />
                      </td>
                      <td className={`num font-medium ${i.status === 'cancelled' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                        {inr(i.total)}
                      </td>
                    </RowLink>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {canScans && (
          <div className="card overflow-hidden xl:col-span-2">
            <div className="card-head">
              <div className="flex items-center gap-2">
                <span className="card-title">Scan reports</span>
                <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  Live
                </span>
              </div>
              <Link href="/reports" className="btn-subtle btn-sm -mr-2">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            <LiveReports limit={5} canReview={isAdmin} compact />
          </div>
        )}
      </section>
    </div>
  );
}
