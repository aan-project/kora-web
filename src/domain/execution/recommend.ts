// "Customer agreed" starts from the recommendation the RM selected on the opportunity (rule XR-13, owner decision 2026-11-10): the category, the product and the amount are filled in
// from it. They stay editable, and "Reset to recommendation" puts them back. Pure: the snapshot of the selection is an argument.
import { infoOf } from '../products/directory.ts';
import type { ProductCat } from '../products/taxonomy.ts';
import { EXEC_AMOUNT, EXEC_SCHEMA, xInit, type XVals } from './schema.ts';

/** What a recommendation fills in the form: the category and the values of its fields. */
export interface XRec { xc: ProductCat; xf: XVals; /** the code of the recommended product */ code: string }
/** The part of a selected recommendation (a snapshot of the selection) that matters here: the product code and the amount in Rp billions. */
export interface XRecSnap { code: string; amt: number | null; /** the kind of action of the recommendation (offer, switch, ...) */ act?: string }
/**
 * The recommendations the RM selected for an activity of an opportunity: the ones the activity was made from, else the selection of the opportunity (the selection is made on the Opportunity
 * detail and an activity made some other way, a Take Action without a pick or a seeded one, has none of its own).
 */
export function recSnapsOf(act: { exp?: readonly unknown[] | null } | undefined, selection: { snap?: readonly XRecSnap[] } | undefined): readonly XRecSnap[] {
  return act?.exp && act.exp.length ? (act.exp as readonly XRecSnap[]) : selection?.snap ?? [];
}
/**
 * The first selected recommendation that names a product of the catalogue. The product, its category, the currency of a CASA or time deposit product and the amount are set;
 * the rest keeps the first values of the form. Null when nothing was selected or the selected recommendations are not purchases (a portfolio review has no product).
 */
export function xrFromRec(snaps: readonly XRecSnap[] | null | undefined): XRec | null {
  const s = (snaps ?? []).find((x) => x.code && infoOf(x.code)); if (!s) return null;
  const p = infoOf(s.code)!, cat = p.category, xf = xInit(cat);
  xf.product = p.code;
  // the order type: a switch recommendation is a switch order when the category has it; the rest start with the first order type of the category (rule XR-15)
  const ord = EXEC_SCHEMA[cat].find((f) => f.k === 'order')?.opts ?? []; if (/switch/i.test(s.act ?? '') && ord.includes('switch')) xf.order = 'switch';
  if ('currency' in xf) xf.currency = p.currency;
  const k = EXEC_AMOUNT[cat];
  if (k && cat !== 'fx' && s.amt != null && s.amt > 0) xf[k] = String(Math.round(s.amt * 1e9));
  return { xc: cat, xf, code: p.code };
}
