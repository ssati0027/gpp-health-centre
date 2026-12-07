import Link from 'next/link';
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
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold md:text-2xl">Patients</h1>
        <Link href="/patients/new" className="btn-primary">
          + New patient
        </Link>
      </div>

      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder="Search name, phone or patient ID" className="input" />
        <button className="btn-ghost">Search</button>
      </form>

      <div className="card divide-y divide-slate-100 !p-0">
        {!patients?.length && <p className="p-4 text-sm text-slate-500">No patients found.</p>}
        {patients?.map((p) => (
          <Link key={p.id} href={`/patients/${p.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50">
            <div className="min-w-0">
              <div className="truncate font-medium">{p.name}</div>
              <div className="text-xs text-slate-500">
                {p.uhid}
                {p.age ? ` · ${p.age} yrs` : ''}
                {p.gender ? ` · ${p.gender}` : ''}
              </div>
            </div>
            <div className="shrink-0 text-sm text-slate-600">{p.phone}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
