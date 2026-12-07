import { createUser, resetPassword, toggleUser } from '@/app/actions';
import { UserCog, UserPlus } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import SubmitButton from '@/components/SubmitButton';
import { requireRole, ROLE_LABEL, type Role } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Users({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  const { supabase, profile } = await requireRole(['admin']);
  const { data: users } = await supabase.from('profiles').select('*').order('created_at');

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader icon={UserCog} title="Users" subtitle="Create a login for each section" />
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {ok && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{ok}</p>}

      <section className="card">
        <h2 className="mb-3 font-semibold">Create a login</h2>
        <form action={createUser} className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="label">Name</label>
            <input name="full_name" required className="input" placeholder="e.g. Pharmacy counter" />
          </div>
          <div>
            <label className="label">Role / section</label>
            <select name="role" className="input" defaultValue="pharmacy">
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Email (used to sign in)</label>
            <input name="email" type="email" required className="input" />
          </div>
          <div>
            <label className="label">Password (8+ characters)</label>
            <input name="password" type="text" minLength={8} required className="input" autoComplete="off" />
          </div>
          <div className="md:col-span-2">
            <SubmitButton pendingText="Creating…"><UserPlus size={16} /> Create login</SubmitButton>
          </div>
        </form>
      </section>

      <section className="card">
        <h2 className="mb-3 font-semibold">Existing logins</h2>
        <div className="space-y-3">
          {users?.map((u: any) => (
            <div key={u.id} className="rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-medium">
                    {u.full_name}{' '}
                    {!u.active && <span className="badge bg-red-100 text-red-700">Deactivated</span>}
                  </div>
                  <div className="text-xs text-slate-500">
                    {u.email} · {ROLE_LABEL[u.role as Role]}
                  </div>
                </div>
                {u.id !== profile.id && (
                  <form action={toggleUser}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="active" value={String(!u.active)} />
                    <button className={u.active ? 'btn-danger !py-1.5' : 'btn-ghost !py-1.5'}>
                      {u.active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </form>
                )}
              </div>
              <form action={resetPassword} className="mt-2 flex gap-2">
                <input type="hidden" name="id" value={u.id} />
                <input name="password" type="text" minLength={8} required placeholder="New password" className="input" autoComplete="off" />
                <button className="btn-ghost shrink-0">Set password</button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
