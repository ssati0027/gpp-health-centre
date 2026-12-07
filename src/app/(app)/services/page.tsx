import { createService, setDeptShare, updateService } from '@/app/actions';
import { Tags } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { requireRole, DEPT_LABEL } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Services() {
  const { supabase } = await requireRole(['admin']);
  const [{ data: depts }, { data: services }] = await Promise.all([
    supabase.from('departments').select('*').order('code'),
    supabase.from('services').select('*').order('department').order('name'),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <PageHeader icon={Tags} title="Services and profit share" />
        <p className="-mt-2 text-sm text-slate-500">
          &ldquo;Clinic share %&rdquo; is the part of each bill that comes to the clinic. The remaining part belongs to
          the pharmacy or scan centre. A service with its own % overrides the department default.
        </p>
      </div>

      <section className="grid gap-3 md:grid-cols-3">
        {depts?.map((d: any) => (
          <form key={d.code} action={setDeptShare} className="card space-y-2">
            <input type="hidden" name="code" value={d.code} />
            <div className="font-semibold">{DEPT_LABEL[d.code]} default</div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="label">Clinic share %</label>
                <input name="pct" type="number" min="0" max="100" step="0.01" defaultValue={d.default_clinic_share_pct} className="input" />
              </div>
              <button className="btn-ghost">Save</button>
            </div>
          </form>
        ))}
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Add a service</h2>
        <form action={createService} className="grid grid-cols-2 gap-3 md:grid-cols-6">
          <div className="col-span-2">
            <label className="label">Name</label>
            <input name="name" required className="input" placeholder="e.g. Dressing - burn" />
          </div>
          <div>
            <label className="label">Department</label>
            <select name="department" className="input">
              {Object.entries(DEPT_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Price (₹)</label>
            <input name="price" type="number" min="0" step="any" className="input" />
          </div>
          <div>
            <label className="label">Clinic % (optional)</label>
            <input name="pct" type="number" min="0" max="100" step="0.01" className="input" placeholder="default" />
          </div>
          <div className="flex items-end">
            <button className="btn-primary w-full">Add</button>
          </div>
        </form>
      </section>

      {['clinic', 'pharmacy', 'scan'].map((d) => (
        <section key={d} className="card">
          <h2 className="mb-3 font-semibold">{DEPT_LABEL[d]} services</h2>
          <div className="space-y-3">
            {services
              ?.filter((s: any) => s.department === d)
              .map((s: any) => (
                <form
                  key={s.id}
                  action={updateService}
                  className="grid grid-cols-2 items-end gap-2 rounded-lg border border-slate-200 p-3 md:grid-cols-12"
                >
                  <input type="hidden" name="id" value={s.id} />
                  <div className="col-span-2 md:col-span-5">
                    <label className="label md:hidden">Name</label>
                    <input name="name" defaultValue={s.name} className="input" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label md:hidden">Price</label>
                    <input name="price" type="number" min="0" step="any" defaultValue={Number(s.price)} className="input" />
                  </div>
                  <div className="md:col-span-2">
                    <label className="label md:hidden">Clinic %</label>
                    <input
                      name="pct"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      defaultValue={s.clinic_share_pct ?? ''}
                      placeholder="default"
                      className="input"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm md:col-span-1">
                    <input type="checkbox" name="active" defaultChecked={s.active} /> Active
                  </label>
                  <button className="btn-ghost md:col-span-2">Save</button>
                </form>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
