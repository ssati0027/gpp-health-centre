import Link from 'next/link';
import { Search, UserPlus, ChevronRight, Users } from 'lucide-react';
import InvoiceForm from '@/components/InvoiceForm';
import { getSession, deptForRole } from '@/lib/auth';
import { cleanSearch } from '@/lib/format';
import { PageHeader, Avatar, Empty } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'New bill' };

export default async function NewBill({ searchParams }: { searchParams: Promise<{ patient?: string; q?: string }> }) {
  const { patient: patientId, q } = await searchParams;
  const { supabase, profile } = await getSession();

  if (!patientId) {
    let query = supabase.from('patients').select('id, uhid, name, phone, age, gender').order('created_at', { ascending: false }).limit(12);
    const s = cleanSearch(q ?? '');
    if (s) query = query.or(`name.ilike.%${s}%,phone.ilike.%${s}%,uhid.ilike.%${s}%`);
    const { data: patients } = await query;
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader crumbs={[{ label: 'Billing', href: '/billing' }, { label: 'New bill' }]} title="Who is this bill for?" subtitle="Find the patient, or register them first." />
        <div className="card overflow-hidden">
          <form className="flex gap-2 border-b border-slate-100 p-4">
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input name="q" defaultValue={q} autoFocus className="input pl-9" placeholder="Name, phone or patient ID" />
            </div>
            <button className="btn-ghost">Search</button>
          </form>
          <div className="px-5 pb-1 pt-3 text-xs font-medium text-slate-500">{q ? 'Results' : 'Recently registered'}</div>
          {!patients?.length ? (
            <Empty
              icon={Users}
              title="No matching patient"
              text="Check the spelling or phone number, or register a new patient."
              action={
                <Link href="/patients/new?next=bill" className="btn-primary btn-sm">
                  <UserPlus size={15} /> Register patient
                </Link>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100 pb-1">
              {patients.map((p: any) => (
                <li key={p.id}>
                  <Link href={`/billing/new?patient=${p.id}`} className="group flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
                    <Avatar name={p.name} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900">{p.name}</div>
                      <div className="text-xs text-slate-500">
                        {p.uhid}
                        {p.age ? ` · ${p.age} yrs` : ''}
                        {p.gender ? ` · ${p.gender}` : ''}
                      </div>
                    </div>
                    <span className="text-sm tabular text-slate-500 max-sm:hidden">{p.phone}</span>
                    <ChevronRight size={16} className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3">
            <Link href="/patients/new?next=bill" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800">
              <UserPlus size={15} /> New patient? Register and bill
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [{ data: patient }, { data: services }] = await Promise.all([
    supabase.from('patients').select('id, name, uhid, phone, age, gender').eq('id', patientId).maybeSingle(),
    supabase.from('services').select('id, department, name, price').eq('active', true).order('name'),
  ]);
  if (!patient) return <Empty icon={Users} title="Patient not found" action={<Link href="/billing/new" className="btn-ghost btn-sm">Choose another</Link>} />;

  return (
    <div>
      <PageHeader crumbs={[{ label: 'Billing', href: '/billing' }, { label: 'New bill' }]} title="New bill" />
      <InvoiceForm
        patient={patient}
        fixedDept={deptForRole(profile.role)}
        services={(services ?? []).map((s: any) => ({ ...s, price: Number(s.price) }))}
      />
    </div>
  );
}
