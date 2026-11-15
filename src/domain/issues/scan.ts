// The check of the free text of a report for customer data (rule IR-03). A CIF: seven digits (a space, dot or dash may sit between any two) or a customer id (CUS, a separator, three to six digits).
// An account number: ten digits or more, with up to two spaces, dots, dashes or slashes between the digits. The text is normalised first (full-width digits, hidden characters, other dashes and spaces),
// and amounts (Rp 1.500.000.000, 1.500.000.000), dates and times are set aside, so they pass. It cannot find a customer NAME (the Administrator can hold such a report, IR-05).
export interface SensitiveHit { kind: 'cif' | 'account'; match: string }

const norm = (s: string): string => s.normalize('NFKC').replace(/[​-‍⁠﻿]/g, '').replace(/[‐-―−]/g, '-').replace(/\s/g, ' ');
const blank = (m: string): string => ' '.repeat(m.length);
const MONEY = /\b(?:Rp|IDR)\.?\s*[\d.,]+|\b\d{1,3}(?:\.\d{3})+(?:,\d+)?\b/gi;
const DATE = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{4}\b|\b\d{1,2}[:.]\d{2}\b/g;
const ACCOUNT = /\d(?:[ .\-/]{0,2}\d){9,}/g;
const CIF = /(?<!\d)(?:\d[ .-]?){6}\d(?!\d)|\bCUS[ _-]?\d{3,6}/gi;

export function scanSensitive(text: string): SensitiveHit[] {
  const hits: SensitiveHit[] = [];
  const t = norm(text).replace(MONEY, blank).replace(DATE, blank);
  const rest = t.replace(ACCOUNT, (m) => { hits.push({ kind: 'account', match: m }); return blank(m); });
  for (const m of rest.matchAll(CIF)) hits.push({ kind: 'cif', match: m[0] });
  return hits;
}
