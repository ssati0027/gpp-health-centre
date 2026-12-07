import Link from 'next/link';

const STEPS = ['#effaf8', '#d6f2ee', '#ade4dc', '#7bcfc4', '#43b5a8'];
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const short = (n: number) => (n >= 100000 ? `₹${Number((n / 100000).toFixed(2))}L` : n >= 1000 ? `₹${Number((n / 1000).toFixed(1))}k` : `₹${Math.round(n)}`);
const full = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

export type CalDay = { date: string; total: number; state: 'entered' | 'closed' | 'missing' | 'partial' | 'future' };

/** Month at a glance: one cell per day, darker = more income. Missing and closed days are marked. */
export default function MonthCalendar({ days, linkDays }: { days: CalDay[]; linkDays: boolean }) {
  const first = new Date(days[0].date + 'T00:00:00');
  const lead = (first.getDay() + 6) % 7; // Monday first
  const max = Math.max(1, ...days.map((d) => d.total));
  const level = (t: number) => Math.min(STEPS.length - 1, Math.floor((t / max) * STEPS.length));

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {WD.map((w) => (
          <div key={w} className="pb-1 text-center text-[11px] font-medium text-slate-400">
            {w}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <div key={'x' + i} />
        ))}
        {days.map((d) => {
          const n = Number(d.date.slice(8));
          const lv = level(d.total);
          const style =
            d.state === 'entered' || d.state === 'partial'
              ? { background: STEPS[lv], color: lv >= 4 ? '#fff' : undefined }
              : undefined;
          const cls =
            d.state === 'missing'
              ? 'border border-dashed border-amber-300 bg-amber-50/50'
              : d.state === 'closed'
                ? 'bg-slate-100'
                : d.state === 'future'
                  ? 'border border-slate-100'
                  : '';
          const title =
            d.state === 'future' ? '' : `${new Date(d.date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}: ${d.state === 'missing' ? 'not entered' : d.state === 'closed' ? 'closed' : full(d.total) + (d.state === 'partial' ? ' (a section not entered)' : '')}`;
          const body = (
            <>
              <span className={`flex items-center justify-between text-[11px] ${lv >= 4 && style ? 'text-white/80' : 'text-slate-500'}`}>
                {n}
                {d.state === 'partial' && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
              </span>
              <span className="mt-auto block truncate text-right text-[11px] font-semibold tabular-nums sm:text-[13px]">
                {d.state === 'missing' ? <span className="font-normal text-amber-600">—</span> : d.state === 'closed' ? <span className="font-normal text-slate-400"><span className="sm:hidden">–</span><span className="max-sm:hidden">Closed</span></span> : d.state === 'future' ? '' : (
                  <>
                    <span className="sm:hidden">{d.total >= 1000 ? `${Math.round(d.total / 1000)}k` : Math.round(d.total)}</span>
                    <span className="max-sm:hidden">{short(d.total)}</span>
                  </>
                )}
              </span>
            </>
          );
          const base = `flex h-14 flex-col rounded-md p-1.5 text-slate-900 sm:h-16 sm:p-2 ${cls}`;
          return linkDays && d.state !== 'future' ? (
            <Link key={d.date} href={`/entry?date=${d.date}`} title={title} style={style} className={`${base} ring-brand-500 transition hover:ring-2`}>
              {body}
            </Link>
          ) : (
            <div key={d.date} title={title} style={style} className={base}>
              {body}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          Less
          {STEPS.map((c) => (
            <span key={c} className="h-3 w-3 rounded-sm" style={{ background: c }} />
          ))}
          More
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm border border-dashed border-amber-300 bg-amber-50" /> Not entered
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> A section missing
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-slate-100" /> Closed
        </span>
      </div>
    </div>
  );
}
