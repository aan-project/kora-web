// The PDF of the customer summary sheet (rule SH-01): drawn with jsPDF, so the text stays text (sharp, selectable), not a picture. The library is loaded only when a sheet is made. A4 portrait, millimetres.
import type { SheetLogo } from './logo.ts';
import type { SheetModel } from './sheet.ts';

/** The page numbers of the layout (mm): margins, the table columns (their widths add up to the width of the text area). */
export const SHEET_PAGE = { w: 210, h: 297, m: 20 } as const;
const COLS = [42, 26, 26, 30, 28, 18] as const;
/** `logo`: the logo of the brand as a PNG (null: the name of the app is written instead); `brand`: the name of the app. */
export async function sheetPdf(m: SheetModel, logo: SheetLogo | null = null, brand = 'Kora'): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' }), { w, m: mg } = SHEET_PAGE, tw = w - 2 * mg;
  doc.setProperties({ title: m.tx.title + ' - ' + m.customer, author: m.rm, creator: 'Kora' });
  let y = mg + 4;
  if (logo) { const h = 10; doc.addImage(logo.data, 'PNG', mg, y - 8, h * logo.ratio, h); }
  else doc.setFont('helvetica', 'bold').setFontSize(20).setTextColor(10, 61, 140).text(brand, mg, y);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90, 90, 90).text(m.tx.date + ': ' + m.date, w - mg, y, { align: 'right' });
  y += 4; doc.setDrawColor(10, 61, 140).setLineWidth(0.6).line(mg, y, w - mg, y);
  y += 14; doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(20, 20, 20).text(m.tx.title, mg, y);
  y += 12; doc.setFont('helvetica', 'normal').setFontSize(11).text(m.tx.dear, mg, y);
  y += 7; const intro = doc.splitTextToSize(m.tx.intro, tw) as string[]; doc.text(intro, mg, y); y += intro.length * 5.5 + 6;
  // the table of the products
  const heads = [m.tx.product, m.tx.type, m.tx.risk, m.tx.ret, m.tx.min, m.tx.tenor], x0: number[] = [mg]; COLS.forEach((c, i) => x0.push(x0[i]! + c));
  doc.setFont('helvetica', 'bold').setFontSize(8.5); const hl = heads.map((h, i) => doc.splitTextToSize(h, COLS[i]! - 4) as string[]), hn = Math.max(...hl.map((l) => l.length));
  doc.setFillColor(238, 242, 249).rect(mg, y - 5, tw, hn * 4 + 4, 'F'); doc.setTextColor(40, 40, 40);
  hl.forEach((l, i) => doc.text(l, x0[i]! + 2, y)); y += hn * 4 + 1;
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(20, 20, 20);
  for (const r of m.rows) {
    const cells = [r.name, r.type, r.risk, r.ret, r.min, r.tenor], lines = cells.map((s, i) => doc.splitTextToSize(s, COLS[i]! - 4) as string[]), n = Math.max(...lines.map((l) => l.length)), hgt = n * 4.4 + 3;
    lines.forEach((l, i) => doc.text(l, x0[i]! + 2, y + 2)); y += hgt; doc.setDrawColor(215, 220, 228).setLineWidth(0.2).line(mg, y - 2, w - mg, y - 2);
  }
  y += 8; doc.setFont('helvetica', 'bold').setFontSize(11).text(m.tx.next, mg, y);
  y += 6; doc.setFont('helvetica', 'normal').setFontSize(10); const nb = doc.splitTextToSize(m.tx.nextB, tw) as string[]; doc.text(nb, mg, y); y += nb.length * 5 + 8;
  doc.setFont('helvetica', 'bold').setFontSize(11).text(m.tx.contact, mg, y); y += 6; doc.setFont('helvetica', 'normal').setFontSize(10).text(m.rm, mg, y);
  doc.setDrawColor(215, 220, 228).setLineWidth(0.2).line(mg, SHEET_PAGE.h - mg - 6, w - mg, SHEET_PAGE.h - mg - 6);
  doc.setFontSize(8).setTextColor(110, 110, 110).text(doc.splitTextToSize(m.tx.foot, tw) as string[], mg, SHEET_PAGE.h - mg);
  return doc.output('blob');
}
