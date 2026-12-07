import Link from 'next/link';
import { UserPlus, Search, Users, ReceiptText } from 'lucide-react';
import { getSession } from '@/lib/auth';
import { cleanSearch, fmtDate } from '@/lib/format';
import { PageHeader, Avatar, Empty, Pager, PAGE_SIZE } from '@/components/ui';
import { RowLink } from '@/components/client-ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Patients' };

export default async function Patients({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await getSession();
  const q = cleanSearch(sp.q ?? '');
  const page = Math.max(1, Number(sp.page) || 1);

  let query = supabase
    .from('patients')
    .select('id, uhid, name, phone, age, gender, created_at')
    .order('created_at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  if (q) query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%,uhid.ilike.%${q}%`);
  const { data } = await query;
  const rows = (data ?? []) as any[];
  const shown = rows.slice(0, PAGE_SIZE);

  return (
    <div>
      <PageHeader title="Patients" subtitle="Everyone registered at the centre. Search by name, phone number or patient ID.">
        <Link href="/patients/new" className="btn-primary">
          <UserPlus size={16} /> Register patient
        </Link>
      </PageHeader>

      <div className="card overflow-hidden">
        <form className="flex gap-2 border-b border-slate-100 p-4 md:px-5">
          <div className="relative max-w-md flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input name="q" defaultValue={q} placeholder="Search name, phone or patient ID" className="input pl-9" />
          </div>
          <button className="btn-ghost">Search</button>
          {q && (
            <Link href="/patients" className="btn-subtle">
              Clear
            </Link>
          )}
        </form>

        {!shown.length ? (
          <Empty
            icon={Users}
            title={q ? `No patients match “${q}”` : 'No patients yet'}
            text={q ? 'Check the spelling or try the phone number.' : 'Register your first patient to get started.'}
            action={
              <Link href="/patients/new" className="btn-primary btn-sm">
                <UserPlus size={15} /> Register patient
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Patient</th>
                  <th className="max-sm:hidden">Age / Sex</th>
                  <th className="max-md:hidden">Phone</th>
                  <th className="max-lg:hidden">Registered</th>
                  <th className="w-px" />
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <RowLink key={p.id} href={`/patients/${p.id}`}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={p.name} size={34} />
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-900">{p.name}</div>
                          <div className="text-xs tabular text-slate-500">
                            {p.uhid}
                            <span className="md:hidden">{p.phone ? ` · ${p.phone}` : ''}</span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="max-sm:hidden text-slate-600">
                      {[p.age ? `${p.age} yrs` : null, p.gender].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="max-md:hidden tabular text-slate-600">{p.phone || '—'}</td>
                    <td className="max-lg:hidden text-slate-500">{fmtDate(p.created_at)}</td>
                    <td className="text-right">
                      <Link href={`/billing/new?patient=${p.id}`} className="btn-ghost btn-sm">
                        <ReceiptText size={14} /> Bill
                      </Link>
                    </td>
                  </RowLink>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager
          page={page}
          hasNext={rows.length > PAGE_SIZE}
          shown={shown.length}
          hrefFor={(p) => `/patients?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`}
        />
      </div>
    </div>
  );
}
