// The certifications of an RM (rule VC-01, owner decision 2026-11-19): an RM may only offer the products he holds the certification for. The staff data lives in Core Banking: Kora reads it and shows it, it does not edit it.
// The demo copy is below. A product family that needs no certification (a time deposit) is offered by everyone.
import type { Lang } from '../../i18n';
import { dfmt } from '../data/format.ts';
import { TODAY } from '../time.ts';

export interface CertDef { id: string; en: string; in: string; /** the short name on the profile card (the title) and what it licenses (the line under it), rule PC-06 */ short: string; descEn: string; descIn: string; /** the product families (the `pf` of the catalogue, the `product` of an opportunity) that need it */ families: readonly string[] }
export const CERTS: readonly CertDef[] = [
  { id: 'waperd', en: 'WAPERD (mutual fund agent)', in: 'WAPERD (agen penjual reksa dana)', short: 'WAPERD', descEn: 'Mutual fund agent', descIn: 'Agen penjual reksa dana', families: ['Mutual Fund', 'Equity Fund'] },
  { id: 'bond', en: 'Government bond seller', in: 'Penjual SBN', short: 'SBN', descEn: 'Government bond seller', descIn: 'Penjual Surat Berharga Negara', families: ['Fixed Income'] },
  { id: 'aaji', en: 'AAJI (insurance agent)', in: 'AAJI (agen asuransi)', short: 'AAJI', descEn: 'Insurance agent', descIn: 'Agen asuransi', families: ['Insurance'] },
];
export interface CertHeld { id: string; /** the last day it is valid (ISO) */ until: string }
const LONG = '2027-12-31';
/** Core Banking, demo copy: Maya Putri has no insurance certification, the one of Rizky Pratama has run out. Anyone not listed (a person added later) holds all of them. */
const STAFF: Readonly<Record<string, readonly CertHeld[]>> = {
  'Andi Wijaya': [{ id: 'waperd', until: LONG }, { id: 'bond', until: LONG }, { id: 'aaji', until: LONG }],
  'Maya Putri': [{ id: 'waperd', until: LONG }, { id: 'bond', until: LONG }],
  'Rizky Pratama': [{ id: 'waperd', until: LONG }, { id: 'bond', until: '2026-12-31' }, { id: 'aaji', until: '2026-09-30' }],
  'Dewi Lestari': [{ id: 'waperd', until: LONG }, { id: 'bond', until: LONG }, { id: 'aaji', until: LONG }],
};
export const certsOf = (name: string): readonly CertHeld[] => STAFF[name] ?? CERTS.map((c) => ({ id: c.id, until: LONG }));
export const certName = (id: string, lang: Lang): string => { const c = CERTS.find((x) => x.id === id); return c ? (lang === 'id' ? c.in : c.en) : id; };
/** The certification a product family needs; null when it needs none. */
export const certNeeded = (family: string): CertDef | null => CERTS.find((c) => c.families.includes(family)) ?? null;
export const certValid = (h: CertHeld, today: string = TODAY): boolean => h.until >= today;
/** Rule VC-01: the certifications missing (none held, or run out) for the families of the products to offer; empty when the RM holds them all. */
export function certGap(name: string, families: readonly string[], today: string = TODAY): CertDef[] {
  const held = certsOf(name), need = [...new Set(families.map((f) => certNeeded(f)).filter((c): c is CertDef => !!c))];
  return need.filter((c) => !held.some((h) => h.id === c.id && certValid(h, today)));
}
/** Rule VC-01: the RMs among `names` who hold what is needed (to suggest who can take the opportunity over). */
export const certHolders = (names: readonly string[], families: readonly string[], today: string = TODAY): string[] => names.filter((n) => certGap(n, families, today).length === 0);
/** Rule VC-01: "WAPERD (valid until 31 Dec 2027), AAJI (expired 30 Sep 2026)" for a card. */
export const certLine = (name: string, lang: Lang, t: (k: string) => string, today: string = TODAY): string =>
  certsOf(name).map((h) => certName(h.id, lang) + ' (' + t(certValid(h, today) ? 'cert.until' : 'cert.expired').replace('{d}', dfmt(h.until, lang)) + ')').join(', ') || '—';

/** Rule PC-06: the certifications of an RM as the items of the profile card: the short name, what it licenses, whether it is still valid and until when. */
export interface CertItem { id: string; title: string; sub: string; valid: boolean; until: string }
export const certItems = (name: string, lang: Lang, today: string = TODAY): CertItem[] =>
  certsOf(name).map((h) => { const c = CERTS.find((x) => x.id === h.id); return { id: h.id, title: c ? c.short : h.id, sub: c ? (lang === 'id' ? c.descIn : c.descEn) : '', valid: certValid(h, today), until: h.until }; });
