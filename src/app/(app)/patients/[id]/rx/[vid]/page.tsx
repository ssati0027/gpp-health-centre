import { notFound } from 'next/navigation';
import { Stethoscope } from 'lucide-react';
import { requireRole } from '@/lib/auth';
import { fmtDate } from '@/lib/format';
import { CLINIC } from '@/lib/clinic';
import { PageHeader } from '@/components/ui';
import PrintButton from '@/components/PrintButton';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Prescription' };

export default async function Rx({ params }: { params: Promise<{ id: string; vid: string }> }) {
  const { id, vid } = await params;
  const { supabase } = await requireRole(['admin']);
  const [{ data: p }, { data: v }] = await Promise.all([
    supabase.from('patients').select('*').eq('id', id).maybeSingle(),
    supabase.from('visits').select('*').eq('id', vid).eq('patient_id', id).maybeSingle(),
  ]);
  if (!p || !v) notFound();
  const lines = String(v.prescription ?? '').split('\n').filter((l) => l.trim());

  return (
    <div>
      <PageHeader
        crumbs={[{ label: 'Patients', href: '/patients' }, { label: p.name, href: `/patients/${p.id}?tab=consultations` }, { label: 'Prescription' }]}
        title="Prescription"
      >
        <PrintButton label="Print prescription" />
      </PageHeader>

      <article className="card mx-auto max-w-[760px] overflow-hidden print:max-w-none print:border-0 print:shadow-none">
        <header className="flex items-start justify-between gap-4 border-b-2 border-brand-600 p-6 md:p-8">
          <div>
            <div className="text-xl font-bold text-slate-900">{CLINIC.doctor}</div>
            <div className="text-sm font-medium text-brand-700">{CLINIC.qualifications}</div>
            <div className="text-[13px] text-slate-500">{CLINIC.title}</div>
          </div>
          <div className="flex items-start gap-2 text-right">
            <div>
              <div className="font-semibold text-slate-900">{CLINIC.name}</div>
              {CLINIC.address && <div className="max-w-[220px] text-xs text-slate-500">{CLINIC.address}</div>}
              {CLINIC.phone && <div className="text-xs text-slate-500">Ph: {CLINIC.phone}</div>}
              {CLINIC.timings && <div className="text-xs text-slate-500">{CLINIC.timings}</div>}
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Stethoscope size={20} />
            </span>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-x-6 gap-y-1 border-b border-slate-100 bg-slate-50/60 px-6 py-4 text-[13px] md:grid-cols-4 md:px-8">
          <div>
            <span className="text-slate-500">Patient: </span>
            <span className="font-semibold text-slate-900">{p.name}</span>
          </div>
          <div>
            <span className="text-slate-500">Age/Sex: </span>
            <span className="font-medium text-slate-900">{[p.age ? `${p.age}y` : null, p.gender?.[0]].filter(Boolean).join(' / ') || '—'}</span>
          </div>
          <div>
            <span className="text-slate-500">ID: </span>
            <span className="font-medium tabular text-slate-900">{p.uhid}</span>
          </div>
          <div className="md:text-right">
            <span className="text-slate-500">Date: </span>
            <span className="font-medium text-slate-900">{fmtDate(v.visit_date)}</span>
          </div>
        </section>

        <div className="space-y-5 p-6 md:p-8">
          {(v.complaint || v.vitals || v.diagnosis) && (
            <div className="grid gap-4 text-[13px] sm:grid-cols-3">
              {v.complaint && (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Complaints</div>
                  <div className="mt-1 text-slate-800">{v.complaint}</div>
                </div>
              )}
              {v.vitals && (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Vitals</div>
                  <div className="mt-1 tabular text-slate-800">{v.vitals}</div>
                </div>
              )}
              {v.diagnosis && (
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Diagnosis</div>
                  <div className="mt-1 font-semibold text-slate-900">{v.diagnosis}</div>
                </div>
              )}
            </div>
          )}

          <div>
            <div className="font-serif text-3xl font-bold italic text-brand-700">℞</div>
            <ol className="mt-3 space-y-3">
              {lines.map((l, i) => (
                <li key={i} className="flex gap-3 border-b border-dashed border-slate-200 pb-3 text-[15px] text-slate-900">
                  <span className="w-5 shrink-0 tabular text-slate-400">{i + 1}.</span>
                  <span className="font-medium">{l}</span>
                </li>
              ))}
            </ol>
          </div>

          {v.advice && (
            <div className="text-[13px]">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Advice</div>
              <div className="mt-1 text-slate-800">{v.advice}</div>
            </div>
          )}
          {v.follow_up_date && (
            <div className="inline-block rounded-lg bg-brand-50 px-3 py-2 text-[13px] font-medium text-brand-800">
              Next visit: {fmtDate(v.follow_up_date)}
            </div>
          )}
        </div>

        <footer className="flex items-end justify-between px-6 pb-8 pt-10 text-xs text-slate-400 md:px-8">
          <span>{CLINIC.name}</span>
          <div className="text-center">
            <div className="mb-1 h-10 w-44 border-b border-slate-300" />
            <span className="text-slate-600">{CLINIC.doctor}</span>
          </div>
        </footer>
      </article>
    </div>
  );
}
