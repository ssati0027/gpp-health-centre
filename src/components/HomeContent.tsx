'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import {
  Stethoscope,
  Pill,
  ScanLine,
  HeartPulse,
  Activity,
  ShieldCheck,
  FileText,
  Phone,
  MapPin,
  Clock,
  LogIn,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { signInInline } from '@/app/actions';
import { CLINIC } from '@/lib/clinic';

const SERVICES = [
  { icon: Stethoscope, tone: 'bg-teal-50 text-teal-600 ring-teal-100', title: 'General Medicine', text: 'Fever, infections, BP and everyday illness.' },
  { icon: Activity, tone: 'bg-rose-50 text-rose-600 ring-rose-100', title: 'Diabetes Care', text: 'Sugar checks, HbA1c review and long-term care.' },
  { icon: HeartPulse, tone: 'bg-red-50 text-red-600 ring-red-100', title: 'Procedures', text: 'Dressing, injections, IV fluids, ECG, nebulisation.' },
  { icon: Pill, tone: 'bg-amber-50 text-amber-600 ring-amber-100', title: 'Pharmacy', text: 'Prescribed medicines inside the centre.' },
  { icon: ScanLine, tone: 'bg-sky-50 text-sky-600 ring-sky-100', title: 'Scan Centre', text: 'X-Ray, ultrasound and echo, reports to the doctor.' },
  { icon: FileText, tone: 'bg-violet-50 text-violet-600 ring-violet-100', title: 'Digital Records', text: 'Visits, bills and reports kept together.' },
];

function LoginBox({ onBack }: { onBack: () => void }) {
  const [state, action, pending] = useActionState(signInInline, null);
  const [show, setShow] = useState(false);
  const email = useRef<HTMLInputElement>(null);
  useEffect(() => {
    email.current?.focus();
  }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onBack();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onBack]);

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-brand-900/5 animate-in sm:p-8">
      <button type="button" onClick={onBack} className="-ml-1 mb-5 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft size={16} /> Back
      </button>
      <h2 className="text-2xl font-bold tracking-tight text-slate-900">Log In</h2>
      <p className="mt-1 text-sm text-slate-500">Use the email and password given by the doctor.</p>

      <form action={action} className="mt-6 space-y-4">
        {state?.error && (
          <div role="alert" className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertCircle size={16} className="shrink-0" /> {state.error}
          </div>
        )}
        <div>
          <label className="label" htmlFor="home-email">
            Email
          </label>
          <div className="relative">
            <Mail size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input ref={email} id="home-email" name="email" type="email" required autoComplete="username" className="input h-11 pl-10" />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="home-password">
            Password
          </label>
          <div className="relative">
            <Lock size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="home-password"
              name="password"
              type={show ? 'text' : 'password'}
              required
              autoComplete="current-password"
              className="input h-11 pl-10 pr-11"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>
        <button className="btn-primary h-11 w-full text-[15px]" disabled={pending}>
          {pending ? (
            <>
              <Loader2 size={17} className="animate-spin" /> Logging in…
            </>
          ) : (
            <>
              <LogIn size={17} /> Log In
            </>
          )}
        </button>
      </form>
      <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-400">
        <ShieldCheck size={13} /> For clinic, pharmacy and scan centre staff
      </p>
    </div>
  );
}

export default function HomeContent({ year, startOpen = false }: { year: number; startOpen?: boolean }) {
  const [login, setLogin] = useState(startOpen);
  const contact = [
    CLINIC.phone && { icon: Phone, value: CLINIC.phone, href: `tel:${CLINIC.phone.replace(/\s/g, '')}` },
    CLINIC.address && { icon: MapPin, value: CLINIC.address, href: CLINIC.mapUrl || undefined },
    CLINIC.timings && { icon: Clock, value: CLINIC.timings },
  ].filter(Boolean) as { icon: typeof Phone; value: string; href?: string }[];

  return (
    <div className="relative isolate flex min-h-[100dvh] flex-col overflow-hidden bg-white lg:h-[100dvh]">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand-50 via-white to-sky-50" />
      <div className="absolute -right-32 -top-32 -z-10 h-[28rem] w-[28rem] rounded-full bg-brand-200/40 blur-3xl" />
      <div className="absolute -bottom-40 -left-24 -z-10 h-[24rem] w-[24rem] rounded-full bg-sky-200/30 blur-3xl" />

      <header className="shrink-0">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-6">
          <button type="button" onClick={() => setLogin(false)} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
              <Stethoscope size={18} />
            </span>
            <span className="font-bold tracking-tight text-slate-900">{CLINIC.name}</span>
          </button>
          {!login && (
            <button type="button" onClick={() => setLogin(true)} className="btn-primary h-9 px-4">
              <LogIn size={16} /> Log In
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 content-center items-center gap-6 px-4 pb-6 sm:gap-8 md:px-6 lg:min-h-0 lg:grid-cols-[1fr_1.1fr] lg:gap-12 lg:pb-8">
        {/* Hero: hidden on phones while logging in, so the form fits */}
        <section className={login ? 'max-lg:hidden' : ''}>
          <span className="badge bg-white/70 px-3 py-1 text-brand-700 ring-brand-200">
            <ShieldCheck size={14} /> Clinic · Pharmacy · Scan Centre
          </span>
          <h1 className="mt-4 text-[2rem] font-extrabold leading-[1.1] tracking-tight text-slate-900 sm:text-4xl xl:text-5xl">
            Complete care, <span className="text-brand-600">under one roof.</span>
          </h1>
          <p className="mt-3 max-w-md text-[15px] text-slate-600 md:text-base">
            See the doctor, collect your medicines and get your scans done in one visit. Your records and reports stay together.
          </p>

          <div className="mt-5 flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-sm backdrop-blur sm:mt-6">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Stethoscope size={22} />
            </span>
            <div className="min-w-0">
              <div className="font-bold text-slate-900">{CLINIC.doctor}</div>
              <div className="text-sm text-slate-600">
                <span className="font-medium text-brand-700">{CLINIC.qualifications}</span> · {CLINIC.title}
              </div>
            </div>
          </div>

          {contact.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
              {contact.map(({ icon: I, value, href }) => (
                <li key={value} className="flex items-center gap-1.5">
                  <I size={15} className="shrink-0 text-brand-600" />
                  {href ? (
                    <a href={href} className="hover:text-brand-700 hover:underline">
                      {value}
                    </a>
                  ) : (
                    value
                  )}
                </li>
              ))}
            </ul>
          )}

          {!login && (
            <div className={`mt-6 flex-wrap gap-3 ${CLINIC.phone ? 'flex' : 'hidden sm:flex'}`}>
              {CLINIC.phone && (
                <a href={`tel:${CLINIC.phone.replace(/\s/g, '')}`} className="btn-ghost h-11 px-5">
                  <Phone size={17} /> Call the clinic
                </a>
              )}
              <button type="button" onClick={() => setLogin(true)} className="btn-primary h-11 px-6">
                <LogIn size={17} /> Log In
              </button>
            </div>
          )}
        </section>

        {login ? (
          <LoginBox onBack={() => setLogin(false)} />
        ) : (
          <section aria-label="Services" className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {SERVICES.map(({ icon: I, tone, title, text }) => (
              <div
                key={title}
                className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-[0_1px_2px_rgba(16,24,40,0.04)] backdrop-blur transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5 sm:block sm:p-5"
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition group-hover:scale-105 sm:h-10 sm:w-10 ${tone}`}>
                  <I size={20} strokeWidth={1.8} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[13px] font-semibold leading-tight text-slate-900 sm:mt-3 sm:text-[15px]">{title}</h3>
                  <p className="mt-1 hidden text-[13px] leading-relaxed text-slate-500 sm:block">{text}</p>
                </div>
              </div>
            ))}
          </section>
        )}
      </main>

      <footer className="shrink-0 pb-4 text-center text-xs text-slate-400">
        © {year} {CLINIC.name}
      </footer>
    </div>
  );
}
