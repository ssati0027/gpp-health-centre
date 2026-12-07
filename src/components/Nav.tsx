'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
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
  type LucideIcon,
} from 'lucide-react';

type Role = 'admin' | 'staff' | 'pharmacy' | 'scan';
type Item = { href: string; label: string; icon: LucideIcon; roles: Role[] };

const ALL: Role[] = ['admin', 'staff', 'pharmacy', 'scan'];

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Main',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
      { href: '/patients', label: 'Patients', icon: Users, roles: ALL },
      { href: '/billing', label: 'Billing', icon: ReceiptIndianRupee, roles: ALL },
      { href: '/reports', label: 'Scan reports', icon: ScanLine, roles: ['admin', 'scan'] },
    ],
  },
  {
    title: 'Admin',
    items: [
      { href: '/settlements', label: 'Settlements', icon: HandCoins, roles: ['admin'] },
      { href: '/services', label: 'Services & share', icon: Tags, roles: ['admin'] },
      { href: '/users', label: 'Users', icon: UserCog, roles: ['admin'] },
    ],
  },
];

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
        <Stethoscope size={18} />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold text-slate-900">GPP Health Centre</span>
        <span className="block text-[11px] text-slate-500">Clinic · Pharmacy · Scans</span>
      </span>
    </Link>
  );
}

function Links({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav className="space-y-5">
      {GROUPS.map((g) => {
        const items = g.items.filter((i) => i.roles.includes(role));
        if (!items.length) return null;
        return (
          <div key={g.title}>
            <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{g.title}</div>
            <div className="space-y-0.5">
              {items.map((i) => {
                const active = path === i.href || path.startsWith(i.href + '/');
                const Icon = i.icon;
                return (
                  <Link
                    key={i.href}
                    href={i.href}
                    onClick={onNavigate}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon size={18} className={active ? 'text-brand-600' : 'text-slate-400'} />
                    {i.label}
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

function UserBox({ name, roleLabel, signOut }: { name: string; roleLabel: string; signOut: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600">
        {name.trim().charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-slate-800">{name}</div>
        <div className="truncate text-xs text-slate-500">{roleLabel}</div>
      </div>
      <form action={signOut}>
        <button title="Sign out" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600">
          <LogOut size={17} />
        </button>
      </form>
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
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-5 print:hidden lg:flex">
        <div className="px-2">
          <Brand />
        </div>
        <div className="mt-8 flex-1 overflow-y-auto">
          <Links role={role} />
        </div>
        <UserBox name={name} roleLabel={roleLabel} signOut={signOut} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur print:hidden lg:hidden">
        <Brand />
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="rounded-xl border border-slate-200 p-2 text-slate-700 active:bg-slate-100"
        >
          <Menu size={20} />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 flex h-full w-[82%] max-w-xs flex-col bg-white px-3 py-4 shadow-xl">
            <div className="flex items-center justify-between px-2">
              <span className="text-sm font-semibold text-slate-500">Menu</span>
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X size={20} />
              </button>
            </div>
            <div className="mt-4 flex-1 overflow-y-auto">
              <Links role={role} onNavigate={() => setOpen(false)} />
            </div>
            <UserBox name={name} roleLabel={roleLabel} signOut={signOut} />
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 py-5 md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
