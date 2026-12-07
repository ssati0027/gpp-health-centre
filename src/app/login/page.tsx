import Link from 'next/link';
import { Stethoscope, Mail, Lock, ArrowLeft, LogIn, ShieldCheck } from 'lucide-react';
import { signIn } from '@/app/actions';
import SubmitButton from '@/components/SubmitButton';
import { CLINIC } from '@/lib/clinic';

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden bg-brand-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-brand-500/40 blur-3xl" />
        <div className="absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />
        <Link href="/" className="relative flex items-center gap-2.5 font-bold">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
            <Stethoscope size={20} />
          </span>
          {CLINIC.name}
        </Link>
        <div className="relative">
          <h2 className="text-3xl font-bold leading-tight">Clinic, pharmacy and scan centre income in one place.</h2>
          <p className="mt-3 max-w-md text-brand-100">
            Track daily collections by cash, UPI and card, manage partner shares, and export clear reports in seconds.
          </p>
        </div>
        <div className="relative flex items-center gap-2 text-sm text-brand-100">
          <ShieldCheck size={16} /> Secure access for clinic staff only
        </div>
      </div>

      {/* Form */}
      <div className="flex items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-sm">
          <Link href="/" className="mb-8 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
            <ArrowLeft size={16} /> Back to home
          </Link>
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Stethoscope size={22} />
            </span>
            <span className="text-lg font-bold text-slate-900">{CLINIC.name}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in with the email and password given by the doctor.</p>

          <form action={signIn} className="mt-6 space-y-4">
            {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <div className="relative">
                <Mail size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input id="email" name="email" type="email" required autoComplete="username" className="input pl-10" />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <Lock size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="input pl-10"
                />
              </div>
            </div>
            <SubmitButton className="btn-primary w-full py-3" pendingText="Signing in…">
              <LogIn size={17} /> Sign in
            </SubmitButton>
          </form>
        </div>
      </div>
    </main>
  );
}
