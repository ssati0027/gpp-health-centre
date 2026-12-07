import Link from 'next/link';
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
  ArrowRight,
} from 'lucide-react';
import { CLINIC } from '@/lib/clinic';

const SERVICES = [
  { icon: Stethoscope, tone: 'bg-teal-50 text-teal-600 ring-teal-100', title: 'General Medicine', text: 'Consultation and treatment for fever, infections, BP and everyday illness.' },
  { icon: Activity, tone: 'bg-rose-50 text-rose-600 ring-rose-100', title: 'Diabetes Care', text: 'Sugar monitoring, HbA1c review, medicines and long-term diabetes management.' },
  { icon: HeartPulse, tone: 'bg-red-50 text-red-600 ring-red-100', title: 'Procedures', text: 'Dressing, injections, IV fluids, nebulisation, ECG and suture removal.' },
  { icon: Pill, tone: 'bg-amber-50 text-amber-600 ring-amber-100', title: 'Pharmacy', text: 'Prescribed medicines available right inside the centre.' },
  { icon: ScanLine, tone: 'bg-sky-50 text-sky-600 ring-sky-100', title: 'Scan Centre', text: 'X-Ray, ultrasound and echo, with reports sent straight to the doctor.' },
  { icon: FileText, tone: 'bg-violet-50 text-violet-600 ring-violet-100', title: 'Digital Records', text: 'Your visits, bills and reports kept safely together in one place.' },
];

export default function Home() {
  const contact = [
    CLINIC.phone && { icon: Phone, label: 'Call', value: CLINIC.phone, href: `tel:${CLINIC.phone.replace(/\s/g, '')}` },
    CLINIC.address && { icon: MapPin, label: 'Visit', value: CLINIC.address, href: CLINIC.mapUrl || undefined },
    CLINIC.timings && { icon: Clock, label: 'Timings', value: CLINIC.timings },
  ].filter(Boolean) as { icon: typeof Phone; label: string; value: string; href?: string }[];

  return (
    <div className="min-h-screen bg-white">
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Stethoscope size={18} />
            </span>
            <span className="font-bold text-slate-900">{CLINIC.name}</span>
          </div>
          <Link href="/login" className="btn-primary !py-2">
            <LogIn size={16} /> Staff login
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand-50 via-white to-sky-50" />
        <div className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-brand-200/40 blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-24">
          <div>
            <span className="badge bg-brand-100 px-3 py-1 text-brand-700">
              <ShieldCheck size={14} /> Clinic · Pharmacy · Scan Centre
            </span>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 md:text-5xl">
              Complete care, <span className="text-brand-600">under one roof.</span>
            </h1>
            <p className="mt-4 max-w-lg text-lg text-slate-600">
              Consultation, medicines and scans in one place, so your treatment, records and reports always stay together.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              {CLINIC.phone ? (
                <a href={`tel:${CLINIC.phone.replace(/\s/g, '')}`} className="btn-primary px-5 py-3">
                  <Phone size={17} /> Call the clinic
                </a>
              ) : (
                <a href="#services" className="btn-primary px-5 py-3">
                  Our services <ArrowRight size={17} />
                </a>
              )}
              <Link href="/login" className="btn-ghost px-5 py-3">
                <LogIn size={17} /> Staff login
              </Link>
            </div>
          </div>

          {/* Doctor card */}
          <div className="card relative mx-auto w-full max-w-md !p-6 shadow-xl shadow-brand-900/5">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white">
                <Stethoscope size={30} />
              </span>
              <div>
                <div className="text-lg font-bold text-slate-900">{CLINIC.doctor}</div>
                <div className="text-sm font-medium text-brand-700">{CLINIC.qualifications}</div>
                <div className="text-sm text-slate-500">{CLINIC.title}</div>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3 text-center">
              {[
                { icon: Stethoscope, t: 'Clinic' },
                { icon: Pill, t: 'Pharmacy' },
                { icon: ScanLine, t: 'Scans' },
              ].map(({ icon: I, t }) => (
                <div key={t} className="rounded-xl bg-slate-50 py-3">
                  <I size={20} className="mx-auto text-brand-600" />
                  <div className="mt-1 text-xs font-medium text-slate-600">{t}</div>
                </div>
              ))}
            </div>
            {contact.length > 0 && (
              <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
                {contact.map(({ icon: I, label, value, href }) => (
                  <li key={label} className="flex items-start gap-2.5 text-slate-600">
                    <I size={16} className="mt-0.5 shrink-0 text-brand-600" />
                    {href ? (
                      <a href={href} className="hover:text-brand-700 hover:underline">
                        {value}
                      </a>
                    ) : (
                      <span>{value}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="border-y border-slate-100 bg-slate-50/70">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-sm font-semibold uppercase tracking-wider text-brand-600">Our services</span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">Everything for your visit, in one place</h2>
            <p className="mt-3 text-slate-600">See the doctor, collect your medicines and get your scans done without going anywhere else.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map(({ icon: I, tone, title, text }) => (
              <div
                key={title}
                className="group flex gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition group-hover:scale-105 ${tone}`}>
                  <I size={22} strokeWidth={1.8} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Staff CTA */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-brand-700 p-8 text-white md:flex-row md:items-center">
          <div>
            <h2 className="text-xl font-bold md:text-2xl">Staff, pharmacy and scan centre</h2>
            <p className="mt-1 text-brand-100">Sign in to manage patients, billing and reports.</p>
          </div>
          <Link href="/login" className="btn bg-white px-5 py-3 text-brand-700 hover:bg-brand-50">
            <LogIn size={17} /> Go to login
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-6 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} {CLINIC.name}
      </footer>
    </div>
  );
}
