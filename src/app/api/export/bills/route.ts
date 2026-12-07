import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// CSV export of bills. Row level security applies: partners only export their own department.
const csv = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const DEPT: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const from = re.test(sp.get('from') ?? '') ? sp.get('from')! : new Date().toISOString().slice(0, 10);
  const to = re.test(sp.get('to') ?? '') ? sp.get('to')! : from;
  const dept = sp.get('dept');

  let q = supabase
    .from('invoices')
    .select('invoice_no, created_at, department, subtotal, discount, total, clinic_share_amount, partner_amount, payment_mode, status, notes, patients(name, uhid, phone)')
    .gte('created_at', `${from}T00:00:00+05:30`)
    .lte('created_at', `${to}T23:59:59.999+05:30`)
    .order('created_at', { ascending: true })
    .limit(10000);
  if (dept && DEPT[dept]) q = q.eq('department', dept);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const head = ['Bill No', 'Date', 'Time', 'Patient', 'Patient ID', 'Phone', 'Department', 'Subtotal', 'Discount', 'Total', 'Clinic share', 'Partner amount', 'Payment', 'Status', 'Notes'];
  const lines = (data ?? []).map((r: any) => {
    const d = new Date(r.created_at);
    return [
      r.invoice_no,
      d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
      d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }),
      r.patients?.name,
      r.patients?.uhid,
      r.patients?.phone,
      DEPT[r.department] ?? r.department,
      r.subtotal,
      r.discount,
      r.total,
      r.clinic_share_amount,
      r.partner_amount,
      r.payment_mode,
      r.status,
      r.notes,
    ]
      .map(csv)
      .join(',');
  });
  const body = '﻿' + [head.join(','), ...lines].join('\r\n');
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="gpp-bills-${from}-to-${to}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
