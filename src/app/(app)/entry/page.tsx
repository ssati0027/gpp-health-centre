import Link from 'next/link';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { getSession, deptForRole, DEPT_LABEL } from '@/lib/auth';
import { inr0, istToday, addDays, isClosed } from '@/lib/format';
import { PageHeader } from '@/components/ui';
import EntryForm from '@/components/EntryForm';
import ConfirmAction from '@/components/ConfirmAction';
import { deleteDailyEntry } from '@/app/actions';
import { DEPT_COLOR } from '@/lib/colors';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Daily income' };

export default async function Entry({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const sp = await searchParams;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const today = istToday();
  const minDate = isAdmin ? null : addDays(today, -3);
  let date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? '') ? sp.date! : today;
  if (date > today) date = today;
  const own = deptForRole(profile.role);
  const depts = isAdmin ? ['clinic', 'pharmacy', 'scan'] : own ? [own] : [];
  const from = addDays(today, -13);

  const [day, recent, deps] = await Promise.all([
    supabase.from('daily_entries').select('id, department, cash, upi, card, notes, clinic_share_pct').eq('entry_date', date),
    supabase.from('daily_entries').select('entry_date, department, total, notes').gte('entry_date', from).lte('entry_date', today).order('entry_date', { ascending: false }),
    supabase.from('departments').select('code, default_clinic_share_pct'),
  ]);

  if (day.error) {
    return (
      <div>
        <PageHeader title="Daily income" />
        <div className="card card-pad flex items-start gap-3 border-amber-200 bg-amber-50 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            One database step is needed: run <code className="font-mono">supabase/005_daily_income.sql</code> in the Supabase SQL Editor, then refresh.
          </div>
        </div>
      </div>
    );
  }

  const existing = Object.fromEntries(((day.data ?? []) as any[]).map((e) => [e.department, e]));
  const pcts = Object.fromEntries(((deps.data ?? []) as any[]).map((d) => [d.code, Number(d.default_clinic_share_pct)]));
  const rows = (recent.data ?? []) as any[];
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, -i));
  const cell = (d: string, dep: string) => rows.find((r) => r.entry_date === d && r.department === dep);

  return (
    <div>
      <PageHeader
        title="Daily income"
        subtitle={isAdmin ? 'Enter or correct the day’s total for each section.' : `Enter today’s ${DEPT_LABEL[own ?? 'clinic'].toLowerCase()} total, split by how it was paid.`}
      />

      <EntryForm key={`${date}-${((day.data ?? []) as any[]).map((e) => e.id + e.cash + e.upi + e.card + e.notes).join()}`} date={date} today={today} minDate={minDate} depts={depts} existing={existing} pcts={pcts} />

      {isAdmin && Object.keys(existing).length > 0 && (
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {Object.values(existing).map((e: any) => (
            <ConfirmAction
              key={e.id}
              action={deleteDailyEntry}
              fields={{ id: e.id, date }}
              label={`Delete ${DEPT_LABEL[e.department]} entry`}
              icon={<Trash2 size={13} />}
              title={`Delete the ${DEPT_LABEL[e.department]} entry for this day?`}
              text="The day will show as not entered. Use this only to remove a mistaken entry."
              confirmLabel="Delete"
              danger
              className="btn-subtle btn-sm text-slate-500 hover:text-red-600"
            />
          ))}
        </div>
      )}

      {/* last 14 days */}
      <section className="card mt-6 overflow-hidden">
        <div className="card-head">
          <div>
            <div className="card-title">Last 14 days</div>
            <div className="card-sub">Tap a day to view or correct it</div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                {depts.map((d) => (
                  <th key={d} className={`num ${depts.length > 1 ? 'max-sm:hidden' : ''}`}>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-sm" style={{ background: DEPT_COLOR[d] }} />
                      {DEPT_LABEL[d]}
                    </span>
                  </th>
                ))}
                {depts.length > 1 && <th className="num">Total</th>}
              </tr>
            </thead>
            <tbody>
              {days.map((d) => {
                const t = depts.reduce((s, dep) => s + Number(cell(d, dep)?.total ?? 0), 0);
                const editable = isAdmin || (minDate !== null && d >= minDate);
                return (
                  <tr key={d} className={d === date ? 'bg-brand-50/60' : ''}>
                    <td className="whitespace-nowrap">
                      {editable ? (
                        <Link href={`/entry?date=${d}`} scroll={false} className="font-medium text-slate-900 hover:text-brand-700 hover:underline">
                          {new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                        </Link>
                      ) : (
                        <span className="text-slate-600">{new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                      )}
                      {d === today && <span className="ml-2 text-xs text-slate-400">today</span>}
                    </td>
                    {depts.map((dep) => {
                      const c = cell(d, dep);
                      return (
                        <td key={dep} className={`num ${depts.length > 1 ? 'max-sm:hidden' : ''}`}>
                          {c ? (
                            isClosed(c) ? <span className="text-xs text-slate-400">Closed</span> : <span className="text-slate-800">{inr0(c.total)}</span>
                          ) : (
                            <span className={`text-xs ${d === today ? 'text-slate-400' : 'text-amber-600'}`}>{d === today ? 'Not yet' : 'Not entered'}</span>
                          )}
                        </td>
                      );
                    })}
                    {depts.length > 1 && (
                      <td className="num font-semibold text-slate-900">
                        {t ? inr0(t) : '—'}
                        {(() => {
                          const miss = depts.filter((dep) => !cell(d, dep)).length;
                          return miss && d !== today ? <span className="block text-[11px] font-normal text-amber-600 sm:hidden">{miss} not entered</span> : null;
                        })()}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
