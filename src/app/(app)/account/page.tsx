import { KeyRound, UserRound, Smartphone } from 'lucide-react';
import { getSession, ROLE_LABEL } from '@/lib/auth';
import { PageHeader, Avatar } from '@/components/ui';
import ChangePasswordForm from '@/components/ChangePasswordForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My account' };

export default async function Account() {
  const { profile } = await getSession();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="My account" subtitle="Your login details and password." />

      <section className="card">
        <div className="card-head">
          <div className="flex items-center gap-2 card-title">
            <UserRound size={16} className="text-slate-400" /> Profile
          </div>
        </div>
        <div className="flex items-center gap-4 p-5">
          <Avatar name={profile.full_name} size={48} />
          <div className="min-w-0">
            <div className="truncate text-base font-semibold text-slate-900">{profile.full_name}</div>
            <div className="truncate text-sm text-slate-500">{profile.email}</div>
            <div className="mt-1 text-xs font-medium text-brand-700">{ROLE_LABEL[profile.role]}</div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <div className="flex items-center gap-2 card-title">
              <KeyRound size={16} className="text-slate-400" /> Change password
            </div>
            <div className="card-sub">If the doctor gave you a password, change it to one only you know.</div>
          </div>
        </div>
        <div className="p-5">
          <ChangePasswordForm />
        </div>
      </section>

      <section className="card card-pad flex items-start gap-3 text-sm text-slate-600">
        <Smartphone size={18} className="mt-0.5 shrink-0 text-brand-600" />
        <div>
          <div className="font-medium text-slate-900">Use it like an app on your phone</div>
          Open this site in Chrome, tap the ⋮ menu, then <b>Add to Home screen</b> (on iPhone: Safari, Share, <b>Add to Home Screen</b>). It opens full screen with its own icon.
        </div>
      </section>
    </div>
  );
}
