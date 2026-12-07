import Link from 'next/link';
import { Users, UserPlus, Search, ChevronRight } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { getSession } from '@/lib/auth';
import { cleanSearch } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function Patients({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { supabase } = await getSession();

  let query = supabase
    .from('patients')
    .select('id, uhid, name, phone, age, gender')
    .order('created_at', { ascending: false })
    .limit(50);
  const s = cleanSearch(q ?? '');
  if (s) query = query.or(`name.ilike.%${s}%,phone.ilike.%${s}%,uhid.ilike.%${s}%`);
  const { data: patients } = await query;

  return (
    <div className="space-y-4">
      <PageHeader icon={Users} title="Patients" subtitle="Search, register and open patient records">
        <Link href="/patients/new" className="btn-primary">
          <UserPlus size={16} /> New patient
        </Link>
      </PageHeader>

      <form className="flex gap-2">
        <div className="relative flex-1">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="Search name, phone or patient ID" className="input pl-10" />
        </div>
        <button className="btn-ghost">Search</button>
      </form>

      <div className="card divide-y divide-slate-100 !p-0">
        {!patients?.length && <p className="p-4 text-sm text-slate-500">No patients found.</p>}
        {patients?.map((p) => (
          <Link key={p.id} href={`/patients/${p.id}`} className="list-row">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                {p.name.trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
              <div className="truncate font-medium">{p.name}</div>
              <div className="text-xs text-slate-500">
                {p.uhid}
                {p.age ? ` · ${p.age} yrs` : ''}
                {p.gender ? ` · ${p.gender}` : ''}
              </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1 text-sm text-slate-600">
              {p.phone}
              <ChevronRight size={16} className="text-slate-300" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
