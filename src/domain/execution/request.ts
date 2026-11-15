// Execution request (rules XR-01, XR-02, XR-08, XR-09): what Kora keeps when the RM saves "customer agreed". Pure: the date is an argument, a command returns the new state.
// Statuses kept: sent (= waiting for the confirmation), failed, confirmed, cancelled. Overdue is NOT kept: it is a sent request whose due date has passed (`xShown`).
import { addDays } from '../../lib/text.ts';
import type { ProductCat } from '../products/taxonomy.ts';
import { riskFits } from '../risk/scale.ts';
import { xAmount, xRupiah, type XVals } from './schema.ts';

export type XStatus = 'sent' | 'failed' | 'confirmed' | 'cancelled';
/** What the screens show: waiting and overdue are both a sent request. */
export type XShown = 'failed' | 'waiting' | 'overdue' | 'confirmed' | 'cancelled';
export type XEventKind = 'agreed' | 'sent' | 'failed' | 'resent' | 'confirmed' | 'cancelled';
export interface XEvent { at: string; k: XEventKind; by: string; /** the reason of a failure or a cancel */ note?: string }
export interface ExecutionRequest {
  id: string; oppId: string; actId: string; cid: string; /** the CIF the email shows (derived from the customer id until the source gives it) */ cif: string; rm: string;
  cat: ProductCat; /** the code of the product of the catalogue */ code: string; fields: XVals; /** the amount in the unit of its field, null when the category has none */ amount: number | null; /** the amount in rupiah */ rupiah: number;
  status: XStatus; agreedAt: string; dueAt: string; sentAt: string | null; confirmedAt: string | null; /** the id of the source record that confirmed it */ confirmRef: string | null;
  /** how many source records fit it when there is more than one (XR-07) */ cands: number; events: XEvent[];
}
/** One record of a source system (the simulation of the feed of the production adapter, XR-07). */
export interface SourceRec { id: string; src: string; cid: string; code: string; amount: number | null; date: string }
export interface XMail {
  id: string; req: string; at: string; kind: 'request' | 'test'; cat: ProductCat; to: string; cc: readonly string[]; subject: string; lang: 'en' | 'id'; ok: boolean; reason?: string;
  /** what was sent: the common block, the title of the group, the rows of the category and the closing line (rule XR-05) */ common: readonly (readonly [string, string])[]; group: string; rows: readonly (readonly [string, string])[]; foot: string;
}
export interface ExecState { reqs: ExecutionRequest[]; mail: XMail[]; feed: SourceRec[]; seq: number; mseq: number; fseq: number; /** the demo gateway refuses every email (the Administrator's switch, XR-05) */ mailFail: boolean }
export const emptyExec = (): ExecState => ({ reqs: [], mail: [], feed: [], seq: 0, mseq: 0, fseq: 0, mailFail: false });

// ---- working days (XR-06, XR-08): Saturday and Sunday do not count; the bank holidays are a production item
export const isWorkDay = (iso: string): boolean => { const d = new Date(iso + 'T00:00:00Z').getUTCDay(); return d !== 0 && d !== 6; };
export function addWorkDays(iso: string, n: number): string {
  let d = iso, left = n;
  while (left > 0) { d = addDays(d, 1); if (isWorkDay(d)) left--; }
  return d;
}
/** The working days in the interval (a, b]. */
export function workDaysBetween(a: string, b: string): number {
  let n = 0, d = a;
  while (d < b) { d = addDays(d, 1); if (isWorkDay(d)) n++; }
  return n;
}

/** The CIF of a customer: seven digits made from the customer id. The CRM does not send it yet (a production item). */
export function cifOf(cid: string): string {
  const n = Number(cid.replace(/\D/g, '')) || 0;
  return String(10000 + ((n * 7919 + 23481) % 89999)).padStart(7, '0');
}
export const reqId = (n: number): string => 'REQ-' + String(n).padStart(4, '0');

export function xShown(r: Pick<ExecutionRequest, 'status' | 'dueAt'>, today: string): XShown {
  if (r.status === 'sent') return today > r.dueAt ? 'overdue' : 'waiting';
  return r.status;
}
/** The requests the opportunity can still wait for: not confirmed and not cancelled. */
export const xOpen = (r: Pick<ExecutionRequest, 'status'>): boolean => r.status === 'sent' || r.status === 'failed';

export interface XNew { oppId: string; actId: string; cid: string; rm: string; cat: ProductCat; fields: XVals; today: string; /** working days to confirm */ within: number }
/** Rule XR-01: "customer agreed" makes a request. It starts failed-or-sent in `xrSend`; here it is created with the first event. */
export function xrCreate(st: ExecState, n: XNew): { st: ExecState; req: ExecutionRequest } {
  const seq = st.seq + 1;
  const req: ExecutionRequest = {
    id: reqId(seq), oppId: n.oppId, actId: n.actId, cid: n.cid, cif: cifOf(n.cid), rm: n.rm, cat: n.cat, code: String(n.fields.product ?? ''), fields: { ...n.fields },
    amount: xAmount(n.cat, n.fields), rupiah: xRupiah(n.cat, n.fields), status: 'failed', agreedAt: n.today, dueAt: addWorkDays(n.today, Math.max(1, n.within)), sentAt: null, confirmedAt: null, confirmRef: null, cands: 0,
    events: [{ at: n.today, k: 'agreed', by: n.rm }],
  };
  return { st: { ...st, seq, reqs: [...st.reqs, req] }, req };
}
const put = (st: ExecState, r: ExecutionRequest): ExecState => ({ ...st, reqs: st.reqs.map((x) => (x.id === r.id ? r : x)) });
/** The email of the request went (ok) or did not (the reason): sent, or failed with the reason. The due date counts from the day it was sent. */
export function xrMailed(st: ExecState, id: string, ok: boolean, today: string, within: number, by: string, reason?: string, resend = false): ExecState {
  const r = st.reqs.find((x) => x.id === id); if (!r) return st;
  const ev: XEvent = ok ? { at: today, k: resend ? 'resent' : 'sent', by } : { at: today, k: 'failed', by, note: reason };
  return put(st, { ...r, status: ok ? 'sent' : 'failed', sentAt: ok ? today : r.sentAt, dueAt: ok ? addWorkDays(today, Math.max(1, within)) : r.dueAt, cands: ok ? r.cands : 0, events: [...r.events, ev] });
}
/** Rule XR-07: the source record confirmed the request. */
export function xrConfirm(st: ExecState, id: string, ref: string, today: string, by: string): ExecState {
  const r = st.reqs.find((x) => x.id === id); if (!r || (r.status !== 'sent' && r.status !== 'failed')) return st;
  return put(st, { ...r, status: 'confirmed', confirmedAt: today, confirmRef: ref, cands: 0, events: [...r.events, { at: today, k: 'confirmed', by }] });
}
/** Rule XR-01: the RM cancels a request that is not confirmed, with a reason; the opportunity goes back to in progress. */
export function xrCancel(st: ExecState, id: string, reason: string, today: string, by: string): ExecState {
  const r = st.reqs.find((x) => x.id === id); if (!r || !xOpen(r) || !reason.trim()) return st;
  return put(st, { ...r, status: 'cancelled', events: [...r.events, { at: today, k: 'cancelled', by, note: reason.trim() }] });
}
export const xrOf = (st: ExecState, oppId: string): ExecutionRequest[] => st.reqs.filter((r) => r.oppId === oppId);
/** Rule XR-12: the opportunity has a request that is not confirmed or cancelled, so it cannot be acted on again (the RM resends or cancels the request first). */
export const xrAwaiting = (st: Pick<ExecState, 'reqs'>, oppId: string): boolean => st.reqs.some((r) => r.oppId === oppId && xOpen(r));
/** The request that decides the status of an opportunity: the newest that is not cancelled. */
export const xrLive = (st: ExecState, oppId: string): ExecutionRequest | undefined => xrOf(st, oppId).filter((r) => r.status !== 'cancelled').slice(-1)[0];

/** Rule XR-04: the check of the risk profile of the customer against the product. '' = fits (or the product has no profile), 'exp' = the profile has expired, 'high' = the product is riskier than the profile. */
export function riskCheck(profile: string, validUntil: string, productRisk: number, today: string): '' | 'exp' | 'high' {
  if (!(productRisk > 0)) return '';
  if (validUntil < today) return 'exp';
  return riskFits(productRisk, profile) ? '' : 'high';
}
