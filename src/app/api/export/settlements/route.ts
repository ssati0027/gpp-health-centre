import { NextResponse, type NextRequest } from 'next/server';
import ExcelJS from 'exceljs';
import { createClient } from '@/lib/supabase/server';
import { CLINIC } from '@/lib/clinic';
import { INR, title, header, totalRow, xlsxResponse } from '@/lib/xlsx';

export const runtime = 'nodejs';

const DEPT: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };
const MODE: Record<string, string> = { cash: 'Cash', upi: 'UPI', bank: 'Bank transfer', cheque: 'Cheque' };
const n = (v: unknown) => Number(v ?? 0);
const fmt = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  const { data: me } = await supabase.from('profiles').select('role, active').eq('id', uid).maybeSingle();
  if (me?.role !== 'admin' || !me.active) return NextResponse.json({ error: 'Admin only' }, { status: 403 });

  const sp = req.nextUrl.searchParams;
  const re = /^\d{4}-\d{2}-\d{2}$/;
  const to = re.test(sp.get('to') ?? '') ? sp.get('to')! : new Date().toISOString().slice(0, 10);
  const from = re.test(sp.get('from') ?? '') ? sp.get('from')! : to.slice(0, 8) + '01';

  const [sum, bal, pays] = await Promise.all([
    supabase.rpc('income_summary', { p_from: from, p_to: to }),
    supabase.rpc('partner_balances'),
    supabase.from('partner_payments').select('*').gte('paid_on', from).lte('paid_on', to).order('paid_on'),
  ]);

  const wb = new ExcelJS.Workbook();
  wb.creator = CLINIC.name;
  const ws = wb.addWorksheet('Settlement');
  const W = 8;
  title(ws, `${CLINIC.name}: settlement`, `${fmt(from)} to ${fmt(to)}`, W);

  // section summary
  header(ws, 4, ['Section', 'Days entered', 'Cash', 'UPI', 'Card', 'Collected', 'Clinic share', 'Section keeps']);
  let r = 5;
  for (const x of (sum.data ?? []) as any[]) {
    ws.getRow(r).values = [DEPT[x.department], n(x.days_entered), n(x.cash), n(x.upi), n(x.card), n(x.total), n(x.clinic_share), n(x.partner_keeps)];
    for (let c = 3; c <= 8; c++) ws.getRow(r).getCell(c).numFmt = INR;
    r++;
  }
  totalRow(ws, r, 5, r - 1, [3, 4, 5, 6, 7, 8]);

  // payments received
  r += 3;
  ws.getCell(r - 1, 1).value = 'Payments received from partners';
  ws.getCell(r - 1, 1).font = { bold: true, size: 12 };
  header(ws, r, ['Date', 'From', 'Mode', 'Reference', 'Amount']);
  const p0 = r + 1;
  r++;
  for (const p of (pays.data ?? []) as any[]) {
    ws.getRow(r).values = [new Date(p.paid_on + 'T00:00:00Z'), DEPT[p.department], MODE[p.mode] ?? p.mode, p.reference ?? '', n(p.amount)];
    ws.getRow(r).getCell(1).numFmt = 'dd-mmm-yyyy';
    ws.getRow(r).getCell(5).numFmt = INR;
    r++;
  }
  totalRow(ws, r, p0, r - 1, [5]);

  // balances to date
  r += 3;
  ws.getCell(r - 1, 1).value = 'Balance owed to the clinic, all time';
  ws.getCell(r - 1, 1).font = { bold: true, size: 12 };
  header(ws, r, ['Section', 'Share earned', 'Received', 'Still owed']);
  r++;
  for (const b of (bal.data ?? []) as any[]) {
    ws.getRow(r).values = [DEPT[b.department], n(b.earned), n(b.received), n(b.outstanding)];
    for (let c = 2; c <= 4; c++) ws.getRow(r).getCell(c).numFmt = INR;
    ws.getRow(r).getCell(4).font = { bold: true };
    r++;
  }

  ws.columns = Array.from({ length: W }, (_, i) => ({ width: i === 0 ? 16 : 15 }));
  const buf = await wb.xlsx.writeBuffer();
  return xlsxResponse(buf as ArrayBuffer, `GPP settlement ${from} to ${to}.xlsx`);
}
