import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// CSV (opens in Excel) of daily income. Row level security applies: partners only export their own section.
const csv = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const DEPT: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const year = Math.max(2000, Math.min(2100, Number(sp.get('year')) || new Date().getFullYear()));
  const month = Number(sp.get('month')) >= 1 && Number(sp.get('month')) <= 12 ? Number(sp.get('month')) : null;
  const from = month ? `${year}-${String(month).padStart(2, '0')}-01` : `${year}-01-01`;
  const to = month ? new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) : `${year}-12-31`;

  // page through results (the API returns at most 1000 rows per request)
  const rows: any[] = [];
  for (let page = 0; page < 20; page++) {
    const { data, error } = await supabase
      .from('daily_entries')
      .select('entry_date, department, cash, upi, card, total, clinic_share_pct, clinic_share_amount, notes')
      .gte('entry_date', from)
      .lte('entry_date', to)
      .order('entry_date')
      .order('department')
      .range(page * 1000, page * 1000 + 999);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }

  const lines: string[] = [];
  lines.push(['Date', 'Day', 'Section', 'Cash', 'UPI', 'Card', 'Total', 'Clinic share %', 'Clinic share', 'Section keeps', 'Note'].join(','));
  for (const r of rows) {
    const d = new Date(r.entry_date + 'T00:00:00');
    lines.push(
      [r.entry_date, d.toLocaleDateString('en-IN', { weekday: 'short' }), DEPT[r.department], r.cash, r.upi, r.card, r.total, r.clinic_share_pct, r.clinic_share_amount, (Number(r.total) - Number(r.clinic_share_amount)).toFixed(2), r.notes]
        .map(csv)
        .join(',')
    );
  }

  // monthly summary below the daily rows
  if (!month) {
    lines.push('', ['Month', 'Clinic', 'Pharmacy', 'Scan Centre', 'Total', 'Clinic share'].join(','));
    for (let m = 1; m <= 12; m++) {
      const mr = rows.filter((r) => Number(r.entry_date.slice(5, 7)) === m);
      if (!mr.length) continue;
      const by = (k: string) => mr.filter((r) => r.department === k).reduce((s, r) => s + Number(r.total), 0);
      lines.push([`${MONTHS[m - 1]} ${year}`, by('clinic'), by('pharmacy'), by('scan'), mr.reduce((s, r) => s + Number(r.total), 0), mr.reduce((s, r) => s + Number(r.clinic_share_amount), 0).toFixed(2)].map(csv).join(','));
    }
  }

  const name = month ? `gpp-income-${year}-${String(month).padStart(2, '0')}.csv` : `gpp-income-${year}.csv`;
  return new NextResponse('﻿' + lines.join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' },
  });
}
