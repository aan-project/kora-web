// Text and number formatting of domain values (prototype: idr, dueLabel, agoLabel, oTitle, oReason, oWhat). The language is explicit.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { dfmt as dateFmt } from '../../lib/dateFormat.ts';
import { diff } from './dates.ts';
import { xsFactKey } from '../integration/external.ts';
import type { Opportunity } from './types.ts';

export { dateFmt as dfmt };

/** Amounts are stored in billions: "Rp1.5B" (English) or "Rp 1,5 M" (Indonesian). */
export const idr = (b: number, lang: Lang): string => {
  const v = (Math.round(b * 10) / 10).toFixed(1);
  return lang === 'id' ? 'Rp ' + v.replace('.', ',') + ' M' : 'Rp' + v + 'B';
};
export const dueLabel = (iso: string, lang: Lang): string => {
  const n = diff(iso), t = (k: string) => translate(lang, k);
  return n === 0 ? t('due.today') : n === 1 ? t('due.tom') : n < 0 ? fill(t('due.over'), { n: -n }) : fill(t('due.in'), { n });
};
export const agoLabel = (iso: string, lang: Lang): string => {
  const n = -diff(iso), t = (k: string) => translate(lang, k);
  return n <= 0 ? t('time.today') : n === 1 ? t('time.yest') : fill(t('time.days'), { n });
};
export const pp = (o: Opportunity, lang: Lang) => ({ p: o.product, a: idr(o.a, lang), b: o.b });
/** Rule XS-16: an opportunity that an external event made WITHOUT the number its source reports (`n`) has no number of days or percent. Its texts use the neutral variants (key + '.nn') instead of "in 0 days". A seed opportunity and an event with `n` are never affected. Rule DQ-08: a rule opportunity is marked `src.nn` when the customer lacks the number of its type. */
export const noNum = (o: Opportunity): boolean => { const k = xsFactKey(o.type); return !!k && !!o.src && (!!o.src.nn || (o.src.signals.some((g) => g.origin === 'external') && o.src.F[k] == null)); };
const NN = new Set(['ttl.inactivity', 'ttl.maturity', 'ttl.retention', 'rsn.inactivity', 'rsn.investment', 'rsn.maturity', 'rsn.retention', 'ev.inactivity.1', 'ev.investment.2', 'ev.maturity.1', 'ev.retention.1', 'rx.x.inactivity', 'rx.x.investment', 'rx.x.maturity', 'rx.x.retention', 'rx.d.inactivity', 'rx.d.investment', 'rx.d.maturity', 'rx.d.retention', 'rx.w.inactivity', 'rx.w.investment', 'rx.w.maturity']);
/** The key of a text of an opportunity: the neutral variant when the opportunity has no number and the text would show one. */
export const nk = (o: Opportunity, key: string): string => (NN.has(key) && noNum(o) ? key + '.nn' : key);
export const oTitle = (o: Opportunity, lang: Lang): string => fill(translate(lang, nk(o, 'ttl.' + o.type)), pp(o, lang));
export const oReason = (o: Opportunity, lang: Lang): string => fill(translate(lang, nk(o, 'rsn.' + o.type)), pp(o, lang));
export const oWhat = (o: Opportunity, lang: Lang): string => fill(translate(lang, 'act.what.' + o.type), pp(o, lang));

/** Amount in rupiah (not billions): "Rp12.3M" / "Rp 12,3 jt", or idr() from one billion up. null gives a dash. */
export const rpm = (v: number | null | undefined, lang: Lang): string => {
  if (v == null) return '—';
  if (Math.abs(v) >= 1e9) return idr(v / 1e9, lang);
  const m = (Math.round(v / 1e5) / 10).toFixed(1);
  return lang === 'id' ? 'Rp ' + m.replace('.', ',') + ' jt' : 'Rp' + m + 'M';
};
/** Amount in billions, a dash when missing or not positive. */
export const rpv = (b: number | null | undefined, lang: Lang): string => (b == null || !(b > 0) ? '—' : idr(b, lang));
