import { Info, ScanLine, EyeOff, Eye } from 'lucide-react';
import { setDeptShare, reapplyShare, saveScanType, toggleScanType } from '@/app/actions';
import { requireRole, DEPT_LABEL } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import { DefaultShareButton, ReapplyShareButton, ScanTypeButton } from '@/components/AdminModals';
import ConfirmAction from '@/components/ConfirmAction';
import { Badge } from '@/components/ui';
import { DEPT_COLOR } from '@/lib/colors';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Share settings' };

export default async function ShareSettings() {
  const { supabase } = await requireRole(['admin']);
  const [{ data: depts }, types] = await Promise.all([
    supabase.from('departments').select('*'),
    supabase.from('scan_types').select('id, name, clinic_share_pct, active, sort_order').order('sort_order'),
  ]);
  const scanTypes = (types.data ?? []) as any[];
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
              {code === 'scan' && scanTypes.some((t) => t.clinic_share_pct != null) && (
                <p className="mt-2 text-xs text-slate-500">Scan types with their own % (below) use that instead.</p>
              )}
              <div className="mt-3 border-t border-slate-100 pt-3">
                <ReapplyShareButton code={code} pct={pct} action={reapplyShare} />
              </div>
            </section>
          );
        })}
      </div>

      <section className="card mt-4 overflow-hidden">
        <div className="card-head">
          <div>
            <div className="flex items-center gap-2 card-title">
              <ScanLine size={16} className="text-slate-400" /> Scan types
            </div>
            <div className="card-sub">The scan centre enters the number of scans and amount for each. Each type can have its own clinic %.</div>
          </div>
          {!types.error && <ScanTypeButton defaultPct={pctOf('scan')} action={saveScanType} />}
        </div>
        {types.error ? (
          <div className="flex items-start gap-3 bg-amber-50 px-5 py-4 text-sm text-amber-900">
            <Info size={17} className="mt-0.5 shrink-0" />
            <div>
              To use scan types, run <code className="font-mono">supabase/007_scan_types.sql</code> in the Supabase SQL Editor, then refresh.
            </div>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Scan type</th>
                <th className="num">Clinic share</th>
                <th className="max-sm:hidden">Status</th>
                <th className="w-px" />
              </tr>
            </thead>
            <tbody>
              {scanTypes.map((t) => (
                <tr key={t.id} className={t.active ? '' : 'bg-slate-50/60'}>
                  <td className={`font-medium ${t.active ? 'text-slate-900' : 'text-slate-400'}`}>{t.name}</td>
                  <td className="num">
                    {t.clinic_share_pct != null ? (
                      <span className="font-medium text-slate-900">{Number(t.clinic_share_pct)}%</span>
                    ) : (
                      <span className="text-slate-500">
                        {pctOf('scan')}% <span className="text-xs text-slate-400">default</span>
                      </span>
                    )}
                  </td>
                  <td className="max-sm:hidden">{t.active ? <Badge tone="green" dot>In use</Badge> : <Badge tone="gray" dot>Hidden</Badge>}</td>
                  <td>
                    <div className="flex justify-end gap-1.5">
                      <ScanTypeButton t={t} defaultPct={pctOf('scan')} action={saveScanType} />
                      <ConfirmAction
                        action={toggleScanType}
                        fields={{ id: t.id, active: t.active ? 'false' : 'true' }}
                        label={t.active ? 'Hide' : 'Show'}
                        icon={t.active ? <EyeOff size={13} /> : <Eye size={13} />}
                        title={t.active ? `Hide ${t.name}?` : `Show ${t.name} again?`}
                        text={t.active ? 'It disappears from Daily income. Figures already entered stay in reports.' : 'It appears again in Daily income for the scan centre.'}
                        confirmLabel={t.active ? 'Hide' : 'Show'}
                        className="btn-ghost btn-sm"
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {!scanTypes.length && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                    No scan types yet. Add the scans your centre does.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </section>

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
