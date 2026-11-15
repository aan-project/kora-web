// The basic derived features that no feature of `ACT_FEATURES` or `ENT_FEATURES` already does (rule FT-01): transaction counts, days since the last investment purchase, the cash balance over a window, the change of the
// value of the customer and its equity share. Customer level, pure, deterministic over the live demo date; the history that does not cover the window is "not available" (rule FT-02, the principle of DQ-01 to DQ-08).
import { balMin, dayN, inDays, live, r9, sum, T, txnCover, txOf, type ActCtx, type ValSnap } from '../entities/activity.ts';
import type { FV } from '../entities/features.ts';
import { na, ok, type Res } from '../entities/types.ts';

export type BaseFn = (cid: string, c: ActCtx) => FV;
const count = (days: number): BaseFn => (cid, c) => { const g = txnCover(cid, c, days); return g.ok ? ok(txOf(cid, c).filter((t) => live(t) && inDays(t.at, c, -(days - 1), 0)).length) : g; };
const prev60 = (cid: string, c: ActCtx): Res<number> => { const g = txnCover(cid, c, 120); return g.ok ? ok(txOf(cid, c).filter((t) => live(t) && inDays(t.at, c, -119, -60)).length) : g; };
const cur60 = (cid: string, c: ActCtx): Res<number> => { const g = txnCover(cid, c, 120); return g.ok ? ok(txOf(cid, c).filter((t) => live(t) && inDays(t.at, c, -59, 0)).length) : g; };
const change60: BaseFn = (cid, c) => { const a = cur60(cid, c), b = prev60(cid, c); return !a.ok ? a : !b.ok ? b : b.v === 0 ? na('zero') : ok(r9((a.v - b.v) / b.v * 100)); };
const invest30: BaseFn = (cid, c) => { const g = txnCover(cid, c, 30); return g.ok ? ok(txOf(cid, c).filter((t) => live(t) && t.kind === 'investment_purchase' && inDays(t.at, c, -29, 0)).length) : g; };
/** The days since the latest investment purchase; none in the history is "none" (not a number of days). */
const daysSince: BaseFn = (cid, c) => {
  const f = c.a.cover.find((x) => x.cid === cid)?.txnFrom; if (!f) return na('history');
  const l = txOf(cid, c).filter((t) => live(t) && t.kind === 'investment_purchase' && dayN(t.at) <= T(c)).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  return l ? ok(T(c) - dayN(l.at)) : na('none');
};
const balAvg = (days: number): BaseFn => (cid, c) => {
  const rows = new Map(c.a.balances.filter((b) => b.cid === cid).map((b) => [dayN(b.date) - T(c), b.cash] as const)), v: number[] = [];
  for (let d = -(days - 1); d <= 0; d++) { const x = rows.get(d); if (x === undefined) return na('history'); v.push(x); }
  return ok(r9(sum(v) / days));
};
const total = (s: ValSnap): number => r9(s.equity + s.fixedIncome + s.cash + s.other);
/** The snapshot `days` ago: the latest one dated on or before that day and not older than 30 days more. */
const startSnap = (cid: string, c: ActCtx, days: number): ValSnap | undefined => c.a.snaps.filter((s) => s.cid === cid && dayN(s.date) <= T(c) - days && dayN(s.date) >= T(c) - days - 30).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
const endSnap = (cid: string, c: ActCtx): ValSnap | undefined => c.a.snaps.find((s) => s.cid === cid && dayN(s.date) === T(c));
const aumChange = (days: number): BaseFn => (cid, c) => {
  const a = startSnap(cid, c, days); if (!a) return na('history'); const b = endSnap(cid, c); if (!b) return na('missing');
  return total(a) === 0 ? na('zero') : ok(r9((total(b) - total(a)) / total(a) * 100));
};
const eqPct = (s: ValSnap): number | null => (total(s) === 0 ? null : r9(s.equity / total(s) * 100));
const equityPct: BaseFn = (cid, c) => { const b = endSnap(cid, c); if (!b) return na('missing'); const x = eqPct(b); return x === null ? na('zero') : ok(x); };
const equityChange90: BaseFn = (cid, c) => {
  const a = startSnap(cid, c, 90); if (!a) return na('history'); const b = endSnap(cid, c); if (!b) return na('missing');
  const x = eqPct(a), y = eqPct(b); return x === null || y === null ? na('zero') : ok(r9(y - x));
};
export const BASE_FUNCTIONS: Readonly<Record<string, BaseFn>> = {
  txn_count_30d: count(30), txn_count_60d: count(60), txn_count_prev_60d: (cid, c) => prev60(cid, c), txn_count_change_pct_60d: change60, invest_txn_count_30d: invest30, days_since_last_invest_purchase: daysSince,
  cash_balance_min_30d: balMin(30), cash_balance_avg_30d: balAvg(30), cash_balance_avg_45d: balAvg(45), aum_change_pct_30d: aumChange(30), aum_change_pct_90d: aumChange(90), customer_equity_pct: equityPct, customer_equity_pct_change_pts_90d: equityChange90,
};
