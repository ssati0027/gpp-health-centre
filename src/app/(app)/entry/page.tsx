import { AlertTriangle } from 'lucide-react';
import { getSession, deptForRole, DEPT_LABEL } from '@/lib/auth';
import { istToday, addDays, isClosed } from '@/lib/format';
import { PageHeader } from '@/components/ui';
import EntryForm, { type StripDay, type ScanType, type EntryLog } from '@/components/EntryForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Daily income' };

export default async function Entry({ searchParams }: { searchParams: Promise<{ date?: string; mode?: string; dept?: string }> }) {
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
  const initialDept = sp.dept && depts.includes(sp.dept) ? sp.dept : 'all';
  const stripLen = isAdmin ? 14 : 4;
  const from = addDays(today, -(stripLen - 1));

  const wantScan = depts.includes('scan');
  const [day, recent, deps, types, items, logsRes] = await Promise.all([
    supabase.from('daily_entries').select('id, department, cash, upi, card, notes, clinic_share_pct').eq('entry_date', date),
    supabase.from('daily_entries').select('entry_date, department, total, notes').gte('entry_date', from).lte('entry_date', today),
    supabase.from('departments').select('code, default_clinic_share_pct'),
    wantScan ? supabase.from('scan_types').select('id, name, clinic_share_pct, active, sort_order').order('sort_order') : Promise.resolve({ data: [] as any[], error: null }),
    wantScan ? supabase.from('daily_scan_items').select('scan_type_id, scans, amount, clinic_share_pct').eq('entry_date', date) : Promise.resolve({ data: [] as any[], error: null }),
    supabase
      .from('daily_entry_logs')
      .select('id, department, cash, upi, card, total, scan_items, notes, created_by_name, created_at')
      .eq('entry_date', date)
      .order('created_at', { ascending: false }),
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

  const incrementalReady = !logsRes.error;
  const logs = ((logsRes.error ? [] : logsRes.data ?? []) as EntryLog[]);
  const initialMode: 'add' | 'edit' = !incrementalReady || sp.mode === 'edit' ? 'edit' : 'add';

  const existing = Object.fromEntries(((day.data ?? []) as any[]).map((e) => [e.department, e]));
  const pcts = Object.fromEntries(((deps.data ?? []) as any[]).map((d) => [d.code, Number(d.default_clinic_share_pct)]));
  const rows = (recent.data ?? []) as any[];
  // scan types: the active ones, plus any hidden type that already has figures on this day
  const itemRows = (items.error ? [] : items.data ?? []) as any[];
  const scanItems = Object.fromEntries(itemRows.map((i) => [i.scan_type_id, { scans: Number(i.scans), amount: Number(i.amount), clinic_share_pct: Number(i.clinic_share_pct) }]));
  const scanTypes: ScanType[] = ((types.error ? [] : types.data ?? []) as any[])
    .filter((t) => t.active || scanItems[t.id])
    .map((t) => ({ id: t.id, name: t.name, pct: t.clinic_share_pct == null ? null : Number(t.clinic_share_pct), active: t.active }));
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
            ? 'Add each patient’s collection as you go, or switch to Edit totals to adjust the whole day.'
            : `Add each ${DEPT_LABEL[own ?? 'clinic'].toLowerCase()} collection as you go, or edit today’s total.`
        }
      />
      {!incrementalReady && (
        <div className="card card-pad mb-4 flex items-start gap-3 border-amber-200 bg-amber-50 text-sm text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            To add income incrementally throughout the day, run <code className="font-mono">supabase/008_incremental_updates.sql</code> in the Supabase SQL Editor, then refresh.
          </div>
        </div>
      )}
      <EntryForm
        key={`${date}-${initialMode}-${((day.data ?? []) as any[]).map((e) => e.id + e.cash + e.upi + e.card + e.notes).join()}-${itemRows.map((i) => i.scan_type_id + i.scans + i.amount).join()}-${logs.map((l) => l.id).join()}`}
        date={date}
        today={today}
        depts={depts}
        existing={existing}
        pcts={pcts}
        strip={strip}
        isAdmin={isAdmin}
        scanTypes={scanTypes}
        scanItems={scanItems}
        logs={logs}
        initialMode={initialMode}
        initialDept={initialDept}
        incrementalReady={incrementalReady}
      />
    </div>
  );
}
