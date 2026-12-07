import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown } from 'lucide-react';

/* ---------- badges ---------- */
const TONES = {
  gray: 'bg-slate-50 text-slate-600 ring-slate-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  red: 'bg-red-50 text-red-700 ring-red-600/15',
  blue: 'bg-blue-50 text-blue-700 ring-blue-600/15',
  orange: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  teal: 'bg-teal-50 text-teal-700 ring-teal-600/20',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/15',
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = 'gray', dot, children }: { tone?: Tone; dot?: boolean; children: React.ReactNode }) {
  return (
    <span className={`badge ${TONES[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  if (status === 'paid') return <Badge tone="green" dot>Paid</Badge>;
  if (status === 'pending') return <Badge tone="amber" dot>Due</Badge>;
  if (status === 'cancelled') return <Badge tone="gray" dot>Cancelled</Badge>;
  return <Badge>{status}</Badge>;
}

const DEPT: Record<string, { label: string; tone: Tone }> = {
  clinic: { label: 'Clinic', tone: 'blue' },
  pharmacy: { label: 'Pharmacy', tone: 'orange' },
  scan: { label: 'Scan Centre', tone: 'teal' },
};
export function DeptBadge({ dept }: { dept: string }) {
  const d = DEPT[dept] ?? { label: dept, tone: 'gray' as Tone };
  return <Badge tone={d.tone}>{d.label}</Badge>;
}

const PAY: Record<string, string> = { cash: 'Cash', upi: 'UPI', card: 'Card', due: 'Due' };
export const payLabel = (m: string) => PAY[m] ?? m;

/* ---------- avatar ---------- */
const AV = ['bg-blue-100 text-blue-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-800', 'bg-violet-100 text-violet-700', 'bg-rose-100 text-rose-700', 'bg-cyan-100 text-cyan-800'];
export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const words = name.replace(/^dr\.?\s+/i, '').trim().split(/\s+/);
  const initials = ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0);
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${AV[hash % AV.length]}`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  );
}

/* ---------- page header ---------- */
export function PageHeader({
  title,
  subtitle,
  crumbs,
  children,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  crumbs?: { label: string; href?: string }[];
  children?: React.ReactNode;
}) {
  return (
    <div className={`${title || children ? 'mb-6' : 'mb-4'} print:hidden`}>
      {crumbs && (
        <nav className="mb-2 flex items-center gap-1 text-[13px] text-slate-500">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={14} className="text-slate-300" />}
              {c.href ? (
                <Link href={c.href} className="hover:text-slate-900">
                  {c.label}
                </Link>
              ) : (
                <span className="text-slate-700">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
      )}
      {(title || children) && <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {title && <h1 className="text-[22px] font-semibold tracking-tight text-slate-900 md:text-2xl">{title}</h1>}
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>}
    </div>
  );
}

/* ---------- KPI ---------- */
export function Kpi({
  label,
  value,
  sub,
  icon: Icon,
  delta,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: LucideIcon;
  delta?: number | null; // % change vs previous period
}) {
  return (
    <div className="card px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[13px] font-medium text-slate-500">{label}</span>
        {Icon && <Icon size={15} className="shrink-0 text-slate-400" />}
      </div>
      <div className="mt-1.5 text-xl font-semibold leading-tight tracking-tight text-slate-900 tabular">{value}</div>
      <div className="mt-1 flex min-h-4 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
        {delta != null && Number.isFinite(delta) && (
          <span className={`inline-flex shrink-0 items-center gap-0.5 font-medium ${delta >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
            {delta >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {Math.abs(delta).toFixed(0)}%
          </span>
        )}
        {sub && <span className="min-w-0 text-slate-500">{sub}</span>}
      </div>
    </div>
  );
}

/* ---------- empty state ---------- */
export function Empty({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 shadow-sm">
        <Icon size={22} />
      </span>
      <div className="mt-4 text-sm font-semibold text-slate-900">{title}</div>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ---------- pagination ---------- */
export function Pager({
  page,
  hasNext,
  shown,
  hrefFor,
}: {
  page: number;
  hasNext: boolean;
  shown: number;
  hrefFor: (p: number) => string;
}) {
  if (page === 1 && !hasNext) return null;
  const size = 25;
  const from = (page - 1) * size + 1;
  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-[13px] text-slate-500 md:px-5">
      <span>
        Showing <span className="font-medium text-slate-700">{from}</span>–
        <span className="font-medium text-slate-700">{from + shown - 1}</span>
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link href={hrefFor(page - 1)} className="btn-ghost btn-sm">
            <ChevronLeft size={15} /> Previous
          </Link>
        ) : (
          <span className="btn-ghost btn-sm pointer-events-none opacity-40">
            <ChevronLeft size={15} /> Previous
          </span>
        )}
        {hasNext ? (
          <Link href={hrefFor(page + 1)} className="btn-ghost btn-sm">
            Next <ChevronRight size={15} />
          </Link>
        ) : (
          <span className="btn-ghost btn-sm pointer-events-none opacity-40">
            Next <ChevronRight size={15} />
          </span>
        )}
      </div>
    </div>
  );
}
export const PAGE_SIZE = 25;
