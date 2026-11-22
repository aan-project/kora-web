// The PDF of a briefing file (rule SH-01): text, not a picture; protected with a password (the password is written in the body of the email); every page says that it is confidential. jsPDF is loaded only when a file is made. A4 portrait, millimetres.
import type { SheetLogo } from '../sheet/logo.ts';
import type { BriefDoc } from './model.ts';

const PW = 210, PH = 297, M = 18, TW = PW - 2 * M;
export interface PdfOpts { password: string; logo?: SheetLogo | null; brand?: string; conf: string; page: (a: number, b: number) => string; generated: string }
export async function briefPdf(d: BriefDoc, o: PdfOpts): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', encryption: { userPassword: o.password, ownerPassword: o.password + '#kora', userPermissions: ['print'] } });
  doc.setProperties({ title: d.title + ' - ' + d.customer, author: 'Kora', creator: 'Kora' });
  let y = M + 6;
  const room = (h: number) => { if (y + h > PH - M - 8) { doc.addPage(); y = M + 6; } };
  const text = (s: string, x: number, w: number, size: number, bold = false, rgb: [number, number, number] = [30, 30, 30], lh = 0.45): number => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(...rgb); const L = doc.splitTextToSize(s || '-', w) as string[], h = size * lh;
    L.forEach((ln, i) => { room(h); doc.text(ln, x, y + i * 0); y += h; }); return L.length;
  };
  // the first page: brand, title, customer
  if (o.logo) doc.addImage(o.logo.data, 'PNG', M, y - 8, 10 * o.logo.ratio, 10); else doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(10, 61, 140).text(o.brand ?? 'Kora', M, y);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(90, 90, 90).text(o.generated, PW - M, y, { align: 'right' });
  y += 4; doc.setDrawColor(10, 61, 140).setLineWidth(0.6).line(M, y, PW - M, y); y += 9;
  text(d.title, M, TW, 17, true); y += 1; text(d.sub, M, TW, 10.5, false, [80, 80, 80]); y += 5;
  for (const sec of d.sections) {
    room(16); y += 2; text(sec.title, M, TW, 11.5, true, [10, 61, 140]); doc.setDrawColor(215, 220, 228).setLineWidth(0.2).line(M, y - 3, PW - M, y - 3);
    if (sec.rows) for (const [k, v] of sec.rows) { const ky = y; room(6); doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(70, 70, 70); doc.text(k, M, y + 0.5); const sy = y; y = ky; text(v, M + 52, TW - 52, 9.5); y = Math.max(y, sy + 4.4); }
    if (sec.bullets) for (const b of sec.bullets) { room(6); doc.setFont('helvetica', 'normal').setFontSize(9.5).setTextColor(30, 30, 30); doc.text('-', M + 1, y + 0.5); const k = y; text(b, M + 6, TW - 6, 9.5); y = Math.max(y, k + 4.4); }
    if (sec.table) {
      const w = sec.table.w ?? sec.table.head.map(() => TW / sec.table!.head.length), x0 = [M]; w.forEach((c, i) => x0.push(x0[i]! + c));
      room(12); doc.setFillColor(238, 242, 249).rect(M, y - 4, TW, 7, 'F'); doc.setFont('helvetica', 'bold').setFontSize(8.5).setTextColor(40, 40, 40); sec.table.head.forEach((h, i) => doc.text(h, x0[i]! + 2, y)); y += 4.5;
      for (const r of sec.table.rows) {
        doc.setFont('helvetica', 'normal').setFontSize(9); const cells = r.map((c, i) => doc.splitTextToSize(c, w[i]! - 3) as string[]), n = Math.max(...cells.map((x) => x.length)); room(n * 4 + 3);
        cells.forEach((cl, i) => doc.text(cl, x0[i]! + 2, y)); y += n * 4 + 1; doc.setDrawColor(225, 229, 236).setLineWidth(0.15).line(M, y - 2.2, PW - M, y - 2.2);
      }
    }
    if (sec.note) text(sec.note, M, TW, 9, false, [100, 100, 100]);
    y += 3;
  }
  // every page: the line that it is confidential and the page number
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setDrawColor(215, 220, 228).setLineWidth(0.2).line(M, PH - M, PW - M, PH - M); doc.setFont('helvetica', 'bold').setFontSize(7.5).setTextColor(160, 30, 30).text(o.conf, M, PH - M + 4.5); doc.setFont('helvetica', 'normal').setTextColor(110, 110, 110).text(o.page(i, n), PW - M, PH - M + 4.5, { align: 'right' }); }
  return doc.output('blob');
}
