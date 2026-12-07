import { requireRole } from '@/lib/auth';
import LiveReports from '@/components/LiveReports';
import UploadReport from '@/components/UploadReport';

export const dynamic = 'force-dynamic';

export default async function Reports({ searchParams }: { searchParams: Promise<{ patient?: string }> }) {
  const { patient } = await searchParams;
  const { supabase, profile } = await requireRole(['admin', 'scan']);

  let initial = null;
  if (patient) {
    const { data } = await supabase.from('patients').select('id, name, uhid, phone').eq('id', patient).maybeSingle();
    initial = data;
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold md:text-2xl">Scan reports</h1>
      <section className="card">
        <h2 className="mb-3 font-semibold">Upload a report</h2>
        <UploadReport initialPatient={initial as any} />
      </section>
      <section className="card">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="font-semibold">All reports</h2>
          <span className="badge bg-emerald-100 text-emerald-700">live</span>
        </div>
        <LiveReports limit={100} canReview={profile.role === 'admin'} />
      </section>
    </div>
  );
}
