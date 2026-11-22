// The customer summary sheet (rule SH-01, owner decision 2026-11-19): one A4 page for the customer, handed over or sent after the RM talked to him, so the RM never has to open the app in front of the customer.
// It holds this customer and the products that were discussed, nothing internal (no score, no rule reason, no note of the RM). The text comes from the i18n keys cs.s.*; the bank's own words (risk text, disclaimer) are not part of Kora.
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../data/format.ts';
import type { Customer } from '../data/types.ts';
import { riskKeyOf } from '../risk/scale.ts';
import { pName, type Product } from '../rx/catalog.ts';

export interface SheetRow { name: string; type: string; risk: string; ret: string; min: string; tenor: string }
export interface SheetModel {
  customer: string; rm: string; date: string; lang: Lang; file: string;
  /** every text of the page, already in the language */
  tx: { title: string; dear: string; intro: string; product: string; type: string; risk: string; ret: string; min: string; tenor: string; next: string; nextB: string; contact: string; date: string; foot: string };
  rows: SheetRow[];
}
const DASH = '-';
/** Rp amount from a minimum stored in billions: "Rp 100.000" (Indonesian) or "Rp100,000" (English). */
export const sheetMoney = (b: number, lang: Lang): string => 'Rp' + (lang === 'id' ? ' ' : '') + Math.round(b * 1e9).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US');
export function sheetModel(c: Customer, products: readonly Product[], lang: Lang, rm: string, date: string): SheetModel {
  const t = (k: string, v?: Record<string, string | number>): string => { const s = translate(lang, k); return v ? fill(s, v) : s; };
  const rows = products.map((p): SheetRow => ({
    name: pName(p, lang), type: p.pf, risk: p.risk ? t('risk.' + riskKeyOf(p.risk)) : DASH,
    ret: p.rate != null ? t('cs.s.rate', { n: p.rate }) : p.fee != null ? t('cs.s.fee', { n: p.fee }) : DASH,
    min: p.min != null ? sheetMoney(p.min, lang) : DASH, tenor: p.tenor ? t('cs.s.days', { n: p.tenor }) : DASH,
  }));
  return {
    customer: c.name, rm, date: dfmt(date, lang), lang, file: t('cs.s.file', { id: c.id }) + '.pdf', rows,
    tx: { title: t('cs.s.title'), dear: t('cs.s.dear', { n: c.name }), intro: t('cs.s.intro'), product: t('cs.s.product'), type: t('cs.s.type'), risk: t('cs.s.risk'), ret: t('cs.s.ret'), min: t('cs.s.min'), tenor: t('cs.s.tenor'), next: t('cs.s.next'), nextB: t('cs.s.nextB'), contact: t('cs.s.contact'), date: t('cs.s.date'), foot: t('cs.s.foot') },
  };
}
