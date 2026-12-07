'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
} from 'recharts';

// Categorical slots 1-3 of the validated reference palette (fixed order, never cycled)
export const DEPT_COLOR: Record<string, string> = {
  clinic: '#257de0',
  pharmacy: '#f47230',
  scan: '#00b894',
};
const SINGLE = '#0f8a7e'; // one series = one hue (brand)

const inr0 = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
const short = (n: number) =>
  n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `₹${Math.round(n)}`;
const dayLabel = (d: string) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const axis = { fontSize: 11, fill: '#64748b' };

function TipBox({ active, payload, label, title }: any) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s: number, p: any) => s + Number(p.value || 0), 0);
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-semibold text-slate-800">{title ? title(label) : label}</div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
            {p.name}
          </span>
          <span className="font-medium text-slate-800">{inr0(p.value)}</span>
        </div>
      ))}
      {payload.length > 1 && (
        <div className="mt-1 flex justify-between border-t border-slate-100 pt-1 font-semibold text-slate-800">
          <span>Total</span>
          <span>{inr0(total)}</span>
        </div>
      )}
    </div>
  );
}

export function RevenueChart({ data, depts }: { data: any[]; depts: string[] }) {
  const labels: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };
  const many = data.length > 31;
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barCategoryGap={many ? 1 : '20%'}>
          <CartesianGrid vertical={false} stroke="#eef2f6" />
          <XAxis dataKey="day" tickFormatter={dayLabel} tick={axis} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tickFormatter={short} tick={axis} tickLine={false} axisLine={false} width={56} />
          <Tooltip cursor={{ fill: 'rgba(15,23,42,0.04)' }} content={<TipBox title={dayLabel} />} />
          {depts.length > 1 && <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: '#475569' }} />}
          {depts.map((d, i) => (
            <Bar
              key={d}
              dataKey={d}
              name={labels[d]}
              stackId="a"
              fill={DEPT_COLOR[d]}
              stroke="#ffffff"
              strokeWidth={many ? 0 : 1}
              radius={i === depts.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
              maxBarSize={28}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ShareTrendChart({ data }: { data: any[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="shareFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={SINGLE} stopOpacity={0.25} />
              <stop offset="100%" stopColor={SINGLE} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#eef2f6" />
          <XAxis dataKey="day" tickFormatter={dayLabel} tick={axis} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis tickFormatter={short} tick={axis} tickLine={false} axisLine={false} width={56} />
          <Tooltip cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }} content={<TipBox title={dayLabel} />} />
          <Area
            type="monotone"
            dataKey="clinic_share"
            name="Clinic share"
            stroke={SINGLE}
            strokeWidth={2}
            fill="url(#shareFill)"
            activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// Horizontal bars for ranked categories (payment modes, top services)
export function HBarList({ items }: { items: { name: string; amount: number; note?: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.amount));
  const total = items.reduce((s, i) => s + i.amount, 0) || 1;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.name} className="group" title={`${i.name}: ${inr0(i.amount)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-slate-700">{i.name}</span>
            <span className="shrink-0 font-semibold text-slate-900">
              {inr0(i.amount)}
              <span className="ml-1.5 text-xs font-normal text-slate-400">{Math.round((i.amount / total) * 100)}%</span>
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100">
            <div
              className="h-2 rounded-full transition-all group-hover:opacity-80"
              style={{ width: `${Math.max(2, (i.amount / max) * 100)}%`, background: SINGLE }}
            />
          </div>
          {i.note && <div className="mt-0.5 text-xs text-slate-400">{i.note}</div>}
        </li>
      ))}
    </ul>
  );
}
