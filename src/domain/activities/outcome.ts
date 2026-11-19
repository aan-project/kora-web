// Activity Outcome (prototype initOut / outErr / the 'fsel' side effect / the checks and effects of 'oconfirm' / analytics) and Reschedule (openResched / rscErr / rscSave).
// Pure: the caller applies the effects to the shared records (immutably) and shows the toast.
import { diff, pad, TODAY } from '../data/dates.ts';
import type { Activity, Channel, Opportunity, Outcome } from '../data/types.ts';
import { nextActId } from '../marketing/seed.ts';
import { inScope, type AccessFlags } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';
import type { ProductCat } from '../products/taxonomy.ts';
import { xErr, xInit, type XErrors, type XVals } from '../execution/schema.ts';
import type { XRec } from '../execution/recommend.ts';

export interface OutForm {
  aid: string; outcome: string; remarks: string; nextFu: string; /** the time the customer asked to be called back, HH:mm, empty = 09:00 (rule RS-03) */ fuTime: string; /** the reason of the customer, one of OUT_WHY, empty = none (rules RS-01, RS-02) */ why: string; cs: string; product: string; amt: string; touched: boolean; busy: boolean; err: string; done: boolean | null;
  /** "Customer agreed": the category of the purchase and the fields of its schema (rules XR-01, XR-03) */ xc: string; xf: XVals; /** the request the save made, and whether its email went (the result view) */ rid: string; rsend: '' | 'sent' | 'failed';
}
export const OUT_KEYS = ['interested', 'not_interested', 'need_info', 'no_response', 'converted', 'follow_up'] as const;
/** What the RM picks (rule XR-02): "Customer agreed" takes the place of "Converted"; the conversion is written by the system when the source confirms the request. */
export const OUT_PICK = ['interested', 'not_interested', 'need_info', 'no_response', 'agreed', 'follow_up'] as const;
/** The face and colour of each outcome in the pick list (rule FM-13): an emotion icon, the colour of its meaning. */
export const OUT_FACE: Readonly<Record<(typeof OUT_PICK)[number], { icon: string; intent: string }>> = {
  interested: { icon: 'sentiment_very_satisfied', intent: 'success' }, not_interested: { icon: 'sentiment_dissatisfied', intent: 'danger' }, need_info: { icon: 'psychology_alt', intent: 'info' },
  no_response: { icon: 'sentiment_neutral', intent: 'neutral' }, agreed: { icon: 'handshake', intent: 'brand' }, follow_up: { icon: 'update', intent: 'warning' },
};
/** The product categories of the products the opportunities were made with (the labels of the seed). */
export const OPP_CAT: Readonly<Record<string, ProductCat>> = { 'Fixed Income': 'bond', 'Mutual Fund': 'mf', 'Time Deposit': 'td', 'Equity Fund': 'mf', Insurance: 'bancas', 'Credit Card': 'credit', 'Personal Loan': 'credit' };
/** The reasons a customer gives (rule RS-01): a fixed list, no free text and nothing sensitive (health, family, personal finances). */
export const OUT_WHY = ['busy', 'no_need', 'other_provider', 'risk_concern', 'low_return', 'need_info', 'other'] as const;
/** The outcomes a reason applies to: the customer did not agree yet (rule RS-01). */
export const OUT_WHY_FOR = ['not_interested', 'follow_up', 'need_info', 'no_response'] as const;
export const whyApplies = (outcome: string): boolean => (OUT_WHY_FOR as readonly string[]).includes(outcome);
const okWhy = (outcome: string, why: string): string => (whyApplies(outcome) && (OUT_WHY as readonly string[]).includes(why) ? why : '');
const okTime = (v: string): string => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '');
export const OUT_CS = ['pending', 'converted', 'not_converted'] as const;
export const OUT_PRODUCTS = ['Fixed Income', 'Mutual Fund', 'Time Deposit', 'Equity Fund', 'Insurance', 'Credit Card', 'Personal Loan'] as const;
export const initOut = (aid: string): OutForm => ({ aid, outcome: '', remarks: '', nextFu: '', fuTime: '', why: '', cs: 'pending', product: '', amt: '', touched: false, busy: false, err: '', done: null, xc: '', xf: {}, rid: '', rsend: '' });

export interface OutErrors { outcome?: string; remarks?: string; nextFu?: string; cs?: string; product?: string; amt?: string; xc?: string; xf?: XErrors }
export function outErr(O: Pick<OutForm, 'outcome' | 'remarks' | 'nextFu' | 'cs' | 'product' | 'amt'> & Partial<Pick<OutForm, 'xc' | 'xf'>>): OutErrors {
  const e: OutErrors = {};
  if (!O.outcome) e.outcome = 'v.req';
  if (O.remarks.length > 500) e.remarks = 'v.max';
  if (O.outcome === 'follow_up' && !O.nextFu) e.nextFu = 'v.fu';
  else if (O.nextFu && (isNaN(Date.parse(O.nextFu)) || O.nextFu < TODAY)) e.nextFu = 'v.fudate';
  if (O.outcome === 'converted' && O.cs !== 'converted') e.cs = 'v.combo';
  if (O.cs === 'converted') { if (!O.product) e.product = 'v.prod'; if (!(Number(O.amt) > 0)) e.amt = 'v.amt'; }
  if (O.outcome === 'agreed') { if (!O.xc) e.xc = 'v.req'; else { const x = xErr(O.xc as ProductCat, O.xf ?? {}); if (Object.keys(x).length) e.xf = x; } }
  return e;
}
/** Picking the Outcome select (prototype 'fsel' on out.outcome): Converted pre-selects the conversion status and the opportunity's product. */
export function outPick(O: OutForm, outcome: string, oppProduct: string, rec: Pick<XRec, 'xc' | 'xf'> | null = null): OutForm {
  const n: OutForm = { ...O, outcome, err: '', why: okWhy(outcome, O.why) };
  if (outcome === 'converted') { n.cs = 'converted'; if (!n.product) n.product = oppProduct; } else if (n.cs === 'converted') n.cs = 'pending';
  if (outcome === 'agreed') { n.cs = 'pending'; if (!n.xc) { if (rec) { n.xc = rec.xc; n.xf = { ...rec.xf }; } else { n.xc = OPP_CAT[oppProduct] ?? ''; n.xf = n.xc ? xInit(n.xc as ProductCat) : {}; } } }   // rule XR-13: the selected recommendation first, else the category of the opportunity
  return n;
}
/** The server-side check of the save (prototype api('activity-outcome') callback): the error code, or null. */
export const outCheck = (A: Pick<Activity, 'state'>, duplicate: boolean): string | null => (duplicate || A.state === 'done' ? 'duplicate' : null);
export interface OutEffect { act: Activity; out: Outcome; status: string; followUp: Activity | null }
export function outEffect(O: OutForm, A: Activity, o: Opportunity, acts: readonly Activity[], outs: readonly Outcome[]): OutEffect {
  const conv = O.cs === 'converted';
  const act: Activity = { ...A, state: 'done', outcome: O.outcome, done: TODAY };
  const out: Outcome = { id: pad('OUT', outs.length + 1), aid: A.id, oi: A.oi, key: O.outcome, remarks: O.remarks, nextFu: O.nextFu, cs: O.cs, product: conv ? O.product : '', amt: conv ? Number(O.amt) : 0, date: TODAY, recIds: A.recIds || null };
  const why = okWhy(O.outcome, O.why), fuAt = O.outcome === 'follow_up' ? okTime(O.fuTime) : '';
  if (why) out.why = why;
  if (fuAt) out.fuAt = fuAt;
  const status = O.outcome === 'converted' ? 'completed' : O.outcome === 'not_interested' ? 'dismissed' : o.status !== 'completed' ? 'in_progress' : o.status;
  const followUp: Activity | null = O.outcome === 'follow_up'
    ? { id: nextActId(acts), oi: A.oi, ch: A.ch as Channel, due: O.nextFu, at: fuAt || '09:00', state: 'followup', title: '', kind: 'follow', notes: '', rm: A.rm, created: TODAY, outcome: '' } : null;
  return { act, out, status, followUp };
}
export const analytics = (acts: readonly Activity[], outs: readonly Outcome[]) => ({ done: acts.filter((a) => a.state === 'done').length, conv: outs.filter((o) => o.key === 'converted').length, amt: outs.reduce((n, o) => n + (o.amt || 0), 0) });

// ---- reschedule
export interface RscForm { ids: string[]; dt: string; touched: boolean; err: string }
/** openResched: the open (not done) activities of the selection that are in scope, or null when none. */
export function rscOpen(ids: readonly string[], acts: readonly Activity[], role: RoleKey, sessName: string | null, f: AccessFlags): RscForm | null {
  const as = ids.map((id) => acts.find((a) => a.id === id)).filter((a): a is Activity => !!a && a.state !== 'done' && inScope(role, a.rm, sessName, f));
  if (!as.length) return null;
  const a = as[0]!;
  return { ids: as.map((x) => x.id), dt: (diff(a.due) < 0 ? TODAY : a.due) + 'T' + (a.at || '09:00'), touched: false, err: '' };
}
export function rscErr(R: Pick<RscForm, 'dt'>): string {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(R.dt || '');
  return !R.dt ? 'v.req' : (!m || m[1]! < TODAY) ? 'v.date' : '';
}
/** The RM whose open activity already sits at the requested slot (outside the selection), or null. */
export function rscClash(R: Pick<RscForm, 'ids' | 'dt'>, acts: readonly Activity[]): string | null {
  const d = R.dt.slice(0, 10), at = R.dt.slice(11);
  const as = R.ids.map((id) => acts.find((a) => a.id === id)).filter((a): a is Activity => !!a);
  const c = as.find((a) => acts.some((x) => !R.ids.includes(x.id) && x.rm === a.rm && x.due === d && x.at === at && x.state !== 'done'));
  return c ? c.rm : null;
}
