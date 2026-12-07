import { NextResponse, type NextRequest } from 'next/server';
import ExcelJS from 'exceljs';
import { createClient } from '@/lib/supabase/server';
import { CLINIC } from '@/lib/clinic';
import { INR, col, title, header, totalRow, xlsxResponse } from '@/lib/xlsx';

export const runtime = 'nodejs';

// Excel workbook of daily income. Row level security applies: partners only export their own section.
const DEPT: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };
const ORDER = ['clinic', 'pharmacy', 'scan'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return NextResponse.json({ error: 'Not signed in' }, { status: 401 });

  const sp = req.nextUrl.searchParams;
  const year = Math.max(2000, Math.min(2100, Number(sp.get('year')) || new Date().getFullYear()));
  const month = Number(sp.get('month')) >= 1 && Number(sp.get('month')) <= 12 ? Number(sp.get('month')) : null;
  const from = month ? `${year}-${String(month).padStart(2, '0')}-01` : `${year}-01-01`;
  const to = month ? new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) : `${year}-12-31`;
  const period = month ? `${MONTHS[month - 1]} ${year}` : String(year);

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

  const { data: me } = await supabase.from('profiles').select('role').eq('id', auth.claims.sub).maybeSingle();
  const own = ({ staff: 'clinic', pharmacy: 'pharmacy', scan: 'scan' } as Record<string, string>)[me?.role ?? ''];
  const depts = me?.role === 'admin' || !own ? ORDER : [own];
  const n = (v: unknown) => Number(v ?? 0);
  const made = `Downloaded ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}`;

  const wb = new ExcelJS.Workbook();
  wb.creator = CLINIC.name;
  wb.created = new Date();

  /* ---------- Sheet 1: Summary (months for a year, sections for a month) ---------- */
  const sum = wb.addWorksheet('Summary', { views: [{ state: 'frozen', ySplit: 4 }] });
  if (!month) {
    const labels = ['Month', ...depts.map((d) => DEPT[d]), 'Total', 'Clinic earnings', 'Cash', 'UPI', 'Card'];
    title(sum, `${CLINIC.name}: income ${period}`, made, labels.length);
    header(sum, 4, labels);
    const tCol = depts.length + 2;
    let r = 5;
    for (let m = 1; m <= 12; m++) {
      const mr = rows.filter((x) => Number(x.entry_date.slice(5, 7)) === m);
      const row = sum.getRow(r);
      row.getCell(1).value = MONTHS[m - 1];
      depts.forEach((d, i) => (row.getCell(2 + i).value = mr.filter((x) => x.department === d).reduce((s, x) => s + n(x.total), 0)));
      row.getCell(tCol).value = { formula: `SUM(B${r}:${col(tCol - 1)}${r})` };
      row.getCell(tCol).font = { bold: true };
      row.getCell(tCol + 1).value = mr.reduce((s, x) => s + n(x.clinic_share_amount), 0);
      row.getCell(tCol + 2).value = mr.reduce((s, x) => s + n(x.cash), 0);
      row.getCell(tCol + 3).value = mr.reduce((s, x) => s + n(x.upi), 0);
      row.getCell(tCol + 4).value = mr.reduce((s, x) => s + n(x.card), 0);
      for (let c = 2; c <= labels.length; c++) row.getCell(c).numFmt = INR;
      r++;
    }
    totalRow(sum, r, 5, r - 1, Array.from({ length: labels.length - 1 }, (_, i) => i + 2));
    sum.columns = labels.map((_, i) => ({ width: i === 0 ? 16 : 15 }));
  } else {
    const labels = ['Section', 'Days entered', 'Cash', 'UPI', 'Card', 'Total', 'Clinic share', 'Section keeps'];
    title(sum, `${CLINIC.name}: income ${period}`, made, labels.length);
    header(sum, 4, labels);
    let r = 5;
    for (const d of depts) {
      const dr = rows.filter((x) => x.department === d);
      const row = sum.getRow(r);
      row.getCell(1).value = DEPT[d];
      row.getCell(2).value = dr.length;
      row.getCell(3).value = dr.reduce((s, x) => s + n(x.cash), 0);
      row.getCell(4).value = dr.reduce((s, x) => s + n(x.upi), 0);
      row.getCell(5).value = dr.reduce((s, x) => s + n(x.card), 0);
      row.getCell(6).value = { formula: `SUM(C${r}:E${r})` };
      row.getCell(7).value = dr.reduce((s, x) => s + n(x.clinic_share_amount), 0);
      row.getCell(8).value = { formula: `F${r}-G${r}` };
      for (let c = 3; c <= 8; c++) row.getCell(c).numFmt = INR;
      row.getCell(6).font = { bold: true };
      r++;
    }
    totalRow(sum, r, 5, r - 1, [3, 4, 5, 6, 7, 8]);
    sum.columns = labels.map((_, i) => ({ width: i === 0 ? 16 : 15 }));
  }

  /* ---------- Sheet 2: Day by day (one row per date) ---------- */
  const daily = wb.addWorksheet('Day by day', { views: [{ state: 'frozen', ySplit: 4, xSplit: 2 }] });
  {
    const labels = ['Date', 'Day', ...depts.map((d) => DEPT[d]), 'Total', 'Cash', 'UPI', 'Card', 'Clinic earnings'];
    title(daily, `Day by day, ${period}`, 'Blank = not entered. "Closed" = section closed that day.', labels.length);
    header(daily, 4, labels);
    const tCol = depts.length + 3;
    const dates = [...new Set(rows.map((x) => x.entry_date as string))];
    let r = 5;
    for (const d of dates) {
      const dr = rows.filter((x) => x.entry_date === d);
      const row = daily.getRow(r);
      const dt = new Date(d + 'T00:00:00Z');
      row.getCell(1).value = dt;
      row.getCell(1).numFmt = 'dd-mmm-yyyy';
      row.getCell(2).value = dt.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
      depts.forEach((dep, i) => {
        const e = dr.find((x) => x.department === dep);
        const c = row.getCell(3 + i);
        if (!e) return;
        if (e.notes === 'Closed' && !n(e.total)) {
          c.value = 'Closed';
          c.font = { color: { argb: 'FF94A3B8' } };
          c.alignment = { horizontal: 'right' };
        } else c.value = n(e.total);
      });
      row.getCell(tCol).value = { formula: `SUM(C${r}:${col(tCol - 1)}${r})` };
      row.getCell(tCol).font = { bold: true };
      row.getCell(tCol + 1).value = dr.reduce((s, x) => s + n(x.cash), 0);
      row.getCell(tCol + 2).value = dr.reduce((s, x) => s + n(x.upi), 0);
      row.getCell(tCol + 3).value = dr.reduce((s, x) => s + n(x.card), 0);
      row.getCell(tCol + 4).value = dr.reduce((s, x) => s + n(x.clinic_share_amount), 0);
      for (let c = 3; c <= labels.length; c++) row.getCell(c).numFmt = INR;
      r++;
    }
    totalRow(daily, r, 5, r - 1, Array.from({ length: labels.length - 2 }, (_, i) => i + 3));
    daily.columns = labels.map((_, i) => ({ width: i === 0 ? 14 : i === 1 ? 7 : 14 }));
    if (r > 5) daily.autoFilter = { from: { row: 4, column: 1 }, to: { row: r - 1, column: labels.length } };
  }

  /* ---------- Scans by type (scan centre, once 007_scan_types.sql is run) ---------- */
  if (depts.includes('scan')) {
    const items: any[] = [];
    let ok = true;
    for (let page = 0; page < 20; page++) {
      const { data, error } = await supabase
        .from('daily_scan_items')
        .select('entry_date, scan_type_id, scans, amount, clinic_share_amount')
        .gte('entry_date', from)
        .lte('entry_date', to)
        .order('entry_date')
        .range(page * 1000, page * 1000 + 999);
      if (error) {
        ok = false;
        break;
      }
      items.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    const { data: types } = ok ? await supabase.from('scan_types').select('id, name, sort_order').order('sort_order') : { data: null };
    if (ok && items.length && types?.length) {
      const used = (types as any[]).filter((t) => items.some((i) => i.scan_type_id === t.id));
      const ws = wb.addWorksheet('Scans by type', { views: [{ state: 'frozen', ySplit: 4 }] });
      const labels = ['Scan type', 'Scans', 'Amount', 'Per scan', 'Clinic share'];
      title(ws, `Scan centre by scan type, ${period}`, 'Number of scans and amount collected for each type.', month ? labels.length : Math.max(labels.length, used.length + 1));
      header(ws, 4, labels);
      let r = 5;
      for (const t of used) {
        const ti = items.filter((i) => i.scan_type_id === t.id);
        const row = ws.getRow(r);
        row.getCell(1).value = t.name;
        row.getCell(2).value = ti.reduce((a, i) => a + n(i.scans), 0);
        row.getCell(3).value = ti.reduce((a, i) => a + n(i.amount), 0);
        row.getCell(4).value = { formula: `IF(B${r}>0,C${r}/B${r},0)` };
        row.getCell(5).value = ti.reduce((a, i) => a + n(i.clinic_share_amount), 0);
        [3, 4, 5].forEach((c) => (row.getCell(c).numFmt = INR));
        r++;
      }
      totalRow(ws, r, 5, r - 1, [2, 3, 5]);
      ws.getRow(r).getCell(2).numFmt = '#,##0';
      ws.getRow(r).getCell(4).value = { formula: `IF(B${r}>0,C${r}/B${r},0)` };
      ws.getRow(r).getCell(4).numFmt = INR;

      if (!month) {
        // number of scans per month for each type
        r += 3;
        ws.getCell(r - 1, 1).value = 'Number of scans per month';
        ws.getCell(r - 1, 1).font = { bold: true, size: 12 };
        header(ws, r, ['Month', ...used.map((t: any) => t.name), 'All scans']);
        const first = r + 1;
        r++;
        for (let m = 1; m <= 12; m++) {
          const row = ws.getRow(r);
          row.getCell(1).value = MONTHS[m - 1];
          used.forEach((t: any, k: number) => {
            row.getCell(2 + k).value = items.filter((i) => i.scan_type_id === t.id && Number(i.entry_date.slice(5, 7)) === m).reduce((a, i) => a + n(i.scans), 0);
          });
          row.getCell(used.length + 2).value = { formula: `SUM(B${r}:${col(used.length + 1)}${r})` };
          row.getCell(used.length + 2).font = { bold: true };
          r++;
        }
        totalRow(ws, r, first, r - 1, Array.from({ length: used.length + 1 }, (_, k) => k + 2));
        for (let c = 2; c <= used.length + 2; c++) ws.getRow(r).getCell(c).numFmt = '#,##0';
      }
      ws.columns = Array.from({ length: Math.max(labels.length, used.length + 2) }, (_, i) => ({ width: i === 0 ? 18 : 14 }));
    }
  }

  /* ---------- Sheet 3: every entry as saved ---------- */
  const all = wb.addWorksheet('All entries', { views: [{ state: 'frozen', ySplit: 1 }] });
  {
    const labels = ['Date', 'Section', 'Cash', 'UPI', 'Card', 'Total', 'Clinic share %', 'Clinic share', 'Section keeps', 'Note'];
    header(all, 1, labels);
    rows.forEach((x, i) => {
      const r = i + 2;
      const row = all.getRow(r);
      row.values = [new Date(x.entry_date + 'T00:00:00Z'), DEPT[x.department], n(x.cash), n(x.upi), n(x.card), n(x.total), n(x.clinic_share_pct) / 100, n(x.clinic_share_amount), { formula: `F${r}-H${r}` }, x.notes ?? ''];
      row.getCell(1).numFmt = 'dd-mmm-yyyy';
      [3, 4, 5, 6, 8, 9].forEach((c) => (row.getCell(c).numFmt = INR));
      row.getCell(7).numFmt = '0%';
    });
    all.columns = labels.map((l, i) => ({ width: i === 9 ? 30 : i === 0 ? 14 : 14 }));
    if (rows.length) all.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: labels.length } };
  }

  const buf = await wb.xlsx.writeBuffer();
  return xlsxResponse(buf as ArrayBuffer, month ? `GPP income ${MONTHS[month - 1]} ${year}.xlsx` : `GPP income ${year}.xlsx`);
}
