import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-50 to-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <div className="text-lg font-bold text-brand-700">GPP Health Centre</div>
        <Link href="/login" className="btn-primary">
          Staff login
        </Link>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-12 md:py-20">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">Clinic · Pharmacy · Scan Centre</p>
        <h1 className="mt-2 text-3xl font-bold leading-tight md:text-5xl">
          Caring for you, under one roof.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">
          Consultation, medicines and scans in one place, so your records and reports stay together.
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <div className="card">
            <h2 className="font-semibold">Doctor</h2>
            <p className="mt-1 text-sm text-slate-600">
              Dr Ravikeerti P Goudar
              <br />
              MBBS, MD, CPCDM
              <br />
              Consultant Physician and Diabetologist
            </p>
          </div>
          <div className="card">
            <h2 className="font-semibold">Pharmacy</h2>
            <p className="mt-1 text-sm text-slate-600">Prescribed medicines available on the premises.</p>
          </div>
          <div className="card">
            <h2 className="font-semibold">Scan Centre</h2>
            <p className="mt-1 text-sm text-slate-600">Imaging reports shared directly with your doctor.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
