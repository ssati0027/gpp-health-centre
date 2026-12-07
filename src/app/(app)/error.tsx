'use client';

import { AlertTriangle, RotateCw } from 'lucide-react';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card flex flex-col items-center px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
        <AlertTriangle size={22} />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-slate-900">Something went wrong</h1>
      <p className="mt-1 max-w-md text-sm text-slate-500">
        This page couldn’t load. Check your internet connection and try again. If it keeps happening, share this code with
        support: <span className="font-mono text-slate-700">{error.digest ?? 'n/a'}</span>
      </p>
      <button onClick={reset} className="btn-primary mt-6">
        <RotateCw size={16} /> Try again
      </button>
    </div>
  );
}
