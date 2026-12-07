import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClipboardList, Plus, Upload, Phone, MapPin, Printer, CalendarClock, Stethoscope, ReceiptText, ScanLine, FileText, ImageIcon } from 'lucide-react';
import { addVisit, updatePatient } from '@/app/actions';
import { getSession } from '@/lib/auth';
import { fmtDate, fmtDateTime, inr, inr0, istToday } from '@/lib/format';
import { PageHeader, Avatar, Badge, StatusBadge, DeptBadge, Empty } from '@/components/ui';
import { RowLink } from '@/components/client-ui';
import { EditPatientButton, ConsultationButton } from '@/components/PatientModals';
import { PrescriptionList, UploadPrescriptionButton } from '@/components/Prescriptions';

export const dynamic = 'force-dynamic';

export default async function PatientPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab: tabParam } = await searchParams;
  const { supabase, profile } = await getSession();
  const isAdmin = profile.role === 'admin';
  const canSeeScans = isAdmin || profile.role === 'scan';
  const canSeeRx = ['admin', 'staff', 'pharmacy'].includes(profile.role);
  const canUploadRx = isAdmin || profile.role === 'staff';

  const [{ data: patient }, visits, invoices, reports] = await Promise.all([
    supabase.from('patients').select('*').eq('id', id).maybeSingle(),
    isAdmin
      ? supabase.from('visits').select('*').eq('patient_id', id).order('visit_date', { ascending: false }).order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
    supabase
      .from('invoices')
      .select('id, invoice_no, department, total, status, payment_mode, created_at')
      .eq('patient_id', id)
      .order('created_at', { ascending: false })
      .limit(50),
    canSeeScans
      ? supabase.from('scan_reports').select('id, title, notes, content_type, created_at, reviewed').eq('patient_id', id).order('created_at', { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
  ]);
  if (!patient) notFound();

  const v = (visits.data ?? []) as any[];
  const bills = (invoices.data ?? []) as any[];
  const reps = (reports.data ?? []) as any[];
  const billed = bills.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + Number(b.total), 0);
  const due = bills.filter((b) => b.status === 'pending').reduce((s, b) => s + Number(b.total), 0);
  const nextFollow = v.map((x) => x.follow_up_date).filter((d) => d && d >= istToday()).sort()[0];

  const tabs = [
    ...(isAdmin ? [{ k: 'consultations', l: 'Consultations', n: v.length, i: Stethoscope }] : []),
    ...(canSeeRx ? [{ k: 'prescriptions', l: 'Prescriptions', n: null as number | null, i: ClipboardList }] : []),
    { k: 'bills', l: 'Bills', n: bills.length, i: ReceiptText },
    ...(canSeeScans ? [{ k: 'reports', l: 'Scan reports', n: reps.length, i: ScanLine }] : []),
  ];
  const tab = tabs.find((t) => t.k === tabParam)?.k ?? tabs[0].k;

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Patients', href: '/patients' }, { label: patient.name }]} />

      {/* Profile header */}
      <section className="card overflow-hidden">
        <div className="flex flex-col gap-5 p-5 md:p-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-4">
            <Avatar name={patient.name} size={56} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900 md:text-2xl">{patient.name}</h1>
                <Badge tone="gray">{patient.uhid}</Badge>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-slate-500">
                {(patient.age || patient.gender) && <span>{[patient.age ? `${patient.age} yrs` : null, patient.gender].filter(Boolean).join(' · ')}</span>}
                {patient.phone && (
                  <a href={`tel:${patient.phone}`} className="inline-flex items-center gap-1 hover:text-slate-900">
                    <Phone size={13} /> {patient.phone}
                  </a>
                )}
                {patient.address && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} /> {patient.address}
                  </span>
                )}
                <span>Registered {fmtDate(patient.created_at)}</span>
              </div>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <EditPatientButton patient={patient} action={updatePatient} />
            {canUploadRx && <UploadPrescriptionButton patientId={patient.id} className="btn-ghost" label="Prescription" />}
            {canSeeScans && (
              <Link href={`/reports?patient=${patient.id}`} className="btn-ghost">
                <Upload size={15} /> Scan report
              </Link>
            )}
            <Link href={`/billing/new?patient=${patient.id}`} className={isAdmin ? 'btn-ghost' : 'btn-primary'}>
              <ReceiptText size={15} /> New bill
            </Link>
            {isAdmin && <ConsultationButton patientId={patient.id} action={addVisit} label="Consultation" />}
          </div>
        </div>
        <dl className="grid grid-cols-2 border-t border-slate-100 bg-slate-50/50 md:grid-cols-4 [&>div]:border-slate-100 [&>div]:px-5 [&>div]:py-3.5 max-md:[&>div:nth-child(odd)]:border-r md:[&>div:not(:last-child)]:border-r max-md:[&>div:nth-child(-n+2)]:border-b">
          <div>
            <dt className="text-xs text-slate-500">{isAdmin ? 'Consultations' : 'Bills'}</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular text-slate-900">{isAdmin ? v.length : bills.length}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Total billed</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular text-slate-900">{inr0(billed)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Outstanding</dt>
            <dd className={`mt-0.5 text-lg font-semibold tabular ${due > 0 ? 'text-amber-600' : 'text-slate-900'}`}>{inr0(due)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{isAdmin ? 'Next follow-up' : 'Last visit'}</dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">
              {isAdmin ? (nextFollow ? fmtDate(nextFollow) : '—') : bills[0] ? fmtDate(bills[0].created_at) : '—'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Tabs */}
      <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((t) => (
          <Link
            key={t.k}
            href={`/patients/${patient.id}?tab=${t.k}`}
            scroll={false}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition ${
              tab === t.k ? 'border-brand-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <t.i size={16} className={tab === t.k ? 'text-brand-600' : ''} />
            {t.l}
            {t.n != null && (
              <span className={`rounded-full px-1.5 text-xs tabular ${tab === t.k ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>{t.n}</span>
            )}
          </Link>
        ))}
      </nav>

      <div className="mt-5">
        {tab === 'consultations' && (
          <div className="space-y-4">
            {!v.length ? (
              <div className="card">
                <Empty icon={Stethoscope} title="No consultations yet" text="Record complaints, vitals, diagnosis and prescription for this patient." action={<ConsultationButton patientId={patient.id} action={addVisit} />} />
              </div>
            ) : (
              <ol className="relative space-y-4 border-l border-slate-200 pl-5 md:ml-2 md:pl-7">
                {v.map((x, i) => (
                  <li key={x.id} className="relative">
                    <span className={`absolute -left-[27px] top-5 h-3 w-3 rounded-full ring-4 ring-[#f6f7f9] md:-left-[35px] ${i === 0 ? 'bg-brand-600' : 'bg-slate-300'}`} />
                    <article className="card overflow-hidden">
                      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{fmtDate(x.visit_date)}</span>
                          {i === 0 && <Badge tone="teal">Latest</Badge>}
                        </div>
                        <div className="flex items-center gap-2">
                          {x.follow_up_date && (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                              <CalendarClock size={13} /> Follow-up {fmtDate(x.follow_up_date)}
                            </span>
                          )}
                          {x.prescription && (
                            <Link href={`/patients/${patient.id}/rx/${x.id}`} className="btn-ghost btn-sm">
                              <Printer size={14} /> Print Rx
                            </Link>
                          )}
                        </div>
                      </header>
                      <div className="grid gap-5 p-5 md:grid-cols-2">
                        <div className="space-y-4">
                          {x.complaint && <Field k="Complaints" v={x.complaint} />}
                          {x.vitals && (
                            <div>
                              <dt className="text-xs font-medium text-slate-500">Vitals</dt>
                              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                                {String(x.vitals)
                                  .split(/[,;]+/)
                                  .map((s: string) => s.trim())
                                  .filter(Boolean)
                                  .map((s: string) => (
                                    <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-[13px] tabular text-slate-700">
                                      {s}
                                    </span>
                                  ))}
                              </dd>
                            </div>
                          )}
                          {x.diagnosis && (
                            <div>
                              <dt className="text-xs font-medium text-slate-500">Diagnosis</dt>
                              <dd className="mt-1 text-sm font-semibold text-slate-900">{x.diagnosis}</dd>
                            </div>
                          )}
                          {x.advice && <Field k="Advice" v={x.advice} />}
                        </div>
                        {x.prescription && (
                          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                            <div className="mb-2 font-serif text-xl font-bold italic text-brand-700">℞</div>
                            <ul className="space-y-1.5">
                              {String(x.prescription)
                                .split('\n')
                                .filter((l: string) => l.trim())
                                .map((l: string, j: number) => (
                                  <li key={j} className="flex gap-2 text-[13px] leading-relaxed text-slate-800">
                                    <span className="tabular text-slate-400">{j + 1}.</span>
                                    {l}
                                  </li>
                                ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </article>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}

        {tab === 'prescriptions' && (
          <div className="card overflow-hidden">
            <PrescriptionList patientId={patient.id} canUpload={canUploadRx} canDelete={isAdmin} />
          </div>
        )}

        {tab === 'bills' && (
          <div className="card overflow-hidden">
            {!bills.length ? (
              <Empty
                icon={ReceiptText}
                title="No bills yet"
                action={
                  <Link href={`/billing/new?patient=${patient.id}`} className="btn-primary btn-sm">
                    <Plus size={15} /> New bill
                  </Link>
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Bill</th>
                      <th className="max-sm:hidden">Department</th>
                      <th>Status</th>
                      <th className="num">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.map((b) => (
                      <RowLink key={b.id} href={`/billing/${b.id}`}>
                        <td>
                          <div className="font-medium tabular text-slate-900">{b.invoice_no}</div>
                          <div className="text-xs text-slate-500">{fmtDateTime(b.created_at)}</div>
                        </td>
                        <td className="max-sm:hidden">
                          <DeptBadge dept={b.department} />
                        </td>
                        <td>
                          <StatusBadge status={b.status} />
                        </td>
                        <td className={`num font-medium ${b.status === 'cancelled' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{inr(b.total)}</td>
                      </RowLink>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'reports' && (
          <div className="card overflow-hidden">
            {!reps.length ? (
              <Empty
                icon={ScanLine}
                title="No scan reports"
                action={
                  <Link href={`/reports?patient=${patient.id}`} className="btn-primary btn-sm">
                    <Upload size={15} /> Upload report
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {reps.map((r) => {
                  const img = r.content_type?.startsWith('image/');
                  const Icon = img ? ImageIcon : FileText;
                  return (
                    <li key={r.id} className="flex items-center gap-3 px-5 py-3.5">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${img ? 'bg-violet-50 text-violet-600' : 'bg-red-50 text-red-600'}`}>
                        <Icon size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900">{r.title}</div>
                        <div className="text-xs text-slate-500">
                          {fmtDateTime(r.created_at)}
                          {r.notes ? ` · ${r.notes}` : ''}
                        </div>
                      </div>
                      {isAdmin && (r.reviewed ? <Badge tone="green">Reviewed</Badge> : <Badge tone="amber" dot>New</Badge>)}
                    </li>
                  );
                })}
                <li className="px-5 py-3 text-xs text-slate-500">
                  Open files from{' '}
                  <Link href="/reports" className="font-medium text-brand-700 hover:underline">
                    Scan reports
                  </Link>
                  .
                </li>
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{k}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{v}</dd>
    </div>
  );
}
