// Execution request (rules XR-01 to XR-11): the fields of a request for each of the eight product categories. The columns are a GUESS of the execution teams (owner decision 2026-11-10): they are
// configuration, one list per category, never written into a component. A label is the i18n key `xr.f.<key>` (`xr.f.product.<cat>` for the product), an option `xr.o.<key>.<value>`.
import type { ProductCat } from '../products/taxonomy.ts';

export type XFType = 'product' | 'text' | 'num' | 'money' | 'int' | 'select' | 'date' | 'bool' | 'account';
export interface XField {
  k: string; type: XFType; /** required to save */ req?: boolean; /** options of a select */ opts?: readonly string[];
  /** a required field that must be true (a confirmation: the prospectus was given) */ must?: boolean;
  /** required only when another field has the value: [field, value] */ reqIf?: readonly [string, string];
  /** where the field is shown: the form and the email, or the email only (a value the system makes) */ out?: 'both' | 'email';
  /** the field exists only when another field has one of these values: [field, value or values] (the redemption of a fund has no prospectus) */ showIf?: readonly [string, string | readonly string[]];
  /** the value of the select that is chosen first */ def?: string;
}

const A = (k: string, extra: Partial<XField> = {}): XField => ({ k, type: 'account', req: true, ...extra });
const P: XField = { k: 'product', type: 'product', req: true };
/** The order type (rule XR-15, owner decision 2026-11-10): what the customer asked for. A recommendation is not always a purchase; the options are those of the category. */
const O = (opts: readonly string[]): XField => ({ k: 'order', type: 'select', req: true, opts, def: opts[0] });
const CUR = ['IDR', 'USD'] as const, SIDE = ['buy', 'sell'] as const, BUY = { showIf: ['order', 'purchase'] } as const;

/** The fields below the common block of the email (request id, CIF, RM, date), in the order of the email. */
export const EXEC_SCHEMA: Readonly<Record<ProductCat, readonly XField[]>> = {
  mf: [P, O(['purchase', 'redemption', 'switch']), { k: 'ptype', type: 'select', req: true, opts: ['onetime', 'regular'], def: 'onetime', ...BUY }, { k: 'amount', type: 'money', req: true }, A('srcacct', BUY), { k: 'prospectus', type: 'bool', req: true, must: true, ...BUY }, { k: 'riskmatch', type: 'text', out: 'email', showIf: ['order', ['purchase', 'switch']] }],
  bond: [P, O(['purchase', 'sale']), { k: 'market', type: 'select', req: true, opts: ['primary', 'secondary'], def: 'primary' }, { k: 'nominal', type: 'money', req: true }, { k: 'yield', type: 'text', out: 'email' }, { k: 'offerEnds', type: 'date' }, A('srcacct', BUY)],
  casa: [P, O(['opening']), { k: 'acctType', type: 'select', req: true, opts: ['savings', 'current'], def: 'savings' }, { k: 'currency', type: 'select', req: true, opts: CUR, def: 'IDR' }, { k: 'initDeposit', type: 'money', req: true }, A('fundedFrom')],
  td: [P, O(['placement', 'withdrawal']), { k: 'amount', type: 'money', req: true }, { k: 'currency', type: 'select', req: true, opts: CUR, def: 'IDR' }, { k: 'tenor', type: 'select', req: true, opts: ['1', '3', '6', '12'], def: '3', showIf: ['order', 'placement'] }, { k: 'rollover', type: 'select', req: true, opts: ['principal', 'principalInterest', 'none'], def: 'principal', showIf: ['order', 'placement'] }, A('intTo')],
  fx: [P, O(SIDE), { k: 'ftype', type: 'select', req: true, opts: ['spot', 'forward'], def: 'spot' }, { k: 'amount', type: 'money', req: true }, { k: 'rate', type: 'num', req: true }, { k: 'valueDate', type: 'date', req: true }],
  stock: [P, O(SIDE), { k: 'qty', type: 'int', req: true }, { k: 'otype', type: 'select', req: true, opts: ['market', 'limit'], def: 'market' }, { k: 'limitPrice', type: 'money', reqIf: ['otype', 'limit'] }, { k: 'validUntil', type: 'date' }],
  gold: [P, O(SIDE), { k: 'qty', type: 'int', req: true }, { k: 'otype', type: 'select', req: true, opts: ['market', 'limit'], def: 'market' }, { k: 'limitPrice', type: 'money', reqIf: ['otype', 'limit'] }, { k: 'validUntil', type: 'date' }],
  bancas: [P, O(['purchase', 'surrender']), { k: 'premium', type: 'money', req: true, ...BUY }, { k: 'freq', type: 'select', req: true, opts: ['monthly', 'quarterly', 'annual'], def: 'annual', ...BUY }, { k: 'holder', type: 'select', req: true, opts: ['customer', 'other'], def: 'customer', ...BUY }, { k: 'benef', type: 'bool', ...BUY }],
  credit: [P, O(['application']), { k: 'limit', type: 'money', req: true }, { k: 'delivery', type: 'select', req: true, opts: ['branch', 'courier'], def: 'branch' }, { k: 'incomeDocs', type: 'bool', req: true, must: true }],
};
/** The field whose value is the amount of the request (the number the source system is matched against, XR-07); the others have none or compute it. */
export const EXEC_AMOUNT: Readonly<Record<ProductCat, string | null>> = { mf: 'amount', bond: 'nominal', casa: 'initDeposit', td: 'amount', fx: 'amount', stock: null, gold: null, bancas: 'premium', credit: 'limit' };
/** The source system whose data confirms a request of the category (XR-07). */
export const EXEC_SOURCE: Readonly<Record<ProductCat, string>> = { mf: 'Transaction System', bond: 'Transaction System', stock: 'Transaction System', gold: 'Transaction System', fx: 'Transaction System', casa: 'Core Banking', td: 'Core Banking', credit: 'Core Banking', bancas: 'Insurance System' };

export type XVals = Record<string, string | boolean>;
export type XErrors = Record<string, string>;
/** Whether a field exists for these values (`showIf`): a field with no condition always does. */
export const fieldShown = (f: XField, v: XVals): boolean => { if (!f.showIf) return true; const w = f.showIf[1], x = v[f.showIf[0]]; return typeof x === 'string' && (typeof w === 'string' ? x === w : w.includes(x)); };
/** The fields the RM fills: the schema without the values the system makes. */
export const formFields = (cat: ProductCat): readonly XField[] => EXEC_SCHEMA[cat].filter((f) => f.out !== 'email');
/** The first values of a form: the selects have their default, the rest is empty. */
export function xInit(cat: ProductCat): XVals {
  const v: XVals = {};
  formFields(cat).forEach((f) => { v[f.k] = f.type === 'bool' ? false : f.def ?? ''; });
  return v;
}
const filled = (f: XField, v: string | boolean | undefined): boolean => (f.type === 'bool' ? v === true : typeof v === 'string' && v.trim() !== '');
/** Rule XR-03: a required field is filled, a confirmation is ticked, a number is a positive number, an account is the last four digits, a date is a date. Returns the message key of each wrong field. */
export function xErr(cat: ProductCat, v: XVals): XErrors {
  const e: XErrors = {};
  for (const f of formFields(cat)) {
    if (!fieldShown(f, v)) continue;
    const x = v[f.k], need = !!f.req || (!!f.reqIf && v[f.reqIf[0]] === f.reqIf[1]);
    if (need && !filled(f, x)) { e[f.k] = f.must ? 'xr.v.must' : 'v.req'; continue; }
    if (typeof x !== 'string' || x.trim() === '') continue;
    if ((f.type === 'money' || f.type === 'int' || f.type === 'num') && !(Number(x.replace(/,/g, '')) > 0)) e[f.k] = 'v.amt';
    else if (f.type === 'int' && !Number.isInteger(Number(x))) e[f.k] = 'v.amt';
    else if (f.type === 'account' && !/^\d{4}$/.test(x)) e[f.k] = 'xr.v.acct';
    else if (f.type === 'date' && isNaN(Date.parse(x))) e[f.k] = 'v.fudate';
  }
  return e;
}
/** The amount of a request in the unit of its field (rupiah, or the foreign amount of an FX request), or null when the category has none (a stock order at the market). */
export function xAmount(cat: ProductCat, v: XVals): number | null {
  const k = EXEC_AMOUNT[cat];
  if (k) { const n = Number(String(v[k] ?? '').replace(/,/g, '')); return n > 0 ? n : null; }
  if (cat === 'stock') { const q = Number(v.qty), p = Number(String(v.limitPrice ?? '').replace(/,/g, '')); return v.otype === 'limit' && q > 0 && p > 0 ? q * 100 * p : null; }
  return null;
}
/** The amount in rupiah (the Outcome of a confirmed request keeps it in billions): an FX request is the foreign amount times the rate. */
export function xRupiah(cat: ProductCat, v: XVals): number {
  const a = xAmount(cat, v); if (a == null) return 0;
  if (cat === 'fx') { const r = Number(v.rate); return String(v.product ?? '').includes('IDR') && r > 0 ? a * r : a; }
  return a;
}
