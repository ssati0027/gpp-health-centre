import { AlertTriangle } from 'lucide-react';
import { getSession, deptForRole, DEPT_LABEL } from '@/lib/auth';
import { istToday, addDays, isClosed } from '@/lib/format';
import { PageHeader } from '@/components/ui';
import EntryForm, { type StripDay } from '@/components/EntryForm';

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
  if (minDate && date < minDate) date = minDate;
  const own = deptForRole(profile.role);
  const depts = isAdmin ? ['clinic', 'pharmacy', 'scan'] : own ? [own] : [];
  const stripLen = isAdmin ? 14 : 4;
  const from = addDays(today, -(stripLen - 1));

  const [day, recent, deps] = await Promise.all([
    supabase.from('daily_entries').select('id, department, cash, upi, card, notes, clinic_share_pct').eq('entry_date', date),
    supabase.from('daily_entries').select('entry_date, department, total, notes').gte('entry_date', from).lte('entry_date', today),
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
  const strip: StripDay[] = Array.from({ length: stripLen }, (_, i) => {
    const d = addDays(today, -i);
    const rs = rows.filter((r) => r.entry_date === d && depts.includes(r.department));
    const total = rs.reduce((s, r) => s + Number(r.total), 0);
    const state: StripDay['state'] = !rs.length ? 'none' : rs.length < depts.length ? 'partial' : rs.every((r) => isClosed(r)) ? 'closed' : 'done';
    return { date: d, total, state };
  });

  return (
    <div>
      <PageHeader
        title="Daily income"
        subtitle={
          isAdmin
            ? 'Pick a day, type what each section collected, then Save.'
            : `Type today’s ${DEPT_LABEL[own ?? 'clinic'].toLowerCase()} collection by cash, UPI and card, then Save.`
        }
      />
      <EntryForm
        key={`${date}-${((day.data ?? []) as any[]).map((e) => e.id + e.cash + e.upi + e.card + e.notes).join()}`}
        date={date}
        today={today}
        depts={depts}
        existing={existing}
        pcts={pcts}
        strip={strip}
        isAdmin={isAdmin}
      />
    </div>
  );
}
