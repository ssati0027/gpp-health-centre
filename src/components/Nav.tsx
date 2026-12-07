'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  ReceiptIndianRupee,
  ScanLine,
  HandCoins,
  Tags,
  UserCog,
  Menu,
  X,
  LogOut,
  Stethoscope,
  Search,
  Bell,
  Plus,
  ChevronsUpDown,
  type LucideIcon,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Toaster } from './client-ui';

type Role = 'admin' | 'staff' | 'pharmacy' | 'scan';
type Item = { href: string; label: string; icon: LucideIcon; roles: Role[] };
const ALL: Role[] = ['admin', 'staff', 'pharmacy', 'scan'];

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
      { href: '/patients', label: 'Patients', icon: Users, roles: ALL },
      { href: '/billing', label: 'Billing', icon: ReceiptIndianRupee, roles: ALL },
      { href: '/reports', label: 'Scan reports', icon: ScanLine, roles: ['admin', 'scan'] },
    ],
  },
  {
    title: 'Administration',
    items: [
      { href: '/settlements', label: 'Settlements', icon: HandCoins, roles: ['admin'] },
      { href: '/services', label: 'Services & share', icon: Tags, roles: ['admin'] },
      { href: '/users', label: 'Users & access', icon: UserCog, roles: ['admin'] },
    ],
  },
];

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
        <Stethoscope size={16} />
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-slate-900">GPP Health</span>
    </Link>
  );
}

function Links({ role, badge, onNavigate }: { role: Role; badge: number; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="space-y-6">
      {GROUPS.map((g) => {
        const items = g.items.filter((i) => i.roles.includes(role));
        if (!items.length) return null;
        return (
          <div key={g.title}>
            <div className="mb-1 px-2.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">{g.title}</div>
            <div className="space-y-0.5">
              {items.map((i) => {
                const active = path === i.href || path.startsWith(i.href + '/');
                const Icon = i.icon;
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    onClick={onNavigate}
                    className={`group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition ${
                      active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon size={17} className={active ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-500'} />
                    <span className="flex-1">{i.label}</span>
                    {i.href === '/reports' && badge > 0 && (
                      <span className="rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold leading-5 text-white">{badge}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function initials(name: string) {
  const w = name.replace(/^dr\.?\s+/i, '').trim().split(/\s+/);
  return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}

function UserMenu({ name, roleLabel, signOut }: { name: string; roleLabel: string; signOut: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition hover:bg-slate-50"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-slate-900">{name}</span>
          <span className="block truncate text-xs text-slate-500">{roleLabel}</span>
        </span>
        <ChevronsUpDown size={15} className="text-slate-400" />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 right-0 mb-1 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg animate-in">
          <form action={signOut}>
            <button className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-red-50 hover:text-red-700">
              <LogOut size={15} /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function GlobalSearch() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const q = input.current?.value.trim();
        router.push(q ? `/patients?q=${encodeURIComponent(q)}` : '/patients');
        input.current?.blur();
      }}
      className="relative w-full max-w-md"
    >
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        ref={input}
        placeholder="Search patients by name, phone or ID…"
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-14 text-sm outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
      />
      <span className="kbd pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 sm:inline">Ctrl K</span>
    </form>
  );
}

function useUnreviewed(enabled: boolean) {
  const supabase = useMemo(() => createClient(), []);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const load = async () => {
      const { count } = await supabase.from('scan_reports').select('id', { count: 'exact', head: true }).eq('reviewed', false);
      setN(count ?? 0);
    };
    load();
    const ch = supabase
      .channel('nav_unreviewed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scan_reports' }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [enabled, supabase]);
  return n;
}

export default function AppShell({
  role,
  name,
  roleLabel,
  signOut,
  children,
}: {
  role: Role;
  name: string;
  roleLabel: string;
  signOut: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const unreviewed = useUnreviewed(role === 'admin');
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);

  return (
    <div className="min-h-screen lg:pl-60 print:!pl-0">
      <Suspense>
        <Toaster />
      </Suspense>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white print:hidden lg:flex">
        <div className="flex h-14 items-center px-4">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <Links role={role} badge={unreviewed} />
        </div>
        <div className="border-t border-slate-100 p-3">
          <UserMenu name={name} roleLabel={roleLabel} signOut={signOut} />
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur print:hidden md:px-6">
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="icon-btn -ml-1 lg:hidden">
          <Menu size={20} />
        </button>
        <div className="lg:hidden">
          <Brand />
        </div>
        <div className="hidden flex-1 md:block">
          <GlobalSearch />
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Link href="/patients" className="icon-btn md:hidden" aria-label="Search patients">
            <Search size={18} />
          </Link>
          {role === 'admin' && (
            <Link href="/reports?filter=new" className="icon-btn relative" aria-label="New scan reports">
              <Bell size={18} />
              {unreviewed > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                  {unreviewed}
                </span>
              )}
            </Link>
          )}
          <Link href="/billing/new" className="btn-primary btn-sm ml-1 hidden sm:inline-flex">
            <Plus size={15} /> New bill
          </Link>
        </div>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40 animate-fade" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[80%] max-w-[280px] flex-col bg-white shadow-xl animate-in">
            <div className="flex h-14 items-center justify-between px-4">
              <Brand />
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="icon-btn -mr-2">
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3">
              <Links role={role} badge={unreviewed} onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-slate-100 p-3">
              <UserMenu name={name} roleLabel={roleLabel} signOut={signOut} />
            </div>
          </div>
        </div>
      )}

      <main className="px-4 pb-24 pt-6 sm:pb-8 md:px-8 md:pt-8 print:p-0">
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>

      {/* Mobile quick action */}
      {!path.startsWith('/billing/') && (
      <Link
        href="/billing/new"
        aria-label="New bill"
        className="fixed bottom-5 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg shadow-brand-900/25 active:scale-95 print:hidden sm:hidden"
      >
        <Plus size={24} />
      </Link>
      )}
    </div>
  );
}
