import { signOut } from '@/app/actions';

export default function NoAccess() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="card card-pad max-w-sm text-center">
        <h1 className="text-lg font-semibold">No access</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your login is not set up or has been deactivated. Please contact the doctor (admin).
        </p>
        <form action={signOut} className="mt-4">
          <button className="btn-ghost">Sign out</button>
        </form>
      </div>
    </main>
  );
}
