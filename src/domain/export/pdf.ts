// PDF 1.4 writer (prototype HW, PDFMAP, pdfTxt, tw, pesc, wrapTxt, pdfBlob): Helvetica, WinAnsi, A4, blocks h / p / ul / kv / bars / table / gap. Returns the bytes.
// The prototype reads the clock (CreationDate) and the language (page footer); both are inputs here.
import type { Cell } from './xlsx.ts';
const HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const PDFMAP: Record<string, string> = { '’': '\x92', '‘': '\x91', '“': '\x93', '”': '\x94', '—': '\x97', '–': '\x96', '•': '\x95', '…': '\x85', '€': '\x80', '·': '\xB7', '×': '\xD7', '≥': '>=', '≤': '<=', '★': '*', '☆': '-', '→': '->', '≈': '~', 'Δ': 'Delta ', '↑': '+', '↓': '-', '\xa0': ' ' };
export const pdfTxt = (s: unknown): string => String(s == null ? '' : s).replace(/[’‘“”—–•…€·×≥≤★☆→≈Δ↑↓\xa0]/g, (c) => PDFMAP[c]!).replace(/[^\x00-\xFF]/g, '?').replace(/[\r\n\t]+/g, ' ');
export const textWidth = (s: unknown, sz: number, b?: boolean): number => { let w = 0; const x = pdfTxt(s); for (let i = 0; i < x.length; i++) { const c = x.charCodeAt(i); w += (c >= 32 && c <= 126 ? HW[c - 32]! : 556); } return w * sz / 1000 * (b ? 1.06 : 1); };
const pesc = (s: unknown) => pdfTxt(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
export function wrapTxt(s: unknown, w: number, sz: number, b?: boolean): string[] {
  const out: string[] = [];
  String(s == null ? '' : s).split(/\n/).forEach((par) => {
    let line = '';
    par.split(/\s+/).forEach((word) => {
      if (!word) return; const t2 = line ? line + ' ' + word : word;
      if (textWidth(t2, sz, b) <= w || !line) {
        if (textWidth(t2, sz, b) > w && !line) { let cut = word; while (cut.length > 1 && textWidth(cut, sz, b) > w) cut = cut.slice(0, -1); out.push(cut); line = word.slice(cut.length); } else line = t2;
      } else { out.push(line); line = word; }
    });
    out.push(line);
  });
  return out.filter((l, i) => l !== '' || i === 0);
}
export type PdfBlock =
  | { t: 'h'; text: string } | { t: 'p'; text: string; sz?: number; b?: boolean; gray?: boolean; ind?: number } | { t: 'ul'; items: readonly string[] }
  | { t: 'kv'; rows: readonly (readonly [string, string])[]; kw?: number } | { t: 'bars'; items: readonly (readonly [string, number, string?])[] }
  | { t: 'table'; head: readonly string[]; rows: readonly (readonly Cell[])[]; w?: readonly number[]; sz?: number } | { t: 'gap'; h?: number };
export interface PdfDoc { title: string; sub?: string; foot?: string; landscape?: boolean; blocks?: readonly PdfBlock[] }
export function pdfBytes(doc: PdfDoc, o: { lang: string; now: Date }): Uint8Array {
  const land = !!doc.landscape, PW = land ? 842 : 595, PH = land ? 595 : 842, M = 40, CW = PW - 2 * M, pages: string[][] = []; let ops: string[] = [], y = 0;
  const np = () => { if (ops.length) pages.push(ops); ops = []; y = PH - M; };
  const need = (h: number) => { if (y - h < M + 24) np(); };
  const T = (x: number, yy: number, s: unknown, sz: number, b?: boolean, gray?: boolean) => ops.push(`BT ${gray ? '0.42 0.45 0.5 rg ' : '0.1 0.12 0.15 rg '}/F${b ? 2 : 1} ${sz} Tf ${x.toFixed(2)} ${yy.toFixed(2)} Td (${pesc(s)}) Tj ET`);
  const R = (x: number, yy: number, w: number, h: number, c: string) => ops.push(`${c} rg ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  const L = (x1: number, y1: number, x2: number, c?: string) => ops.push(`${c || '0.85 0.87 0.9'} RG 0.6 w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y1.toFixed(2)} l S`);
  const para = (s: unknown, sz: number, b?: boolean, gray?: boolean, ind?: number) => { wrapTxt(s, CW - (ind || 0), sz, b).forEach((l) => { need(sz + 4); y -= sz + 3; T(M + (ind || 0), y, l, sz, b, gray); }); };
  np();
  T(M, y - 16, doc.title, 16, true); y -= 24;
  if (doc.sub) { para(doc.sub, 9, false, true); } y -= 6; L(M, y, M + CW, '0.2 0.4 0.9'); y -= 8;
  (doc.blocks || []).forEach((b) => {
    if (b.t === 'h') { need(40); y -= 14; T(M, y, b.text, 12, true); y -= 6; L(M, y, M + CW); y -= 4; }
    else if (b.t === 'p') para(b.text, b.sz || 9.5, b.b, b.gray, b.ind);
    else if (b.t === 'ul') b.items.forEach((it) => { const ls = wrapTxt(it, CW - 14, 9.5); ls.forEach((l, i) => { need(13); y -= 12.5; if (i === 0) T(M + 2, y, '-', 9.5, false, true); T(M + 14, y, l, 9.5); }); });
    else if (b.t === 'kv') { const kw = b.kw || 150; b.rows.forEach((r) => { const ls = wrapTxt(r[1], CW - kw, 9); need(12 * ls.length + 2); y -= 12; T(M, y, r[0], 9, false, true); ls.forEach((l, i) => { if (i) y -= 11; T(M + kw, y, l, 9); }); }); y -= 2; }
    else if (b.t === 'bars') { const lw = 170, bw = CW - lw - 80, mx = Math.max(1, ...b.items.map((i) => i[1] || 0)); b.items.forEach((it) => { need(16); y -= 15; T(M, y + 2, String(it[0]).slice(0, 40), 8.5); R(M + lw, y, Math.max(0.5, bw * (it[1] || 0) / mx), 9, '0.15 0.45 0.95'); T(M + lw + bw * (it[1] || 0) / mx + 6, y + 2, it[2] != null ? it[2] : String(it[1]), 8.5, false, true); }); y -= 4; }
    else if (b.t === 'table') {
      const fr = b.w || b.head.map(() => 1), sum = fr.reduce((a, c) => a + c, 0), cw = fr.map((f) => CW * f / sum), sz = b.sz || 8, lh = sz + 2.6;
      const head = () => { need(lh + 8); y -= lh + 4; R(M, y - 2, CW, lh + 4, '0.94 0.95 0.97'); let x = M; b.head.forEach((h, i) => { T(x + 3, y + 1, wrapTxt(h, cw[i]! - 6, sz, true)[0] || '', sz, true); x += cw[i]!; }); y -= 4; };
      head();
      b.rows.forEach((r) => {
        const cells = r.map((v, i) => { const ls = wrapTxt(v == null ? '' : String(v), cw[i]! - 6, sz); return ls.length > 4 ? ls.slice(0, 4).map((l, j) => (j === 3 ? l.slice(0, Math.max(1, l.length - 3)) + '...' : l)) : ls; });
        const h = Math.max(...cells.map((c) => c.length)) * lh + 3;
        if (y - h < M + 24) { np(); head(); } let x = M; cells.forEach((c, i) => { c.forEach((l, j) => T(x + 3, y - (j + 1) * lh + 2, l, sz)); x += cw[i]!; }); y -= h; L(M, y, M + CW);
      });
      y -= 6;
    }
    else if (b.t === 'gap') y -= b.h || 8;
  });
  pages.push(ops);
  const N = pages.length, objs: string[] = [];
  pages.forEach((p, i) => { p.push(`BT 0.42 0.45 0.5 rg /F1 7.5 Tf ${M} 22 Td (${pesc((doc.foot || 'Kora') + ' · ' + (o.lang === 'id' ? 'Halaman ' : 'Page ') + (i + 1) + ' / ' + N)}) Tj ET`); });
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  const kids: string[] = []; pages.forEach((p, i) => {
    const pid = 6 + i * 2, cid = 7 + i * 2, st = p.join('\n'); kids.push(pid + ' 0 R');
    objs[pid] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`;
    objs[cid] = `<< /Length ${st.length} >>\nstream\n${st}\nendstream`;
  });
  objs[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${N} >>`;
  objs[5] = `<< /Title (${pesc(doc.title)}) /Producer (Kora prototype) /CreationDate (D:${o.now.toISOString().replace(/[-:T]/g, '').slice(0, 14)}) >>`;
  let s = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const off: number[] = [];
  for (let i = 1; i < objs.length; i++) { off[i] = s.length; s += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
  const xr = s.length; s += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + off.slice(1).map((x) => String(x).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xr}\n%%EOF`;
  const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255;
  return b;
}
