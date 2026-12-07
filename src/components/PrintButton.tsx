'use client';

import { Printer } from 'lucide-react';

export default function PrintButton({ label = 'Print' }: { label?: string }) {
  return (
    <button type="button" className="btn-ghost print:hidden" onClick={() => window.print()}>
      <Printer size={16} /> {label}
    </button>
  );
}
