import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import LiveReports from '@/components/LiveReports';
import UploadReport from '@/components/UploadReport';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Scan reports' };

export default async function Reports({ searchParams }: { searchParams: Promise<{ patient?: string; filter?: string }> }) {
  const { patient, filter } = await searchParams;
  const { supabase, profile } = await requireRole(['admin', 'scan']);
  const isAdmin = profile.role === 'admin';
  const onlyNew = filter === 'new';

  let initial = null;
  if (patient) {
    const { data } = await supabase.from('patients').select('id, name, uhid, phone').eq('id', patient).maybeSingle();
    initial = data;
  }

  return (
    <div>
      <PageHeader
        title="Scan reports"
        subtitle={isAdmin ? 'Reports uploaded by the scan centre appear here the moment they are saved.' : 'Upload reports for the doctor. They appear on the doctor’s screen instantly.'}
      />
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <section className="card overflow-hidden lg:col-span-3">
          <div className="card-head">
            <div className="flex items-center gap-2">
              <span className="card-title">{onlyNew ? 'Awaiting review' : 'All reports'}</span>
              <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live
              </span>
            </div>
            {isAdmin && (
              <div className="seg">
                <Link href="/reports" className={!onlyNew ? 'on' : ''}>
                  All
                </Link>
                <Link href="/reports?filter=new" className={onlyNew ? 'on' : ''}>
                  Not reviewed
                </Link>
              </div>
            )}
          </div>
          <LiveReports limit={100} canReview={isAdmin} onlyNew={onlyNew} />
        </section>

        <section className="card lg:sticky lg:top-20 lg:col-span-2">
          <div className="card-head">
            <div>
              <div className="card-title">Upload a report</div>
              <div className="card-sub">Attach it to the patient’s record</div>
            </div>
          </div>
          <div className="p-5">
            <UploadReport initialPatient={initial as any} />
          </div>
        </section>
      </div>
    </div>
  );
}
