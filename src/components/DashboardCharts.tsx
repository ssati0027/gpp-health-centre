'use client';

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, Area } from 'recharts';

import { DEPT_COLOR } from '@/lib/colors';
const SINGLE = '#0f8a7e';
const LABEL: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };

const inr0 = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
const short = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `₹${Math.round(n)}`;
const dayLabel = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const dayLong = (d: string) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const axis = { fontSize: 11, fill: '#94a3b8' };

function TipBox({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s: number, p: any) => s + Number(p.value || 0), 0);
  return (
    <div className="min-w-[180px] rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs shadow-lg">
      <div className="mb-1.5 font-medium text-slate-500">{dayLong(label)}</div>
      {[...payload].reverse().map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 py-0.5 text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: p.color || p.fill }} />
            {p.name}
          </span>
          <span className="font-medium tabular-nums text-slate-900">{inr0(p.value)}</span>
        </div>
      ))}
      {payload.length > 1 && (
        <div className="mt-1.5 flex justify-between border-t border-slate-100 pt-1.5 font-semibold text-slate-900">
          <span>Total</span>
          <span className="tabular-nums">{inr0(total)}</span>
        </div>
      )}
    </div>
  );
}

export function RevenueChart({ data, depts }: { data: any[]; depts: string[] }) {
  const many = data.length > 31;
  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 0, left: -12, bottom: 0 }} barCategoryGap={many ? 1 : '22%'}>
          <CartesianGrid vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="day" tickFormatter={dayLabel} tick={axis} tickLine={false} axisLine={false} minTickGap={28} dy={6} />
          <YAxis tickFormatter={short} tick={axis} tickLine={false} axisLine={false} width={52} />
          <Tooltip cursor={{ fill: 'rgba(15,23,42,0.04)' }} content={<TipBox />} />
          {depts.map((d, i) => (
            <Bar
              key={d}
              dataKey={d}
              name={LABEL[d]}
              stackId="a"
              fill={DEPT_COLOR[d]}
              stroke="#fff"
              strokeWidth={many ? 0 : 1}
              radius={i === depts.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
              maxBarSize={26}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ShareTrendChart({ data }: { data: any[] }) {
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 0, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="shareFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SINGLE} stopOpacity={0.18} />
              <stop offset="100%" stopColor={SINGLE} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="day" tickFormatter={dayLabel} tick={axis} tickLine={false} axisLine={false} minTickGap={28} dy={6} />
          <YAxis tickFormatter={short} tick={axis} tickLine={false} axisLine={false} width={52} />
          <Tooltip cursor={{ stroke: '#cbd5e1', strokeDasharray: '3 3' }} content={<TipBox />} />
          <Area
            type="monotone"
            dataKey="clinic_share"
            name="Clinic share"
            stroke={SINGLE}
            strokeWidth={2}
            fill="url(#shareFill)"
            dot={false}
            activeDot={{ r: 4.5, stroke: '#fff', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ranked horizontal bars, one hue (single series) */
export function HBarList({ items, color = SINGLE }: { items: { name: string; amount: number; note?: string; color?: string }[]; color?: string }) {
  const max = Math.max(1, ...items.map((i) => i.amount));
  const total = items.reduce((s, i) => s + i.amount, 0) || 1;
  return (
    <ul className="space-y-3.5">
      {items.map((i) => (
        <li key={i.name} title={`${i.name}: ${inr0(i.amount)}`}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 text-slate-700">
              {i.color && <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: i.color }} />}
              <span className="truncate">{i.name}</span>
              {i.note && <span className="shrink-0 text-xs text-slate-400">{i.note}</span>}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-slate-900">
              {inr0(i.amount)}
              <span className="ml-1.5 inline-block w-8 text-right text-xs font-normal text-slate-400">
                {Math.round((i.amount / total) * 100)}%
              </span>
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full" style={{ width: `${Math.max(1.5, (i.amount / max) * 100)}%`, background: i.color ?? color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
