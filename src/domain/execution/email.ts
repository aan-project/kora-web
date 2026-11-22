// The email of an execution request (rules XR-05, XR-06). One format per category: a fixed subject, the common block (request id, CIF, RM, the day the customer agreed), the fields of the category and one closing line;
// no free text. It carries only what the execution needs: never the phone, the remarks of the RM, the detail of the risk profile, a medical detail, the income or an account number that is not masked.
// `EmailSender` is the seam of the production gateway: the demo one only writes the mailbox the Administrator reads, and fails when the scenario says so.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { DIRECTORY, infoOf } from '../products/directory.ts';
import { BUILTIN_SUBS, subLabel, type ProductCat } from '../products/taxonomy.ts';
import type { ExecutionRequest, XMail } from './request.ts';
import { EXEC_AMOUNT, EXEC_SCHEMA, fieldShown, type XField, type XVals } from './schema.ts';
import type { XRoute } from './routing.ts';

export interface EmailMsg { to: string; cc: readonly string[]; subject: string; common: readonly (readonly [string, string])[]; group: string; rows: readonly (readonly [string, string])[]; foot: string }
export type SendResult = { ok: true; id: string } | { ok: false; reason: 'noroute' | 'gateway' };
export interface EmailSender { send(m: EmailMsg): SendResult }

const T = (lang: Lang, k: string): string => translate(lang, k);
const num = (n: number, lang: Lang): string => n.toLocaleString(lang === 'id' ? 'id-ID' : 'en-GB', { maximumFractionDigits: 4 });
/** The currency of the amount of a request: the chosen one for a deposit or an account, the base of the pair for FX, rupiah otherwise. */
export function currencyOf(cat: ProductCat, v: XVals): string {
  if (cat === 'td' || cat === 'casa') return String(v.currency || 'IDR');
  if (cat === 'fx') { const n = infoOf(String(v.product ?? ''))?.en ?? ''; return /^[A-Z]{3}/.test(n) ? n.slice(0, 3) : 'USD'; }
  return 'IDR';
}
const money = (x: string, cur: string, lang: Lang): string => { const n = Number(x.replace(/,/g, '')); return (cur === 'IDR' ? 'Rp ' : cur + ' ') + num(n, lang); };
/** A value as the email shows it. A field of the schema is formatted by its type; nothing outside the schema reaches the email (XR-05). */
export function fieldText(cat: ProductCat, f: XField, v: XVals, lang: Lang): string {
  const x = v[f.k];
  if (f.type === 'bool') return T(lang, x === true ? 'xr.yes' : 'xr.no');
  if (typeof x !== 'string' || x === '') return '';
  if (f.type === 'product') { const p = infoOf(x); return p ? (lang === 'id' ? p.id : p.en) : x; }
  if (f.type === 'account') return '••••' + x.slice(-4);
  if (f.type === 'date') return dfmt(x, lang);
  if (f.type === 'select') return T(lang, 'xr.o.' + f.k + '.' + x);
  if (f.type === 'int') return num(Number(x), lang) + ' ' + T(lang, 'xr.lots');
  if (f.type === 'num') return num(Number(x.replace(/,/g, '')), lang);
  if (f.type === 'money') { let t = money(x, f.k === 'premium' ? 'IDR' : currencyOf(cat, v), lang); if (f.k === 'premium') t += ' / ' + T(lang, 'xr.u.' + v.freq); return t; }
  return x;
}
/** The rows of the category: the schema in order; a value the system makes (the risk match, the reference yield) comes from the request and the catalogue; an empty value has no row. */
export function categoryEntries(r: Pick<ExecutionRequest, 'cat' | 'fields' | 'code'>, lang: Lang): { k: string; label: string; value: string }[] {
  const info = infoOf(r.code), rows: { k: string; label: string; value: string }[] = [];
  for (const f of EXEC_SCHEMA[r.cat]) {
    if (!fieldShown(f, r.fields)) continue;
    let val = '';
    if (f.k === 'riskmatch') val = T(lang, 'xr.o.riskmatch.match');
    else if (f.k === 'yield') val = info && info.m.yieldP != null ? num(Number(info.m.yieldP), lang) + '% p.a.' : '';
    else val = fieldText(r.cat, f, r.fields, lang);
    if (val) rows.push({ k: f.k, label: T(lang, f.k === 'product' ? 'xr.f.product.' + r.cat : 'xr.f.' + f.k), value: val });
  }
  return rows;
}
export const categoryRows = (r: Pick<ExecutionRequest, 'cat' | 'fields' | 'code'>, lang: Lang): [string, string][] => categoryEntries(r, lang).map((e) => [e.label, e.value]);
/**
 * What a request shows (rule XR-14, owner decision 2026-11-10): ONE list of rows for the card on the Opportunity detail and for the email, so both show the same data under the same names: Asset class and
 * Sub asset class first, then the rows of the category. The card shows the product in its own header (`withProduct` false leaves the row out); the email keeps it. Privacy (XR-05) is unchanged.
 */
export function summaryRows(r: Pick<ExecutionRequest, 'cat' | 'fields' | 'code'>, lang: Lang, withProduct = true): [string, string][] {
  const info = infoOf(r.code), rows: [string, string][] = [[T(lang, 'xr.f.assetClass'), T(lang, 'pd.cat.' + r.cat)]];
  if (info && (BUILTIN_SUBS[r.cat] as readonly string[]).includes(info.sub)) rows.push([T(lang, 'xr.f.subClass'), subLabel(r.cat, info.sub, [], lang, (k) => T(lang, k))]);
  const own = categoryRows(r, lang), productLabel = T(lang, 'xr.f.product.' + r.cat);
  return rows.concat(withProduct ? own : own.filter((x) => x[0] !== productLabel));
}
/**
 * The card of a request (rule XR-14, layout 2.59): the product, the order type and the amount are its header; the rest is the grid of rows (Asset class, Sub class, then the fields of the category that are
 * not the product, the order type or the amount). The email keeps every row (`summaryRows`), so card and email show the same data under the same names.
 */
export function summaryParts(r: Pick<ExecutionRequest, 'cat' | 'fields' | 'code'>, lang: Lang): { order: [string, string] | null; rows: [string, string][] } {
  const own = categoryEntries(r, lang), amountKey = EXEC_AMOUNT[r.cat], head = own.find((e) => e.k === 'order');
  const skip = new Set(['product', 'order', ...(amountKey ? [amountKey] : [])]);
  return { order: head ? [head.label, head.value] : null, rows: summaryRows(r, lang).filter((x) => !own.some((e) => skip.has(e.k) && e.label === x[0] && e.value === x[1])) };
}
/** The product of a request as the header of the card shows it: the name in the language of the person, the code and the slug of the issuer (for the logo). */
export function summaryProduct(r: Pick<ExecutionRequest, 'code'>, lang: Lang): { name: string; code: string; issuer: string } {
  const p = infoOf(r.code);
  return { name: p ? (lang === 'id' ? p.id : p.en) : r.code, code: r.code, issuer: p?.issuer ?? '' };
}
/** Rule XR-05: the email of a request for a route. The cc is the RM and the Branch Manager. */
export function buildEmail(r: ExecutionRequest, route: XRoute, lang: Lang, supervisor: string): EmailMsg {
  return {
    to: route.email.trim(), cc: ['RM ' + r.rm, supervisor || T(lang, 'xr.sup')], subject: fill(T(lang, 'xr.sub.' + r.cat), { id: r.id }),
    common: [[T(lang, 'xr.c.cif'), r.cif], [T(lang, 'xr.c.rm'), r.rm], [T(lang, 'xr.c.date'), dfmt(r.agreedAt, lang)]],
    group: T(lang, 'xr.grp.' + r.cat), rows: summaryRows(r, lang), foot: T(lang, 'xr.foot.' + r.cat),
  };
}
/** The test email of a route: the same format with a made-up request, so that the team can see what it will get. */
export function testEmail(cat: ProductCat, route: XRoute, lang: Lang): EmailMsg {
  const fields: XVals = {};
  for (const f of EXEC_SCHEMA[cat]) fields[f.k] = f.type === 'bool' ? true : f.type === 'select' ? f.opts![0]! : f.type === 'account' ? '0000' : f.type === 'date' ? '2026-12-01' : f.type === 'product' ? (DIRECTORY.find((x) => x.category === cat)?.code ?? '') : f.type === 'text' ? '' : '1000000';
  const r: ExecutionRequest = { id: 'REQ-TEST', oppId: '', actId: '', cid: 'CUS-0000', cif: '0000000', rm: 'Test', cat, code: '', fields, amount: null, rupiah: 0, status: 'sent', agreedAt: '2026-10-03', dueAt: '2026-10-05', sentAt: null, confirmedAt: null, confirmRef: null, cands: 0, events: [] };
  return { ...buildEmail(r, route, lang, ''), subject: '[TEST] ' + T(lang, 'xr.sub.' + cat).replace(/ \{id\}$/, '') };
}
/** The demo sender: no SMTP. It refuses an empty address (no route) and a gateway that the scenario made fail. */
export function demoSender(opt: { fail?: boolean } = {}): EmailSender {
  let n = 0;
  return { send: (m) => (!m.to ? { ok: false, reason: 'noroute' } : opt.fail ? { ok: false, reason: 'gateway' } : { ok: true, id: 'MSG-' + String(++n).padStart(4, '0') }) };
}
/** The mailbox row of a sent (or refused) message. */
export function mailRow(id: string, req: string, kind: 'request' | 'test', cat: ProductCat, at: string, lang: Lang, m: EmailMsg, res: SendResult): XMail {
  return { id, req, at, kind, cat, to: m.to, cc: m.cc, subject: m.subject, lang, ok: res.ok, reason: res.ok ? undefined : res.reason, common: m.common, group: m.group, rows: m.rows, foot: m.foot };
}

/** The amount of a request as the cards show it: rupiah in full, or the foreign amount with its currency; '—' when there is none. */
export function amountText(r: Pick<ExecutionRequest, 'cat' | 'fields' | 'amount'>, lang: Lang): string {
  if (r.amount == null) return '—';
  const cur = currencyOf(r.cat, r.fields);
  return (cur === 'IDR' ? 'Rp ' : cur + ' ') + num(r.amount, lang);
}
