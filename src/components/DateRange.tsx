import Link from 'next/link';
import { istToday, istMonthStart, addDays } from '@/lib/format';

/** Quick date-range presets + custom range, as a GET form (works without JS). */
export function rangePresets() {
  const t = istToday();
  return [
    { key: 'today', label: 'Today', from: t, to: t },
    { key: 'yesterday', label: 'Yesterday', from: addDays(t, -1), to: addDays(t, -1) },
    { key: '7d', label: '7 days', from: addDays(t, -6), to: t },
    { key: 'month', label: 'This month', from: istMonthStart(), to: t },
  ];
}

export function resolveRange(sp: { from?: string; to?: string; preset?: string }, fallback = 'today') {
  const presets = rangePresets();
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (sp.from && sp.to && re.test(sp.from) && re.test(sp.to)) {
    const match = presets.find((p) => p.from === sp.from && p.to === sp.to);
    return { from: sp.from, to: sp.to, preset: match?.key ?? 'custom' };
  }
  const p = presets.find((x) => x.key === (sp.preset ?? fallback)) ?? presets[0];
  return { from: p.from, to: p.to, preset: p.key };
}

export default function DateRange({
  base,
  from,
  to,
  preset,
  keep = {},
}: {
  base: string;
  from: string;
  to: string;
  preset: string;
  keep?: Record<string, string | undefined>;
}) {
  const extra = Object.entries(keep).filter(([, v]) => v);
  const href = (f: string, t: string) => {
    const q = new URLSearchParams({ from: f, to: t, ...Object.fromEntries(extra as [string, string][]) });
    return `${base}?${q}`;
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="seg max-sm:w-full max-sm:[&>*]:flex-1 max-sm:[&>*]:px-1 max-sm:[&>*]:text-center [&>*]:whitespace-nowrap">
        {rangePresets().map((p) => (
          <Link key={p.key} href={href(p.from, p.to)} className={preset === p.key ? 'on' : ''}>
            {p.label}
          </Link>
        ))}
      </div>
      <form action={base} className="flex w-full items-center gap-1.5 sm:w-auto">
        {extra.map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <input type="date" name="from" defaultValue={from} className="input h-9 min-w-0 flex-1 text-[13px] sm:w-[138px] sm:flex-none" aria-label="From date" />
        <span className="text-slate-400">–</span>
        <input type="date" name="to" defaultValue={to} className="input h-9 min-w-0 flex-1 text-[13px] sm:w-[138px] sm:flex-none" aria-label="To date" />
        <button className={`btn-ghost btn-sm h-9 ${preset === 'custom' ? 'border-brand-500 text-brand-700' : ''}`}>Apply</button>
      </form>
    </div>
  );
}
