import Link from 'next/link';
import {
  LayoutDashboard,
  IndianRupee,
  Building2,
  HandCoins,
  Users,
  ScanLine,
  Plus,
  UserPlus,
  Upload,
  ReceiptIndianRupee,
  Clock3,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { getSession, DEPT_LABEL, deptForRole } from '@/lib/auth';
import { inr, fmtDateTime, istToday } from '@/lib/format';
import PageHeader from '@/components/PageHeader';
import LiveReports from '@/components/LiveReports';
import { RevenueChart, ShareTrendChart, HBarList, DEPT_COLOR } from '@/components/DashboardCharts';

export const dynamic = 'force-dynamic';

const RANGES = [
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: '90', label: '90 days' },
];
const PAY_LABEL: Record<string, string> = { cash: 'Cash', upi: 'UPI', card: 'Card', due: 'Due (unpaid)' };

function addDays(iso: string, n: number) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function Stat({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'brand',
}: {
  icon: any;
  label: string;
  value: string;
  sub?: string;
  tone?: 'brand' | 'blue' | 'orange' | 'violet' | 'amber';
}) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    blue: 'bg-blue-50 text-blue-600',
    orange: 'bg-orange-50 text-orange-600',
    violet: 'bg-violet-50 text-violet-600',
    amber: 'bg-amber-50 text-amber-600',
  };
  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}>
          <Icon size={18} />
        </span>
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const days = RANGES.some((r) => r.key === range) ? Number(range) : 30;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const canScans = isAdmin || profile.role === 'scan';
  const today = istToday();
  const from = addDays(today, -(days - 1));

  const [statsRes, todayRes, recent, unreviewed] = await Promise.all([
    supabase.rpc('dashboard_stats', { p_from: from, p_to: today }),
    supabase.rpc('settlement_departments', { p_from: today, p_to: today }),
    supabase
      .from('invoices')
      .select('id, invoice_no, department, total, status, created_at, patients(name)')
      .order('created_at', { ascending: false })
      .limit(6),
    isAdmin
      ? supabase.from('scan_reports').select('id', { count: 'exact', head: true }).eq('reviewed', false)
      : Promise.resolve({ count: 0 } as any),
  ]);

  const stats: any = statsRes.data;
  const todayRows = (todayRes.data ?? []) as any[];
  const todayNet = todayRows.reduce((a, r) => a + Number(r.net ?? 0), 0);
  const todayBills = todayRows.reduce((a, r) => a + Number(r.invoice_count ?? 0), 0);
  const todayShare = todayRows.reduce((a, r) => a + Number(r.clinic_share ?? 0), 0);

  const myDept = deptForRole(profile.role);
  const depts = isAdmin ? ['clinic', 'pharmacy', 'scan'] : myDept ? [myDept] : [];
  const daily = ((stats?.daily ?? []) as any[]).map((d) => ({
    ...d,
    clinic: Number(d.clinic),
    pharmacy: Number(d.pharmacy),
    scan: Number(d.scan),
    clinic_share: Number(d.clinic_share),
  }));
  const totals = stats?.totals ?? {};
  const payments = ((stats?.payments ?? []) as any[])
    .map((p) => ({ name: PAY_LABEL[p.mode] ?? p.mode, amount: Number(p.amount), note: `${p.count} bills` }))
    .sort((a, b) => b.amount - a.amount);
  const top = ((stats?.top_items ?? []) as any[]).map((t) => ({
    name: t.name,
    amount: Number(t.amount),
    note: `Qty ${Number(t.qty)}`,
  }));
  const deptTotals = depts.map((d) => ({ d, v: daily.reduce((s, x) => s + (x[d] || 0), 0) }));
  const rangeLabel = RANGES.find((r) => Number(r.key) === days)!.label;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={LayoutDashboard}
        title={`Hello, ${profile.full_name}`}
        subtitle={new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
      >
        <Link href="/billing/new" className="btn-primary">
          <Plus size={16} /> New bill
        </Link>
        <Link href="/patients/new" className="btn-ghost">
          <UserPlus size={16} /> Patient
        </Link>
        {canScans && (
          <Link href="/reports" className="btn-ghost">
            <Upload size={16} /> Scan report
          </Link>
        )}
      </PageHeader>

      {/* Today */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={IndianRupee} label="Billed today" value={inr(todayNet)} sub={`${todayBills} bills`} />
        {isAdmin ? (
          <>
            <Stat icon={Building2} tone="blue" label="Clinic share today" value={inr(todayShare)} />
            <Stat icon={HandCoins} tone="orange" label="Partners today" value={inr(todayNet - todayShare)} />
            <Stat icon={ScanLine} tone="violet" label="Reports to review" value={String(unreviewed.count ?? 0)} sub="scan uploads" />
          </>
        ) : (
          <>
            <Stat icon={ReceiptIndianRupee} tone="blue" label={`Billed in ${rangeLabel}`} value={inr(totals.net ?? 0)} sub={`${totals.bills ?? 0} bills`} />
            <Stat icon={Clock3} tone="amber" label="Unpaid (due)" value={inr(totals.due ?? 0)} sub={rangeLabel} />
            <Stat icon={Users} tone="violet" label="Patients" value={String(stats?.patients_total ?? 0)} sub={`${stats?.patients_new ?? 0} new in ${rangeLabel}`} />
          </>
        )}
      </section>

      {/* Range filter */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Analytics</h2>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {RANGES.map((r) => (
            <Link
              key={r.key}
              href={`/dashboard?range=${r.key}`}
              scroll={false}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                Number(r.key) === days ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {r.label}
            </Link>
          ))}
        </div>
      </div>

      {statsRes.error ? (
        <div className="card flex items-start gap-3 border-amber-200 bg-amber-50 text-sm text-amber-800">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            Charts need one more database step. Run <code className="font-mono">supabase/002_dashboard.sql</code> in the
            Supabase SQL Editor, then refresh.
          </div>
        </div>
      ) : (
        <>
          {isAdmin && (
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat icon={IndianRupee} label={`Total, ${rangeLabel}`} value={inr(totals.net)} sub={`${totals.bills} bills`} />
              <Stat icon={Building2} tone="blue" label="Clinic share" value={inr(totals.clinic_share)} />
              <Stat icon={HandCoins} tone="orange" label="Payable to partners" value={inr(totals.partner)} />
              <Stat icon={Users} tone="violet" label="Patients" value={String(stats.patients_total)} sub={`${stats.patients_new} new`} />
            </section>
          )}

          <section className="grid gap-4 lg:grid-cols-3">
            <div className="card lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">Daily billing</h3>
                  <p className="text-xs text-slate-500">{isAdmin ? 'By department' : DEPT_LABEL[myDept ?? 'clinic']}, after discount</p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs">
                  {deptTotals.map(({ d, v }) => (
                    <span key={d} className="flex items-center gap-1.5 text-slate-600">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                      {DEPT_LABEL[d]} <span className="font-semibold text-slate-900">{inr(v)}</span>
                    </span>
                  ))}
                </div>
              </div>
              <RevenueChart data={daily} depts={depts} />
            </div>

            <div className="card">
              <h3 className="font-semibold text-slate-900">Payment modes</h3>
              <p className="mb-4 text-xs text-slate-500">{rangeLabel}</p>
              {payments.length ? <HBarList items={payments} /> : <p className="text-sm text-slate-500">No bills yet.</p>}
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            {isAdmin && (
              <div className="card lg:col-span-2">
                <h3 className="font-semibold text-slate-900">Clinic share trend</h3>
                <p className="mb-3 text-xs text-slate-500">Your earnings per day across all departments</p>
                <ShareTrendChart data={daily} />
              </div>
            )}
            <div className={`card ${isAdmin ? '' : 'lg:col-span-3'}`}>
              <h3 className="font-semibold text-slate-900">Top services & items</h3>
              <p className="mb-4 text-xs text-slate-500">By amount, {rangeLabel}</p>
              {top.length ? <HBarList items={top} /> : <p className="text-sm text-slate-500">No bills yet.</p>}
            </div>
          </section>
        </>
      )}

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card !p-0">
          <div className="flex items-center justify-between px-5 pb-2 pt-4">
            <h3 className="font-semibold text-slate-900">Recent bills</h3>
            <Link href="/billing" className="flex items-center text-sm font-medium text-brand-700 hover:underline">
              All <ChevronRight size={16} />
            </Link>
          </div>
          {!recent.data?.length ? (
            <p className="px-5 pb-5 text-sm text-slate-500">No bills yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 pb-2">
              {recent.data.map((i: any) => (
                <li key={i.id}>
                  <Link href={`/billing/${i.id}`} className="list-row !px-5">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: DEPT_COLOR[i.department] }} />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-slate-800">{i.patients?.name}</div>
                        <div className="text-xs text-slate-500">
                          {DEPT_LABEL[i.department]} · {fmtDateTime(i.created_at)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-semibold ${i.status === 'cancelled' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                        {inr(i.total)}
                      </div>
                      {i.status === 'pending' && <span className="badge bg-amber-100 text-amber-700">Due</span>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {canScans && (
          <div className="card">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                Scan reports <span className="badge bg-emerald-100 text-emerald-700">● live</span>
              </h3>
              <Link href="/reports" className="flex items-center text-sm font-medium text-brand-700 hover:underline">
                All <ChevronRight size={16} />
              </Link>
            </div>
            <LiveReports limit={5} canReview={isAdmin} />
          </div>
        )}
      </section>
    </div>
  );
}
