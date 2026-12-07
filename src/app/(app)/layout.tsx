import Nav from '@/components/Nav';
import { signOut } from '@/app/actions';
import { getSession, ROLE_LABEL } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getSession();
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-slate-200 bg-white print:hidden md:min-h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-3 md:block">
          <div>
            <div className="font-bold text-brand-700">GPP Health Centre</div>
            <div className="text-xs text-slate-500">
              {profile.full_name} · {ROLE_LABEL[profile.role]}
            </div>
          </div>
          <form action={signOut} className="md:mt-3">
            <button className="btn-ghost !px-3 !py-1.5">Sign out</button>
          </form>
        </div>
        <Nav role={profile.role} />
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
