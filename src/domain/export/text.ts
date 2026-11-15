// CSV and JSON writers (prototype csvBlob, downloadCSV, jsonBlob). Both CSV forms start with a UTF-8 BOM; they differ in the line break and the quoted characters, as in the prototype.
import type { Cell } from './xlsx.ts';
const BOM = '﻿';
/** Report / export CSV (prototype csvBlob): CRLF lines. */
export function csvText(head: readonly string[], rows: readonly (readonly Cell[])[]): string {
  const q = (v: Cell) => { const x = v == null ? '' : String(v); return /[",\r\n;]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  return BOM + [head as readonly Cell[]].concat(rows as Cell[][]).map((r) => r.map(q).join(',')).join('\r\n');
}
/** Download CSV (prototype downloadCSV): LF lines, the first row is the header. */
export function csvLines(rows: readonly (readonly Cell[])[]): string {
  const q = (v: Cell) => { const x = String(v == null ? '' : v); return /[",\n;]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  return BOM + rows.map((r) => r.map(q).join(',')).join('\n');
}
export const jsonText = (o: unknown): string => JSON.stringify(o, null, 2);
