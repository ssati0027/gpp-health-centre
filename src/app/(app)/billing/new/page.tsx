import Link from 'next/link';
import { ReceiptIndianRupee } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import InvoiceForm from '@/components/InvoiceForm';
import { getSession, deptForRole } from '@/lib/auth';
import { cleanSearch } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function NewBill({ searchParams }: { searchParams: Promise<{ patient?: string; q?: string }> }) {
  const { patient: patientId, q } = await searchParams;
  const { supabase, profile } = await getSession();

  if (!patientId) {
    let query = supabase
      .from('patients')
      .select('id, uhid, name, phone')
      .order('created_at', { ascending: false })
      .limit(15);
    const s = cleanSearch(q ?? '');
    if (s) query = query.or(`name.ilike.%${s}%,phone.ilike.%${s}%,uhid.ilike.%${s}%`);
    const { data: patients } = await query;
    return (
      <div className="max-w-xl space-y-4">
        <PageHeader icon={ReceiptIndianRupee} title="New bill" subtitle="Step 1: choose the patient" />
        <form className="flex gap-2">
          <input name="q" defaultValue={q} className="input" placeholder="Search name, phone or patient ID" />
          <button className="btn-ghost">Search</button>
        </form>
        <div className="card divide-y divide-slate-100 !p-0">
          {!patients?.length && <p className="p-4 text-sm text-slate-500">No patients found.</p>}
          {patients?.map((p) => (
            <Link key={p.id} href={`/billing/new?patient=${p.id}`} className="list-row">
              <span className="font-medium">{p.name}</span>
              <span className="text-xs text-slate-500">
                {p.uhid} {p.phone ? `· ${p.phone}` : ''}
              </span>
            </Link>
          ))}
        </div>
        <Link href="/patients/new" className="inline-block text-sm text-brand-700 underline">
          New patient? Register first
        </Link>
      </div>
    );
  }

  const [{ data: patient }, { data: services }] = await Promise.all([
    supabase.from('patients').select('id, name, uhid').eq('id', patientId).maybeSingle(),
    supabase.from('services').select('id, department, name, price').eq('active', true).order('name'),
  ]);
  if (!patient) return <p>Patient not found.</p>;

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader icon={ReceiptIndianRupee} title="New bill" subtitle="Step 2: add items and save" />
      <InvoiceForm
        patient={patient}
        fixedDept={deptForRole(profile.role)}
        services={(services ?? []).map((s: any) => ({ ...s, price: Number(s.price) }))}
      />
    </div>
  );
}
