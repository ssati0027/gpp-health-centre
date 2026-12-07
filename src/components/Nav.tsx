'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  IndianRupee,
  BarChart3,
  HandCoins,
  Percent,
  UserCog,
  Menu,
  X,
  LogOut,
  Stethoscope,
  Plus,
  CalendarDays,
  ChevronsUpDown,
  KeyRound,
  type LucideIcon,
} from 'lucide-react';
import { Toaster } from './client-ui';

type Role = 'admin' | 'staff' | 'pharmacy' | 'scan';
type Item = { href: string; label: string; icon: LucideIcon; roles: Role[] };
const ALL: Role[] = ['admin', 'staff', 'pharmacy', 'scan'];

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Workspace',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
      { href: '/entry', label: 'Daily income', icon: IndianRupee, roles: ALL },
      { href: '/reports', label: 'Reports', icon: BarChart3, roles: ALL },
    ],
  },
  {
    title: 'Administration',
    items: [
      { href: '/settlements', label: 'Settlements', icon: HandCoins, roles: ['admin'] },
      { href: '/services', label: 'Share settings', icon: Percent, roles: ['admin'] },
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

function Links({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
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
          <Link href="/account" onClick={() => setOpen(false)} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
            <KeyRound size={15} /> My account &amp; password
          </Link>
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
          <Links role={role} />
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
        <div className="hidden items-center gap-2 text-sm text-slate-500 md:flex">
          <CalendarDays size={16} className="text-slate-400" />
          {new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <Link href="/entry" className="btn-primary btn-sm hidden sm:inline-flex">
            <Plus size={15} /> Add today’s income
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
              <Links role={role} onNavigate={() => setOpen(false)} />
            </div>
            <div className="border-t border-slate-100 p-3">
              <UserMenu name={name} roleLabel={roleLabel} signOut={signOut} />
            </div>
          </div>
        </div>
      )}

      <main className="px-4 pb-24 pt-6 lg:pb-8 md:px-8 md:pt-8 print:p-0">
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden lg:hidden"
      >
        {[
          { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
          { href: '/entry', label: 'Add income', icon: Plus },
          { href: '/reports', label: 'Reports', icon: BarChart3 },
        ].map((item) => {
          const active = path === item.href || path.startsWith(item.href + '/');
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition ${
                active ? 'text-brand-700' : 'text-slate-500 active:text-slate-900'
              }`}
            >
              <span
                className={`flex h-7 w-10 items-center justify-center rounded-full transition ${
                  item.href === '/entry'
                    ? active
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'bg-brand-50 text-brand-700'
                    : active
                      ? 'bg-slate-100 text-brand-600'
                      : ''
                }`}
              >
                <Icon size={18} />
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium text-slate-500 active:text-slate-900"
        >
          <span className="flex h-7 w-10 items-center justify-center rounded-full">
            <Menu size={18} />
          </span>
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
