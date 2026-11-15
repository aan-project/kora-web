// Recommendation text (prototype rxTitle): "Subscribe {p} for {a}" etc., from a candidate or a stored snapshot.
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { rpv } from '../data/format.ts';
import type { Opportunity } from '../data/types.ts';
import { pName, prodOf, type Product } from './catalog.ts';

export interface TitleSrc { oid: string; act: string; amt: number | null; from?: string; code?: string; p?: Product | null }
export function rxTitle(r: TitleSrc, opps: readonly Opportunity[], catalog: readonly Product[], lang: Lang): string {
  const o = opps.find((z) => z.id === r.oid), p = r.p || prodOf(catalog, r.code ?? '');
  const k = !((r.amt ?? 0) > 0) && ['subscribe', 'buy', 'switch', 'renew', 'offer'].includes(r.act) ? r.act + '0' : r.act;
  return fill(translate(lang, 'rx.t.' + k), { p: pName(p, lang), a: rpv(r.amt, lang), from: r.from || '', b: o ? o.b : '' });
}
