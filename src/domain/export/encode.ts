// Encoding of a built export into file bytes (prototype expEncode: csvBlob / jsonBlob / xlsxBlob / pdfBlob). Pure; the clock is passed in.
import type { ExpFmt, ExpOut } from './model.ts';
import { pdfBytes } from './pdf.ts';
import { csvText, jsonText } from './text.ts';
import { xlsxBytes } from './xlsx.ts';

const enc = new TextEncoder();
export const MIME: Record<ExpFmt, string> = { csv: 'text/csv;charset=utf-8', json: 'application/json', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf' };
export function encodeExport(out: ExpOut, fmt: ExpFmt, o: { lang: string; now: Date }): Uint8Array {
  if (fmt === 'csv') { const s = out.csv ?? out.sheets[0]!; return enc.encode(csvText(s.head, s.rows)); }
  if (fmt === 'json') return enc.encode(jsonText(out.json));
  if (fmt === 'xlsx') return xlsxBytes(out.sheets, { title: out.title, now: o.now });
  return pdfBytes(out.doc, o);
}
