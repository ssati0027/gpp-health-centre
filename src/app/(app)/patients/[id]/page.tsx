import Link from 'next/link';
import { Plus, Upload, Stethoscope, ScanLine, ReceiptIndianRupee, Save } from 'lucide-react';
import SubmitButton from '@/components/SubmitButton';
import { notFound } from 'next/navigation';
import { addVisit } from '@/app/actions';
import { getSession, DEPT_LABEL } from '@/lib/auth';
import { fmtDate, fmtDateTime, inr } from '@/lib/format';
import LiveReports from '@/components/LiveReports';

export const dynamic = 'force-dynamic';

export default async function PatientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const canSeeScans = isAdmin || profile.role === 'scan';

  const { data: patient } = await supabase.from('patients').select('*').eq('id', id).maybeSingle();
  if (!patient) notFound();

  const [visits, invoices, reports] = await Promise.all([
    isAdmin
      ? supabase.from('visits').select('*').eq('patient_id', id).order('visit_date', { ascending: false }).order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
    supabase
      .from('invoices')
      .select('id, invoice_no, department, total, status, created_at')
      .eq('patient_id', id)
      .order('created_at', { ascending: false })
      .limit(30),
    canSeeScans
      ? supabase
          .from('scan_reports')
          .select('id, title, created_at, reviewed')
          .eq('patient_id', id)
          .order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
  ]);

  return (
    <div className="space-y-5">
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-lg font-bold text-brand-700">
              {patient.name.trim().charAt(0).toUpperCase()}
            </span>
            <div>
            <h1 className="text-xl font-bold md:text-2xl">{patient.name}</h1>
            <div className="text-sm text-slate-500">
              {patient.uhid}
              {patient.age ? ` · ${patient.age} yrs` : ''}
              {patient.gender ? ` · ${patient.gender}` : ''}
              {patient.phone ? ` · ${patient.phone}` : ''}
            </div>
            {patient.address && <div className="mt-1 text-sm text-slate-600">{patient.address}</div>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/billing/new?patient=${patient.id}`} className="btn-primary">
              <Plus size={16} /> New bill
            </Link>
            {canSeeScans && (
              <Link href={`/reports?patient=${patient.id}`} className="btn-ghost">
                <Upload size={16} /> Scan report
              </Link>
            )}
          </div>
        </div>
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {isAdmin && (
        <section className="card space-y-4">
          <h2 className="flex items-center gap-2 font-semibold"><Stethoscope size={18} className="text-brand-600" /> Consultations</h2>
          <details className="rounded-lg border border-slate-200 p-3">
            <summary className="cursor-pointer text-sm font-medium text-brand-700">+ Add consultation note</summary>
            <form action={addVisit} className="mt-3 space-y-3">
              <input type="hidden" name="patient_id" value={patient.id} />
              <div>
                <label className="label">Complaints</label>
                <textarea name="complaint" rows={2} className="input" />
              </div>
              <div>
                <label className="label">Vitals / sugar / BP</label>
                <input name="vitals" className="input" placeholder="BP 130/80, FBS 120, PPBS 180, HbA1c 7.2" />
              </div>
              <div>
                <label className="label">Diagnosis</label>
                <textarea name="diagnosis" rows={2} className="input" />
              </div>
              <div>
                <label className="label">Prescription</label>
                <textarea name="prescription" rows={4} className="input" />
              </div>
              <div>
                <label className="label">Advice</label>
                <textarea name="advice" rows={2} className="input" />
              </div>
              <div>
                <label className="label">Follow-up date</label>
                <input type="date" name="follow_up_date" className="input md:w-60" />
              </div>
              <SubmitButton pendingText="Saving…"><Save size={16} /> Save note</SubmitButton>
            </form>
          </details>

          {!visits.data?.length && <p className="text-sm text-slate-500">No consultation notes yet.</p>}
          <div className="space-y-3">
            {visits.data?.map((v: any) => (
              <div key={v.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="mb-1 flex justify-between">
                  <span className="font-semibold">{fmtDate(v.visit_date)}</span>
                  {v.follow_up_date && <span className="text-slate-500">Follow-up {fmtDate(v.follow_up_date)}</span>}
                </div>
                {[
                  ['Complaints', v.complaint],
                  ['Vitals', v.vitals],
                  ['Diagnosis', v.diagnosis],
                  ['Prescription', v.prescription],
                  ['Advice', v.advice],
                ].map(
                  ([k, val]) =>
                    val && (
                      <div key={k} className="mt-1">
                        <span className="text-slate-500">{k}: </span>
                        <span className="whitespace-pre-wrap">{val}</span>
                      </div>
                    )
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {canSeeScans && (
        <section className="card">
          <h2 className="mb-2 flex items-center gap-2 font-semibold"><ScanLine size={18} className="text-brand-600" /> Scan reports</h2>
          {!reports.data?.length ? (
            <p className="text-sm text-slate-500">No scan reports for this patient.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {reports.data.map((r: any) => (
                <li key={r.id} className="flex justify-between py-2">
                  <span>{r.title}</span>
                  <span className="text-slate-500">{fmtDateTime(r.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-slate-400">Open files from the Scan reports page.</p>
        </section>
      )}

      <section className="card">
        <h2 className="mb-2 flex items-center gap-2 font-semibold"><ReceiptIndianRupee size={18} className="text-brand-600" /> Bills</h2>
        {!invoices.data?.length ? (
          <p className="text-sm text-slate-500">No bills yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {invoices.data.map((i: any) => (
              <li key={i.id}>
                <Link href={`/billing/${i.id}`} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    <span className="font-medium">{i.invoice_no}</span>{' '}
                    <span className="text-slate-500">
                      · {DEPT_LABEL[i.department]} · {fmtDate(i.created_at)}
                    </span>
                  </span>
                  <span className="font-semibold">
                    {inr(i.total)}
                    {i.status !== 'paid' && <span className="ml-2 text-xs text-amber-600">{i.status}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
