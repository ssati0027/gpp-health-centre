'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type Role = 'admin' | 'staff' | 'pharmacy' | 'scan';

const ITEMS: { href: string; label: string; roles: Role[] }[] = [
  { href: '/dashboard', label: 'Dashboard', roles: ['admin', 'staff', 'pharmacy', 'scan'] },
  { href: '/patients', label: 'Patients', roles: ['admin', 'staff', 'pharmacy', 'scan'] },
  { href: '/billing', label: 'Billing', roles: ['admin', 'staff', 'pharmacy', 'scan'] },
  { href: '/reports', label: 'Scan reports', roles: ['admin', 'scan'] },
  { href: '/settlements', label: 'Settlements', roles: ['admin'] },
  { href: '/services', label: 'Services & %', roles: ['admin'] },
  { href: '/users', label: 'Users', roles: ['admin'] },
];

export default function Nav({ role }: { role: Role }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:px-3">
      {ITEMS.filter((i) => i.roles.includes(role)).map((i) => {
        const active = path === i.href || path.startsWith(i.href + '/');
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium ${
              active ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
