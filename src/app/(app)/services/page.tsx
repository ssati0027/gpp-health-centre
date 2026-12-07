import { Info } from 'lucide-react';
import { setDeptShare, reapplyShare } from '@/app/actions';
import { requireRole, DEPT_LABEL } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import { DefaultShareButton, ReapplyShareButton } from '@/components/AdminModals';
import { DEPT_COLOR } from '@/lib/colors';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Share settings' };

export default async function ShareSettings() {
  const { supabase } = await requireRole(['admin']);
  const { data: depts } = await supabase.from('departments').select('*');
  const pctOf = (code: string) => Number((depts ?? []).find((d: any) => d.code === code)?.default_clinic_share_pct ?? 0);

  return (
    <div className="max-w-4xl">
      <PageHeader title="Share settings" subtitle="How much of each partner’s daily income belongs to the clinic." />

      <div className="grid gap-4 md:grid-cols-2">
        {(['pharmacy', 'scan'] as const).map((code) => {
          const pct = pctOf(code);
          return (
            <section key={code} className="card card-pad">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-[13px] font-medium text-slate-500">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DEPT_COLOR[code] }} />
                  {DEPT_LABEL[code]}
                </div>
                <DefaultShareButton code={code} pct={pct} action={setDeptShare} />
              </div>
              <div className="mt-2 text-3xl font-semibold tabular tracking-tight text-slate-900">{pct}%</div>
              <div className="mt-1 text-xs text-slate-500">to the clinic</div>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-xs">
                <span className="text-brand-700">Clinic {pct}%</span>
                <span className="text-slate-500">
                  {DEPT_LABEL[code]} keeps {100 - pct}%
                </span>
              </div>
              <p className="mt-4 text-[13px] leading-relaxed text-slate-500">
                Out of every ₹1,000 the {DEPT_LABEL[code].toLowerCase()} collects, ₹{(pct * 10).toLocaleString('en-IN')} is owed to the clinic.
              </p>
              <div className="mt-3 border-t border-slate-100 pt-3">
                <ReapplyShareButton code={code} pct={pct} action={reapplyShare} />
              </div>
            </section>
          );
        })}
      </div>

      <div className="card card-pad mt-4 flex items-start gap-3 text-[13px] text-slate-600">
        <Info size={17} className="mt-0.5 shrink-0 text-slate-400" />
        <div>
          The clinic’s own income is always 100% the clinic’s. When the % changes, days already entered keep the % they were saved with, so past
          reports don’t change by surprise. Use “Apply to past days” to recalculate them on purpose.
        </div>
      </div>
    </div>
  );
}
