import Link from 'next/link';
import { getSession, DEPT_LABEL } from '@/lib/auth';
import { inr, fmtDateTime, istToday, istMonthStart } from '@/lib/format';
import LiveReports from '@/components/LiveReports';

export const dynamic = 'force-dynamic';

type Row = {
  department: string;
  invoice_count: number;
  gross: number;
  net: number;
  clinic_share: number;
  partner_payable: number;
};

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export default async function Dashboard() {
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const today = istToday();
  const monthStart = istMonthStart();

  const [t, m, recent, unreviewed] = await Promise.all([
    supabase.rpc('settlement_departments', { p_from: today, p_to: today }),
    supabase.rpc('settlement_departments', { p_from: monthStart, p_to: today }),
    supabase
      .from('invoices')
      .select('id, invoice_no, department, total, status, created_at, patients(name)')
      .order('created_at', { ascending: false })
      .limit(8),
    isAdmin
      ? supabase.from('scan_reports').select('id', { count: 'exact', head: true }).eq('reviewed', false)
      : Promise.resolve({ count: 0 } as any),
  ]);

  const todayRows = (t.data ?? []) as Row[];
  const monthRows = (m.data ?? []) as Row[];
  const sum = (rows: Row[], k: keyof Row) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold md:text-2xl">Hello, {profile.full_name}</h1>
        <p className="text-sm text-slate-500">Today, {today}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link href="/billing/new" className="btn-primary">
          + New bill
        </Link>
        <Link href="/patients/new" className="btn-ghost">
          + New patient
        </Link>
        {(isAdmin || profile.role === 'scan') && (
          <Link href="/reports" className="btn-ghost">
            Upload scan report
          </Link>
        )}
      </div>

      {isAdmin ? (
        <>
          <section>
            <h2 className="mb-2 font-semibold">Today</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Total billed" value={inr(sum(todayRows, 'net'))} sub={`${sum(todayRows, 'invoice_count')} bills`} />
              <Stat label="Clinic share" value={inr(sum(todayRows, 'clinic_share'))} />
              <Stat label="Payable to partners" value={inr(sum(todayRows, 'partner_payable'))} />
              <Stat
                label="New scan reports"
                value={String(unreviewed.count ?? 0)}
                sub="not reviewed yet"
              />
            </div>
          </section>

          <section>
            <h2 className="mb-2 font-semibold">This month by department</h2>
            <div className="grid gap-3 md:grid-cols-3">
              {['clinic', 'pharmacy', 'scan'].map((d) => {
                const r = monthRows.find((x) => x.department === d);
                return (
                  <div key={d} className="card">
                    <div className="font-semibold">{DEPT_LABEL[d]}</div>
                    <div className="mt-1 text-xl font-bold">{inr(r?.net ?? 0)}</div>
                    <div className="mt-1 text-xs text-slate-500">
                      Clinic share {inr(r?.clinic_share ?? 0)} · Partner {inr(r?.partner_payable ?? 0)}
                    </div>
                  </div>
                );
              })}
            </div>
            <Link href="/settlements" className="mt-2 inline-block text-sm text-brand-700 underline">
              Full settlement report
            </Link>
          </section>
        </>
      ) : (
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Billed today" value={inr(sum(todayRows, 'net'))} sub={`${sum(todayRows, 'invoice_count')} bills`} />
          <Stat label="Billed this month" value={inr(sum(monthRows, 'net'))} sub={`${sum(monthRows, 'invoice_count')} bills`} />
        </section>
      )}

      {(isAdmin || profile.role === 'scan') && (
        <section className="card">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold">Latest scan reports (live)</h2>
            <Link href="/reports" className="text-sm text-brand-700 underline">
              All
            </Link>
          </div>
          <LiveReports limit={5} canReview={isAdmin} />
        </section>
      )}

      <section className="card">
        <h2 className="mb-2 font-semibold">Recent bills</h2>
        {!recent.data?.length ? (
          <p className="text-sm text-slate-500">No bills yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recent.data.map((i: any) => (
              <li key={i.id}>
                <Link href={`/billing/${i.id}`} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{i.patients?.name}</div>
                    <div className="text-xs text-slate-500">
                      {i.invoice_no} · {DEPT_LABEL[i.department]} · {fmtDateTime(i.created_at)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{inr(i.total)}</div>
                    {i.status !== 'paid' && (
                      <div className={`text-xs ${i.status === 'cancelled' ? 'text-red-600' : 'text-amber-600'}`}>
                        {i.status}
                      </div>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
