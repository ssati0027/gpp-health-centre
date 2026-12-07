import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const csv = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const DEPT: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  const { data: me } = await supabase.from('profiles').select('role, active').eq('id', uid).maybeSingle();
  if (me?.role !== 'admin' || !me.active) return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const sp = req.nextUrl.searchParams;
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const from = re.test(sp.get('from') ?? '') ? sp.get('from')! : new Date().toISOString().slice(0, 8) + '01';
  const to = re.test(sp.get('to') ?? '') ? sp.get('to')! : new Date().toISOString().slice(0, 10);

  const [deps, items, bal, pays] = await Promise.all([
    supabase.rpc('settlement_departments', { p_from: from, p_to: to }),
    supabase.rpc('settlement_items', { p_from: from, p_to: to }),
    supabase.rpc('partner_balances'),
    supabase.from('partner_payments').select('*').gte('paid_on', from).lte('paid_on', to).order('paid_on'),
  ]);
  const lines: string[] = [];
  lines.push(`Settlement,${from} to ${to}`, '');
  lines.push(['Department', 'Bills', 'Gross', 'Discount', 'Collected', 'Clinic share', 'Partner keeps'].join(','));
  for (const r of (deps.data ?? []) as any[]) {
    lines.push([DEPT[r.department], r.invoice_count, r.gross, r.discount, r.net, r.clinic_share, r.partner_payable].map(csv).join(','));
  }
  if (!pays.error) {
    lines.push('', ['Payment received on', 'From', 'Mode', 'Reference', 'Amount'].join(','));
    for (const p of (pays.data ?? []) as any[]) lines.push([p.paid_on, DEPT[p.department], p.mode, p.reference, p.amount].map(csv).join(','));
  }
  if (!bal.error) {
    lines.push('', ['Balance to date', 'Share earned', 'Received', 'Outstanding'].join(','));
    for (const b of (bal.data ?? []) as any[]) lines.push([DEPT[b.department], b.earned, b.received, b.outstanding].map(csv).join(','));
  }
  lines.push('', ['Department', 'Item', 'Qty', 'Gross', 'Net', 'Clinic share'].join(','));
  for (const r of (items.data ?? []) as any[]) {
    lines.push([DEPT[r.department], r.description, r.qty, r.gross, r.net, r.clinic_share].map(csv).join(','));
  }
  return new NextResponse('﻿' + lines.join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="gpp-settlement-${from}-to-${to}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
