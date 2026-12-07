'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

/* ---------- Toasts: read ?ok= / ?error= set by server actions, then clean the URL ---------- */
export function Toaster() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [toast, setToast] = useState<{ ok: boolean; text: string; id: number } | null>(null);

  useEffect(() => {
    const ok = params.get('ok');
    const error = params.get('error');
    if (!ok && !error) return;
    setToast({ ok: !!ok, text: (ok ?? error)!, id: Date.now() });
    const rest = new URLSearchParams(params.toString());
    rest.delete('ok');
    rest.delete('error');
    const q = rest.toString();
    router.replace(path + (q ? `?${q}` : ''), { scroll: false });
  }, [params, path, router]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.ok ? 3500 : 6000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 print:hidden md:bottom-auto md:left-auto md:right-6 md:top-6 md:justify-end">
      <div
        key={toast.id}
        role="status"
        className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg shadow-slate-900/10 animate-in"
      >
        {toast.ok ? (
          <CheckCircle2 size={20} className="mt-px shrink-0 text-emerald-600" />
        ) : (
          <AlertCircle size={20} className="mt-px shrink-0 text-red-600" />
        )}
        <div className="flex-1 text-sm font-medium text-slate-800">{toast.text}</div>
        <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700" aria-label="Dismiss">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({
  trigger,
  title,
  description,
  children,
  wide,
}: {
  trigger: (open: () => void) => React.ReactNode;
  title: string;
  description?: string;
  children: (close: () => void) => React.ReactNode;
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    setTimeout(() => panel.current?.querySelector<HTMLElement>('input,select,textarea')?.focus(), 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);
  return (
    <>
      {trigger(() => setOpen(true))}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]" onClick={() => setOpen(false)} />
          <div
            ref={panel}
            role="dialog"
            aria-modal="true"
            className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{title}</h2>
                {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
              </div>
              <button onClick={() => setOpen(false)} className="icon-btn -mr-2 -mt-1" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <div className="px-5 py-5">{children(() => setOpen(false))}</div>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- Row link: whole table row clickable ---------- */
export function RowLink({ href, children, className = '' }: { href: string; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  return (
    <tr
      className={`row-link ${className}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a,button,form')) return;
        if (e.metaKey || e.ctrlKey) window.open(href, '_blank');
        else router.push(href);
      }}
      onMouseEnter={() => router.prefetch(href)}
    >
      {children}
    </tr>
  );
}
