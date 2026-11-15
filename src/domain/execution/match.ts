// Automatic confirmation (rule XR-07): Kora does not ask anyone to confirm. When the source system shows the purchase, the request is confirmed. The key is the customer, the product, the amount (within
// a tolerance) and a date on or after the day the customer agreed. Exactly one record confirms; none leaves the request waiting; more than one does NOT confirm: the RM picks (`xrConfirm` with the record).
// The records of the demo are made by `simFeed` (the Administrator's "Simulate source load"); the adapter of the production source systems comes in their place (a production item).
import { xrConfirm, type ExecState, type ExecutionRequest, type SourceRec } from './request.ts';
import { EXEC_SOURCE } from './schema.ts';

export const MATCH_TOL = 0.01;
export const amountFits = (a: number | null, b: number | null): boolean => a == null || b == null || Math.abs(a - b) <= a * MATCH_TOL;
/** The records of the source that fit the request and are not taken by a confirmed one. */
export function candidatesOf(r: ExecutionRequest, st: Pick<ExecState, 'feed' | 'reqs'>): SourceRec[] {
  const used = new Set(st.reqs.filter((x) => x.status === 'confirmed' && x.confirmRef).map((x) => x.confirmRef));
  return st.feed.filter((f) => f.src === EXEC_SOURCE[r.cat] && f.cid === r.cid && f.code === r.code && f.date >= r.agreedAt && !used.has(f.id) && amountFits(r.amount, f.amount));
}
export interface MatchResult { st: ExecState; confirmed: string[]; ambiguous: string[] }
/** Confirms the requests that wait (a request whose email did not go is not waited for) and flags the ones with several fitting records. */
export function matchRequests(st0: ExecState, today: string): MatchResult {
  let st = st0; const confirmed: string[] = [], ambiguous: string[] = [];
  for (const r0 of st0.reqs) {
    const r = st.reqs.find((x) => x.id === r0.id)!; if (r.status !== 'sent') continue;
    const c = candidatesOf(r, st);
    if (c.length === 1) { st = xrConfirm(st, r.id, c[0]!.id, today, 'system'); confirmed.push(r.id); }
    else { if (c.length > 1) ambiguous.push(r.id); if (r.cands !== c.length) st = { ...st, reqs: st.reqs.map((x) => (x.id === r.id ? { ...x, cands: c.length } : x)) }; }
  }
  return { st, confirmed, ambiguous };
}
/** The Administrator's "Simulate source load": a record for every waiting request that is at least a day old, except every fourth (it stays waiting, so that the screens show it). Deterministic. */
export function simFeed(st: ExecState, today: string): { st: ExecState; added: number } {
  let fseq = st.fseq; const feed = [...st.feed];
  st.reqs.filter((r) => r.status === 'sent' && r.agreedAt < today).forEach((r, i) => {
    if (i % 4 === 3 || feed.some((f) => f.cid === r.cid && f.code === r.code && f.date >= r.agreedAt)) return;
    feed.push({ id: 'SRC-' + String(++fseq).padStart(4, '0'), src: EXEC_SOURCE[r.cat], cid: r.cid, code: r.code, amount: r.amount, date: today });
  });
  return { st: { ...st, feed, fseq }, added: feed.length - st.feed.length };
}
