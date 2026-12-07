import AppShell from '@/components/Nav';
import { signOut } from '@/app/actions';
import { getSession, ROLE_LABEL } from '@/lib/auth';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await getSession();
  return (
    <AppShell role={profile.role} name={profile.full_name} roleLabel={ROLE_LABEL[profile.role]} signOut={signOut}>
      {children}
    </AppShell>
  );
}
