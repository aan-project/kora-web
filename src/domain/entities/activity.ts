// The activity data and the "Block A" features of a customer (P6c stage 1c, rules EN-11 and EN-12; spec: docs/rules-derived-features.md): transactions, the daily cash balance, the obligations, the value snapshots
// by asset class with their outflows, and the maintenance calendar, each with the date its history starts. Pure and deterministic over the live demo date (never Date.now). When the history does not cover the window,
// or a baseline is too short, a feature is "not available" with the cause `history`; a zero denominator is `zero`; a source that is down is `source` (the principle of DQ-01 to DQ-08); a real zero is a value.
// Amounts are in billions of rupiah (B) and rounded to the rupiah (9 decimals): Rp49.999.999 = 0.049999999 is below Rp50.000.000 = 0.05. No personal data: ids, kinds, times, amounts.
import { TODAY } from '../data/dates.ts';
import type { FeatUnit, FV } from './features.ts';
import { na, ok, type HoldingX, type Res } from './types.ts';

export type TxKind = 'investment_purchase' | 'transfer_in' | 'transfer_out' | 'payment' | 'other';
export type Channel = 'mobile' | 'web' | 'branch' | 'api';
/** `at` is `yyyy-mm-ddThh:mm`; `logicalId` names the logical transaction a retry belongs to (a failed attempt and its retries share it). */
export interface Txn { id: string; cid: string; at: string; kind: TxKind; amount: number; status: 'settled' | 'failed'; channel: Channel; reversal?: boolean; logicalId?: string }
export interface BalDay { cid: string; date: string; cash: number }
/** An obligation of the customer: `paid` is one that was paid on `date` (the history), unpaid is one due on `date` (the schedule). */
export interface Obl { id: string; cid: string; date: string; amount: number; paid: boolean }
export type AssetCls = 'equity' | 'fixedIncome' | 'cash' | 'other';
export interface ValSnap { cid: string; date: string; equity: number; fixedIncome: number; cash: number; other: number }
export interface Flow { cid: string; date: string; amount: number; cls: AssetCls; kind: 'withdrawal' | 'maturity_proceeds' }
export interface Maint { from: string; to: string }
/** `txnFrom`: the first day from which the transactions are fully reported (`null`: none are). `oblFrom`: the first day of the obligations history. `dueSync`: the schedule of the obligations is reported. */
export interface Cover { cid: string; txnFrom: string | null; oblFrom: string | null; dueSync: boolean }
export interface ActData { txns: Txn[]; balances: BalDay[]; obligations: Obl[]; snaps: ValSnap[]; flows: Flow[]; maintenance: Maint[]; cover: Cover[]; /** the product holdings the scenario R11 reads (the entity features apply to them) */ holdings: HoldingX[] }
export const emptyAct = (): ActData => ({ txns: [], balances: [], obligations: [], snaps: [], flows: [], maintenance: [], cover: [], holdings: [] });

/** `avail` is the status of the sources (rule EN-05) by name: Transaction System, Core Banking, WMS. */
export interface ActCtx { a: ActData; today?: string; avail?: Record<string, Res<true>> }
export const dayN = (iso: string): number => Math.round(Date.parse(iso.slice(0, 10) + 'T00:00:00Z') / 864e5);
export const mins = (at: string): number => Math.round(Date.parse(at + ':00Z') / 60000);
export const r9 = (x: number): number => Math.round(x * 1e9) / 1e9;
export const T = (c: ActCtx): number => dayN(c.today ?? TODAY);
export const live = (t: Txn): boolean => t.status === 'settled' && !t.reversal;
export const inDays = (iso: string, c: ActCtx, from: number, to: number): boolean => { const d = dayN(iso) - T(c); return d >= from && d <= to; };   // relative days: from..to, 0 = today
export const sum = (l: readonly number[]): number => r9(l.reduce((s, x) => s + x, 0));
export const cov = (c: ActCtx, cid: string): Cover | undefined => c.a.cover.find((x) => x.cid === cid);
/** The transactions are reported for every day of a window of `days` days ending today. */
export const txnCover = (cid: string, c: ActCtx, days: number): Res<true> => { const f = cov(c, cid)?.txnFrom; return f && dayN(f) <= T(c) - (days - 1) ? ok(true) : na('history'); };
export const txOf = (cid: string, c: ActCtx): Txn[] => c.a.txns.filter((t) => t.cid === cid);

/* ---------------- balances ---------------- */
export const balMin = (days: number) => (cid: string, c: ActCtx): FV => {
  const rows = new Map(c.a.balances.filter((b) => b.cid === cid).map((b) => [dayN(b.date) - T(c), b.cash] as const)), v: number[] = [];
  for (let d = -(days - 1); d <= 0; d++) { const x = rows.get(d); if (x === undefined) return na('history'); v.push(x); }
  return ok(r9(Math.min(...v)));
};
const cashAvailable = (cid: string, c: ActCtx): FV => { const b = c.a.balances.find((x) => x.cid === cid && dayN(x.date) === T(c)); return b ? ok(r9(b.cash)) : na('missing'); };

/* ---------------- investment activity ---------------- */
const inv = (cid: string, c: ActCtx, from: number, to: number): Txn[] => txOf(cid, c).filter((t) => live(t) && t.kind === 'investment_purchase' && inDays(t.at, c, from, to));
const investCount90 = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 90); return g.ok ? ok(inv(cid, c, -89, 0).length) : g; };
/** The change of the amount invested in the last 60 days against the 60 days before, in percent; nothing invested before is "zero", not a change. */
const investChange60 = (cid: string, c: ActCtx): FV => {
  const g = txnCover(cid, c, 120); if (!g.ok) return g;
  const cur = sum(inv(cid, c, -59, 0).map((t) => t.amount)), prev = sum(inv(cid, c, -119, -60).map((t) => t.amount));
  return prev === 0 ? na('zero') : ok(r9((cur - prev) / prev * 100));
};

/* ---------------- transaction burst ---------------- */
const today24 = (cid: string, c: ActCtx): Txn[] => txOf(cid, c).filter((t) => live(t) && inDays(t.at, c, 0, 0));
const count24 = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 1); return g.ok ? ok(today24(cid, c).length) : g; };
const sum24 = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 1); return g.ok ? ok(sum(today24(cid, c).map((t) => t.amount))) : g; };
/** The average per day of the 30 days before today over the days the history covers (not rounded); fewer than 14 covered days is not a baseline. */
const avgRaw = (cid: string, c: ActCtx): Res<number> => {
  const f = cov(c, cid)?.txnFrom; if (!f) return na('history');
  const first = Math.max(dayN(f) - T(c), -30), covered = first <= -1 ? -1 - first + 1 : 0;
  if (covered < 14) return na('history');
  return ok(txOf(cid, c).filter((t) => live(t) && inDays(t.at, c, first, -1)).length / covered);
};
const avg30 = (cid: string, c: ActCtx): FV => { const x = avgRaw(cid, c); return x.ok ? ok(r9(x.v)) : x; };
const velocity = (cid: string, c: ActCtx): FV => { const n = count24(cid, c), a = avgRaw(cid, c); return !n.ok ? n : !a.ok ? a : a.v === 0 ? na('zero') : ok(r9((n.v as number) / a.v)); };

/* ---------------- inflow then outflow ---------------- */
const inflow = (cid: string, c: ActCtx): Txn | null => txOf(cid, c).filter((t) => live(t) && t.kind === 'transfer_in' && inDays(t.at, c, -29, 0)).sort((a, b) => b.amount - a.amount || (a.at < b.at ? -1 : 1))[0] ?? null;
const largestInflow = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 30); return g.ok ? ok(r9(inflow(cid, c)?.amount ?? 0)) : g; };
const outs = (cid: string, c: ActCtx, i: Txn): Txn[] => { const a = mins(i.at), end = Math.min(a + 72 * 60, (T(c) + 1) * 1440); return txOf(cid, c).filter((t) => live(t) && t.kind === 'transfer_out' && mins(t.at) >= a && mins(t.at) <= end); };
const outflowRatio = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 30); if (!g.ok) return g; const i = inflow(cid, c); return i ? ok(r9(sum(outs(cid, c, i).map((t) => t.amount)) / i.amount)) : na('none'); };
const outflowCount = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 30); if (!g.ok) return g; const i = inflow(cid, c); return i ? ok(outs(cid, c, i).length) : na('none'); };

/* ---------------- obligations ---------------- */
const oblSum = (cid: string, c: ActCtx, from: number, to: number, paid: boolean): number => sum(c.a.obligations.filter((o) => o.cid === cid && o.paid === paid && inDays(o.date, c, from, to)).map((o) => o.amount));
/** The paid obligations of the last 30 days against the average of the three 30-day periods before, in percent. */
const oblChange = (cid: string, c: ActCtx): FV => {
  const f = cov(c, cid)?.oblFrom; if (!f || dayN(f) > T(c) - 119) return na('history');
  const p0 = oblSum(cid, c, -29, 0, true), avg = (oblSum(cid, c, -59, -30, true) + oblSum(cid, c, -89, -60, true) + oblSum(cid, c, -119, -90, true)) / 3;
  return avg === 0 ? na('zero') : ok(r9((p0 - avg) / avg * 100));
};
const oblDue30 = (cid: string, c: ActCtx): FV => (cov(c, cid)?.dueSync ? ok(oblSum(cid, c, 0, 30, false)) : na('missing'));

/* ---------------- value change adjusted for the outflows ---------------- */
const valChange = (cls: AssetCls | 'total') => (cid: string, c: ActCtx): FV => {
  const snaps = c.a.snaps.filter((s) => s.cid === cid), t0 = T(c);
  const start = snaps.filter((s) => dayN(s.date) <= t0 - 30 && dayN(s.date) >= t0 - 60).sort((a, b) => (a.date < b.date ? 1 : -1))[0], end = snaps.find((s) => dayN(s.date) === t0);
  if (!start) return na('history'); if (!end) return na('missing');
  const v = (s: ValSnap): number => (cls === 'total' ? s.equity + s.fixedIncome + s.cash + s.other : s[cls]);
  const out = sum(c.a.flows.filter((f) => f.cid === cid && dayN(f.date) > dayN(start.date) && dayN(f.date) <= t0 && (cls === 'total' || f.cls === cls)).map((f) => f.amount)), s0 = r9(v(start));
  return s0 === 0 ? na('zero') : ok(r9((r9(v(end)) + out - s0) / s0 * 100));
};

/* ---------------- failed transactions ---------------- */
/** The failed transactions of the last 7 days, net: an attempt inside a maintenance or incident window is left out, and the attempts of one logical transaction count once (the first). */
function failedNet(cid: string, c: ActCtx): Txn[] {
  const m = c.a.maintenance.map((w) => [mins(w.from), mins(w.to)] as const), by = new Map<string, Txn>();
  txOf(cid, c).filter((t) => t.status === 'failed' && !t.reversal && inDays(t.at, c, -6, 0) && !m.some(([a, b]) => mins(t.at) >= a && mins(t.at) <= b))
    .sort((a, b) => (a.at < b.at ? -1 : 1)).forEach((t) => { const k = t.logicalId ?? t.id; if (!by.has(k)) by.set(k, t); });
  return [...by.values()];
}
const failedCount = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 7); return g.ok ? ok(failedNet(cid, c).length) : g; };
const failedDays = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 7); return g.ok ? ok(new Set(failedNet(cid, c).map((t) => t.at.slice(0, 10))).size) : g; };
const failedChannels = (cid: string, c: ActCtx): FV => { const g = txnCover(cid, c, 7); return g.ok ? ok(new Set(failedNet(cid, c).map((t) => t.channel)).size) : g; };

export const ACT_SOURCE = { txn: 'Transaction System', bal: 'Core Banking', wms: 'WMS' } as const;
export interface ActFeature { id: string; label: { en: string; id: string }; unit: FeatUnit; window: string; needs: string; /** the source of P4 whose status gates the feature (rule EN-05) */ source: string; compute: (cid: string, c: ActCtx) => FV }
const A = (id: string, en: string, idn: string, unit: FeatUnit, window: string, needs: string, source: string, fn: (cid: string, c: ActCtx) => FV): ActFeature => ({ id, label: { en, id: idn }, unit, window, needs, source, compute: (cid, c) => { const g = c.avail?.[source]; return g && !g.ok ? g : fn(cid, c); } });
/** The catalogue of the Block A features (rule EN-11): separate from the rule fields and from `ENT_FEATURES`; not selectable in the editor in this stage. */
export const ACT_FEATURES: readonly ActFeature[] = [
  A('cash_balance_min_90d', 'Lowest cash balance, 90 days', 'Saldo kas terendah, 90 hari', 'amount', '90 days', 'a balance for every one of the 90 days', ACT_SOURCE.bal, balMin(90)),
  A('cash_balance_min_45d', 'Lowest cash balance, 45 days', 'Saldo kas terendah, 45 hari', 'amount', '45 days', 'a balance for every one of the 45 days', ACT_SOURCE.bal, balMin(45)),
  A('cash_available', 'Cash available today', 'Kas tersedia hari ini', 'amount', '', 'the balance of the demo date', ACT_SOURCE.bal, cashAvailable),
  A('invest_txn_count_90d', 'Investment purchases, 90 days', 'Pembelian investasi, 90 hari', 'count', '90 days', 'transactions reported for the 90 days', ACT_SOURCE.txn, investCount90),
  A('invest_txn_change_pct_60d', 'Change of the amount invested, 60 days against the 60 before (%)', 'Perubahan nilai investasi, 60 hari terhadap 60 hari sebelumnya (%)', 'pct', '120 days', 'transactions reported for 120 days; the earlier 60 days must have an amount', ACT_SOURCE.txn, investChange60),
  A('txn_count_24h', 'Transactions in the last 24 hours', 'Transaksi dalam 24 jam terakhir', 'count', '24 hours', 'transactions reported for the demo date', ACT_SOURCE.txn, count24),
  A('txn_sum_24h', 'Transaction value in the last 24 hours', 'Nilai transaksi dalam 24 jam terakhir', 'amount', '24 hours', 'transactions reported for the demo date', ACT_SOURCE.txn, sum24),
  A('txn_avg_daily_30d_prior', 'Average transactions per day, the 30 days before', 'Rata-rata transaksi per hari, 30 hari sebelumnya', 'count', '30 days', 'at least 14 of the 30 days reported', ACT_SOURCE.txn, avg30),
  A('txn_velocity_ratio_24h', 'Transactions in 24 hours against the daily average (times)', 'Transaksi 24 jam terhadap rata-rata harian (kali)', 'ratio', '30 days', 'the 24-hour count and a baseline of at least 14 days', ACT_SOURCE.txn, velocity),
  A('largest_inflow_30d', 'Largest transfer in, 30 days', 'Transfer masuk terbesar, 30 hari', 'amount', '30 days', 'transactions reported for 30 days', ACT_SOURCE.txn, largestInflow),
  A('outflow_ratio_72h', 'Transfers out in 72 hours as a share of the largest inflow', 'Transfer keluar 72 jam terhadap transfer masuk terbesar', 'ratio', '72 hours', 'transactions reported for 30 days and an inflow in them', ACT_SOURCE.txn, outflowRatio),
  A('outflow_count_72h', 'Transfers out in the 72 hours after the largest inflow', 'Transfer keluar dalam 72 jam setelah transfer masuk terbesar', 'count', '72 hours', 'transactions reported for 30 days and an inflow in them', ACT_SOURCE.txn, outflowCount),
  A('obligations_change_pct_vs_3_period_avg', 'Obligations paid, 30 days against the average of 3 earlier periods (%)', 'Kewajiban dibayar, 30 hari terhadap rata-rata 3 periode sebelumnya (%)', 'pct', '120 days', 'the obligations history of 120 days', ACT_SOURCE.bal, oblChange),
  A('obligations_due_30d', 'Obligations due in the next 30 days', 'Kewajiban jatuh tempo 30 hari ke depan', 'amount', '30 days', 'the schedule of the obligations', ACT_SOURCE.bal, oblDue30),
  A('value_change_pct_30d_adj_total', 'Portfolio value change, 30 days, net of outflows (%)', 'Perubahan nilai portofolio, 30 hari, terkoreksi arus keluar (%)', 'pct', '30 days', 'a snapshot of 30 days ago and of today, and the outflows between them', ACT_SOURCE.wms, valChange('total')),
  A('value_change_pct_30d_adj_equity', 'Equity value change, 30 days, net of outflows (%)', 'Perubahan nilai saham, 30 hari, terkoreksi arus keluar (%)', 'pct', '30 days', 'a snapshot of 30 days ago and of today, and the outflows between them', ACT_SOURCE.wms, valChange('equity')),
  A('value_change_pct_30d_adj_cash', 'Cash value change, 30 days, net of outflows (%)', 'Perubahan nilai kas, 30 hari, terkoreksi arus keluar (%)', 'pct', '30 days', 'a snapshot of 30 days ago and of today, and the outflows between them', ACT_SOURCE.wms, valChange('cash')),
  A('failed_txn_count_7d_net', 'Failed transactions, 7 days, net of retries and maintenance', 'Transaksi gagal, 7 hari, tanpa retry dan pemeliharaan', 'count', '7 days', 'transactions reported for 7 days and the maintenance calendar', ACT_SOURCE.txn, failedCount),
  A('failed_distinct_days_7d', 'Days with a failed transaction, 7 days (net)', 'Hari dengan transaksi gagal, 7 hari (neto)', 'count', '7 days', 'transactions reported for 7 days and the maintenance calendar', ACT_SOURCE.txn, failedDays),
  A('failed_distinct_channels_7d', 'Channels with a failed transaction, 7 days (net)', 'Kanal dengan transaksi gagal, 7 hari (neto)', 'count', '7 days', 'transactions reported for 7 days and the maintenance calendar', ACT_SOURCE.txn, failedChannels),
];
export const actFeature = (id: string): ActFeature | undefined => ACT_FEATURES.find((f) => f.id === id);
/** All the Block A features of one customer, by name. */
export function actFeaturesOf(cid: string, c: ActCtx): Record<string, FV> { return Object.fromEntries(ACT_FEATURES.map((f) => [f.id, f.compute(cid, c)])); }
