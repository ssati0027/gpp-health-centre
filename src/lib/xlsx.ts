import ExcelJS from 'exceljs';

// Indian grouping: ₹1,23,45,678
export const INR = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"#,##0';
export const BRAND = 'FF0F8A7E';
const HEAD_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } };
const TOTAL_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFFAF8' } };
export const col = (n: number) => String.fromCharCode(64 + n); // 1 -> A (enough for our widths)

export function title(ws: ExcelJS.Worksheet, text: string, sub: string, width: number) {
  ws.mergeCells(1, 1, 1, width);
  ws.getCell(1, 1).value = text;
  ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: 'FF0F172A' } };
  ws.mergeCells(2, 1, 2, width);
  ws.getCell(2, 1).value = sub;
  ws.getCell(2, 1).font = { size: 10, color: { argb: 'FF64748B' } };
  ws.getRow(1).height = 22;
}

export function header(ws: ExcelJS.Worksheet, rowNo: number, labels: string[]) {
  const r = ws.getRow(rowNo);
  labels.forEach((l, i) => (r.getCell(i + 1).value = l));
  r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  r.height = 20;
  labels.forEach((_, i) => {
    const c = r.getCell(i + 1);
    c.fill = HEAD_FILL;
    c.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'right' };
  });
  r.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
}

export function totalRow(ws: ExcelJS.Worksheet, rowNo: number, first: number, last: number, sumCols: number[], label = 'Total') {
  const r = ws.getRow(rowNo);
  r.getCell(1).value = label;
  for (const c of sumCols) {
    r.getCell(c).value = last >= first ? { formula: `SUM(${col(c)}${first}:${col(c)}${last})` } : 0;
    r.getCell(c).numFmt = INR;
  }
  r.font = { bold: true };
  r.eachCell({ includeEmpty: true }, (c) => {
    c.fill = TOTAL_FILL;
    c.border = { top: { style: 'thin', color: { argb: 'FF94A3B8' } } };
  });
}


export function xlsxResponse(buf: ArrayBuffer | Buffer, name: string) {
  return new Response(buf as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
}
