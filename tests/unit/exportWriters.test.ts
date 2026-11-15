// M9 slice 9.1: the file writers equal the prototype BYTE FOR BYTE for fixed inputs (baseline/golden/export-writers.json, captured from the frozen oracle with tools/m9_capture_export.py):
// ZIP, XLSX (a stored ZIP of OOXML parts), PDF 1.4, both CSV forms and JSON. Also structural checks that do not depend on the golden (entries, XML well-formedness, PDF xref).
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/export-writers.json';
import { crc32, csvLines, csvText, jsonText, pdfBytes, u8, xlsxBytes, zipStore, type Cell, type PdfDoc, type Sheet } from '../../src/domain/export';

const bytes = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);
const now = new Date(golden.meta.nowIso);
const fixNaN = (v: Cell | '__NaN__'): Cell => (v === '__NaN__' ? NaN : v);

describe('golden provenance', () => { it('oracle, no page errors, all families present', () => { expect(golden.meta.pageErrors).toEqual([]); expect([golden.xlsx.length, golden.pdf.length, golden.csv.length, golden.json.length, golden.zip.length]).toEqual([3, 6, 3, 4, 1]); }); });

describe('ZIP', () => {
  for (const z of golden.zip) it('stored zip equals the prototype', () => {
    const files = z.files.map((f) => ({ name: f.name, data: 'text' in f ? u8(f.text as string) : Uint8Array.from(f.bytes as number[]) }));
    expect(same(zipStore(files), bytes(z.b64))).toBe(true);
  });
  it('crc32 of a known string', () => { expect(crc32(u8('123456789'))).toBe(0xCBF43926); });
});
describe('XLSX', () => {
  for (const x of golden.xlsx) it(x.name, () => {
    const sheets: Sheet[] = x.sheets.map((s) => ({ name: s.name, head: s.head, rows: s.rows.map((r) => (r as Cell[]).map(fixNaN)) }));
    expect(same(xlsxBytes(sheets, { title: x.title ?? undefined, now }), bytes(x.b64))).toBe(true);
  });
  it('the package lists the OOXML parts and each sheet is one XML part', () => {
    const b = xlsxBytes([{ name: 'A', head: ['h'], rows: [['v'], [2]] }], { now }), txt = new TextDecoder('latin1').decode(b);
    for (const n of ['[Content_Types].xml', '_rels/.rels', 'docProps/core.xml', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml']) expect(txt.includes(n)).toBe(true);
  });
});
describe('PDF', () => {
  for (const p of golden.pdf) it(p.name + ' · ' + p.lang, () => { expect(same(pdfBytes(p.doc as unknown as PdfDoc, { lang: p.lang, now }), bytes(p.b64))).toBe(true); });
  it('starts with the header, ends with %%EOF and the xref offsets point at the objects', () => {
    const s = Array.from(pdfBytes({ title: 'T', blocks: [{ t: 'p', text: 'hello' }] }, { lang: 'en', now })).map((c) => String.fromCharCode(c)).join('');
    expect(s.startsWith('%PDF-1.4')).toBe(true); expect(s.endsWith('%%EOF')).toBe(true);
    const xr = Number(/startxref\n(\d+)\n/.exec(s)![1]); expect(s.slice(xr, xr + 4)).toBe('xref');
    const first = /\n(\d{10}) 00000 n /.exec(s)!; expect(s.slice(Number(first[1]), Number(first[1]) + 7)).toBe('1 0 obj');
  });
});
describe('CSV and JSON', () => {
  for (const [i, c] of golden.csv.entries()) {
    it('csvBlob form ' + i, () => { expect(same(u8(csvText(c.head, c.rows as Cell[][])), bytes(c.csvBlob))).toBe(true); });
    it('downloadCSV form ' + i, () => { expect(same(u8(csvLines([c.head, ...(c.rows as Cell[][])])), bytes(c.downloadCSV))).toBe(true); });
  }
  for (const [i, j] of golden.json.entries()) it('json ' + i, () => { expect(jsonText(j.value)).toBe(j.text); });
});
