// Recommendation presentation helpers (prototype estText, estShort, rxListCells data). Pure; language is passed in.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { rpm, rpv } from '../data/format.ts';
import type { Est, Rec } from './engine.ts';

/** Snapshot-or-candidate fields the texts need. */
export interface EstSrc { est?: Est | null; amt?: number | null }
export function estText(e: Est, r: EstSrc, lang: Lang): string {
  const t = (k: string) => translate(lang, k), amt = rpv(r.amt, lang);
  if (e.kind === 'dep') return fill(t('rx.e.dep'), { n: rpm(e.n, lang), g: rpm(e.g, lang), tax: e.tax ?? '', a: amt, rate: e.rate ?? '', d: e.days ?? '' });
  if (e.kind === 'bond') return fill(t('rx.e.bond'), { n: rpm(e.n, lang), g: rpm(e.g, lang), tax: e.tax ?? '', a: amt, rate: e.rate ?? '', y: e.yrs ?? '' });
  return t('rx.e.' + e.kind);
}
export const estShort = (r: EstSrc, lang: Lang): string => {
  const e = r.est || ({} as Est), t = (k: string) => translate(lang, k);
  return e.kind === 'dep' ? fill(t('rx.es.dep'), { v: rpm(e.n, lang) }) : e.kind === 'bond' ? fill(t('rx.es.bond'), { v: rpm(e.n, lang) }) : e.kind === 'fund' && e.rev ? fill(t('rx.es.fee'), { v: rpm(e.rev, lang) }) : '';
};
export interface RxListModel {
  top: Rec | undefined; n: number; topOrder: number; valueOrder: number; value: { amt: string; note: string } | null;
}
/** Data behind the "Top recommendation" and "Estimated value" cells of the opportunity list. */
export function rxListModel(ranked: readonly Rec[], lang: Lang): RxListModel {
  const top = ranked[0], t = (k: string) => translate(lang, k);
  const v = top && (estShort(top, lang) || (top.amt != null ? rpv(top.amt, lang) : ''));
  return { top, n: ranked.length, topOrder: top ? (top.score == null ? 0 : top.score) : -1, valueOrder: top && top.amt != null ? top.amt : 0, value: v ? { amt: top.amt != null ? rpv(top.amt, lang) : '', note: estShort(top, lang) || t('rx.notEst') } : null };
}
