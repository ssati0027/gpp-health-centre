import { ShieldCheck, UserX, UserCheck } from 'lucide-react';
import { createUser, resetPassword, toggleUser } from '@/app/actions';
import { requireRole, ROLE_LABEL, type Role } from '@/lib/auth';
import { fmtDate } from '@/lib/format';
import { PageHeader, Avatar, Badge, type Tone } from '@/components/ui';
import { CreateUserButton, ResetPasswordButton } from '@/components/AdminModals';
import ConfirmAction from '@/components/ConfirmAction';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Users & access' };

const ROLE_TONE: Record<Role, Tone> = { admin: 'violet', staff: 'blue', pharmacy: 'orange', scan: 'teal' };
const ACCESS: Record<Role, string> = {
  admin: 'Everything',
  staff: 'Clinic daily income',
  pharmacy: 'Pharmacy daily income',
  scan: 'Scan Centre daily income',
};

export default async function Users() {
  const { supabase, profile } = await requireRole(['admin']);
  const { data: users } = await supabase.from('profiles').select('*').order('created_at');

  return (
    <div>
      <PageHeader title="Users & access" subtitle="Each login sees only its own section. Access is enforced by the database, not just hidden on screen.">
        <CreateUserButton action={createUser} />
      </PageHeader>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th className="max-lg:hidden">Can see</th>
                <th className="max-md:hidden">Status</th>
                <th className="max-xl:hidden">Added</th>
                <th className="w-px" />
              </tr>
            </thead>
            <tbody>
              {users?.map((u: any) => {
                const me = u.id === profile.id;
                return (
                  <tr key={u.id} className={u.active ? '' : 'bg-slate-50/60'}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={u.full_name} size={34} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 whitespace-nowrap font-medium text-slate-900">
                            {u.full_name}
                            {me && <span className="text-xs font-normal text-slate-400">(you)</span>}
                          </div>
                          <div className="truncate text-xs text-slate-500">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <Badge tone={ROLE_TONE[u.role as Role]}>{ROLE_LABEL[u.role as Role]}</Badge>
                    </td>
                    <td className="max-lg:hidden text-[13px] text-slate-500">{ACCESS[u.role as Role]}</td>
                    <td className="max-md:hidden">{u.active ? <Badge tone="green" dot>Active</Badge> : <Badge tone="red" dot>Deactivated</Badge>}</td>
                    <td className="max-xl:hidden whitespace-nowrap text-slate-500">{fmtDate(u.created_at)}</td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <ResetPasswordButton id={u.id} name={u.full_name} email={u.email ?? ''} action={resetPassword} />
                        {!me &&
                          (u.active ? (
                            <ConfirmAction
                              action={toggleUser}
                              fields={{ id: u.id, active: 'false' }}
                              label="Deactivate"
                              icon={<UserX size={13} />}
                              title={`Deactivate ${u.full_name}?`}
                              text="They lose access to all data immediately, until you reactivate them. Their past entries are kept."
                              confirmLabel="Deactivate"
                              danger
                              className="btn-ghost btn-sm text-red-600 hover:bg-red-50"
                            />
                          ) : (
                            <ConfirmAction
                              action={toggleUser}
                              fields={{ id: u.id, active: 'true' }}
                              label="Reactivate"
                              icon={<UserCheck size={13} />}
                              title={`Reactivate ${u.full_name}?`}
                              text="They will be able to sign in again with their existing password."
                              confirmLabel="Reactivate"
                              className="btn-ghost btn-sm"
                            />
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-start gap-2.5 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 text-[13px] text-slate-500">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-brand-600" />
          When someone leaves, deactivate their login straight away. Each login can enter income only for its own section.
        </div>
      </div>
    </div>
  );
}
