import Link from 'next/link';
import { Tags, Percent } from 'lucide-react';
import { createService, setDeptShare, updateService } from '@/app/actions';
import { requireRole, DEPT_LABEL } from '@/lib/auth';
import { inr } from '@/lib/format';
import { PageHeader, Badge, Empty } from '@/components/ui';
import { AddServiceButton, EditServiceButton, DefaultShareButton } from '@/components/AdminModals';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Services & share' };

export default async function Services({ searchParams }: { searchParams: Promise<{ dept?: string }> }) {
  const sp = await searchParams;
  const dept = sp.dept && DEPT_LABEL[sp.dept] ? sp.dept : 'clinic';
  const { supabase } = await requireRole(['admin']);
  const [{ data: depts }, { data: services }] = await Promise.all([
    supabase.from('departments').select('*').order('code'),
    supabase.from('services').select('*').order('name'),
  ]);
  const d = (depts ?? []).find((x: any) => x.code === dept);
  const defaultPct = Number(d?.default_clinic_share_pct ?? 0);
  const list = (services ?? []).filter((s: any) => s.department === dept);
  const counts = Object.fromEntries(['clinic', 'pharmacy', 'scan'].map((k) => [k, (services ?? []).filter((s: any) => s.department === k).length]));

  return (
    <div>
      <PageHeader title="Services & revenue share" subtitle="Your price list, and how much of each bill the clinic keeps.">
        <AddServiceButton dept={dept} defaultPct={defaultPct} action={createService} />
      </PageHeader>

      <nav className="mb-5 flex gap-1 border-b border-slate-200">
        {['clinic', 'pharmacy', 'scan'].map((k) => (
          <Link
            key={k}
            href={`/services?dept=${k}`}
            scroll={false}
            className={`-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition ${
              dept === k ? 'border-brand-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {DEPT_LABEL[k]}
            <span className={`rounded-full px-1.5 text-xs tabular ${dept === k ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-500'}`}>{counts[k]}</span>
          </Link>
        ))}
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="card overflow-hidden">
          {!list.length ? (
            <Empty icon={Tags} title={`No ${DEPT_LABEL[dept]} services yet`} text="Add the services you bill most often so staff can pick them quickly." action={<AddServiceButton dept={dept} defaultPct={defaultPct} action={createService} />} />
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th className="num">Price</th>
                    <th className="num">Clinic share</th>
                    <th className="max-sm:hidden">Status</th>
                    <th className="w-px" />
                  </tr>
                </thead>
                <tbody>
                  {list.map((s: any) => {
                    const own = s.clinic_share_pct !== null && s.clinic_share_pct !== undefined;
                    return (
                      <tr key={s.id} className={s.active ? '' : 'opacity-60'}>
                        <td className="font-medium text-slate-900">{s.name}</td>
                        <td className="num">{Number(s.price) ? inr(s.price) : <span className="text-amber-600">Not set</span>}</td>
                        <td className="num">
                          <span className="font-medium text-slate-900">{own ? Number(s.clinic_share_pct) : defaultPct}%</span>
                          {!own && <span className="ml-1.5 text-xs text-slate-400">default</span>}
                        </td>
                        <td className="max-sm:hidden">{s.active ? <Badge tone="green" dot>Active</Badge> : <Badge dot>Hidden</Badge>}</td>
                        <td className="text-right">
                          <EditServiceButton s={s} defaultPct={defaultPct} action={updateService} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside className="card card-pad">
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Percent size={17} />
            </span>
            <DefaultShareButton code={dept} pct={defaultPct} action={setDeptShare} />
          </div>
          <div className="mt-4 text-[13px] font-medium text-slate-500">{DEPT_LABEL[dept]} default share</div>
          <div className="mt-1 text-3xl font-semibold tabular tracking-tight text-slate-900">{defaultPct}%</div>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-orange-100">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${defaultPct}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs">
            <span className="text-brand-700">Clinic {defaultPct}%</span>
            <span className="text-orange-700">{dept === 'clinic' ? 'Other' : `${DEPT_LABEL[dept]} keeps`} {100 - defaultPct}%</span>
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-slate-500">
            {dept === 'clinic'
              ? 'Clinic services normally stay 100% with the clinic.'
              : `The ${DEPT_LABEL[dept].toLowerCase()} collects the money. For every ₹100 it bills, it keeps ₹${100 - defaultPct} and owes the clinic ₹${defaultPct}. A service with its own % overrides this.`}
          </p>
        </aside>
      </div>
    </div>
  );
}
