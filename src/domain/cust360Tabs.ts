// Customer 360 tab models (prototype holdTable inputs, KT.x, txStats, statOn / applyStat for scope 'x', custChart). Pure: records, language and flags are inputs.
import { withChart, type chartBase } from '../design-system/adapters/chartBase.ts';
import type { ChartOptions } from '../design-system/adapters/chartTypes.ts';
import { translate, type Lang } from '../i18n';
import { trend } from './cust360.ts';
import { dAdd } from './data/dates.ts';
import { dfmt, idr } from './data/format.ts';
import { heldIn, worth, type Holding } from './products/portfolio.ts';
import { PRODUCT_CATS, type ProductCat } from './products/taxonomy.ts';
import type { Customer, Opportunity, Transaction } from './data/types.ts';
import { pctOf } from './marketing';

export const CATOF: Readonly<Record<string, string>> = { 'Fixed Income': 'cat.fi', 'Mutual Fund': 'cat.fund', 'Time Deposit': 'cat.dep', 'Equity Fund': 'cat.eq', Insurance: 'cat.ins', Cash: 'cat.cash' };
/** Risk level of a product category (prototype LVL). */
export const LVL: Readonly<Record<string, string>> = { 'Time Deposit': 'low', 'Fixed Income': 'medium', 'Mutual Fund': 'medium', 'Equity Fund': 'high', Insurance: 'low', Cash: 'low' };
export const TXS: Readonly<Record<string, string>> = { settled: 'success', pending: 'warning', failed: 'danger' };
export const catL = (p: string, lang: Lang): string => translate(lang, CATOF[p] || 'cat.cash');

/** Eligibility lists of the Risk tab (prototype rkTab). */
export const RK_ALL: readonly string[] = ['cat.dep', 'cat.ins', 'cat.fi', 'cat.fund', 'cat.eq'];
export const RK_OK: Readonly<Record<string, readonly string[]>> = { Conservative: ['cat.dep', 'cat.ins', 'cat.fi'], Moderate: ['cat.dep', 'cat.ins', 'cat.fi', 'cat.fund'], Growth: ['cat.dep', 'cat.ins', 'cat.fi', 'cat.fund'], Aggressive: RK_ALL };

// ---- Transactions table (KT.x) ----
export const XCOLS = ['product', 'cat', 'type', 'amt', 'cur', 'st'] as const;
export type XCol = (typeof XCOLS)[number];
export type XField = 'product' | 'type' | 'id';
export interface TxFilters { type: string; cat: string; status: string }
export interface TxState { sf: string; q: string; field: XField; f: TxFilters; cols: Record<XCol, boolean>; sel: ReadonlySet<string>; page: number; rpp: number; order: readonly [string, 'asc' | 'desc'] }
export const emptyTxFilters = (): TxFilters => ({ type: '', cat: '', status: '' });
export const defaultTxCols = (): Record<XCol, boolean> => ({ product: true, cat: true, type: true, amt: true, cur: true, st: true });
export const initialTx = (): TxState => ({ sf: '', q: '', field: 'product', f: emptyTxFilters(), cols: defaultTxCols(), sel: new Set(), page: 1, rpp: 10, order: ['date', 'desc'] });
export interface TxFx { noresult?: boolean; empty?: boolean }
/** Filtered rows (prototype KT.x.list). `rows` are the customer's transactions, newest first. */
export function txList(rows: readonly Transaction[], O: TxState, lang: Lang, fx: TxFx = {}): Transaction[] {
  const q = O.q.trim().toLowerCase(), F = O.f;
  if (fx.noresult || fx.empty) return [];
  return rows.filter((x) => {
    const fv = { product: x.product, type: translate(lang, 'txn.' + x.type), id: x.id }[O.field];
    if (q && !String(fv).toLowerCase().includes(q)) return false;
    return (!F.type || x.type === F.type) && (!F.cat || x.cat === F.cat) && (!F.status || x.st === F.status);
  });
}
export const txFc = (O: TxState): number => Object.values(O.f).filter(Boolean).length;
export const TX_TYPES = ['subscription', 'redemption', 'cash_in', 'cash_out'] as const;
export const TX_STATUS = ['settled', 'pending', 'failed'] as const;
const STATM: Record<string, readonly [keyof TxFilters, string]> = { settled: ['status', 'settled'], pending: ['status', 'pending'], failed: ['status', 'failed'], sub: ['type', 'subscription'] };
export function xStatOn(O: TxState, key: string): boolean {
  const fs = (Object.keys(O.f) as (keyof TxFilters)[]).filter((k) => O.f[k]);
  if (key === 'all') return !O.sf && !fs.length;
  const m = STATM[key];
  return m ? !O.sf && fs.length === 1 && O.f[m[0]] === m[1] : O.sf === key && !fs.length;
}
export function xApplyStat(O: TxState, key: string): TxState {
  const off = xStatOn(O, key), n: TxState = { ...O, f: emptyTxFilters(), sf: '', page: 1 };
  if (off || key === 'all') return n;
  const m = STATM[key];
  if (m) n.f[m[0]] = m[1]; else n.sf = key;
  return n;
}
export interface TxStat { k: string; on: boolean; icon: string; intent: string; n: number; labelKey: string; pct: number }
/** The five stat cards over all of the customer's transactions (prototype txStats). */
export function txStatItems(rows: readonly Transaction[], O: TxState): TxStat[] {
  const n = rows.length, c = (f: (x: Transaction) => boolean) => rows.filter(f).length, se = c((x) => x.st === 'settled'), pe = c((x) => x.st === 'pending'), fa = c((x) => x.st === 'failed'), su = c((x) => x.type === 'subscription'), on = (k: string) => xStatOn(O, k);
  return [
    { k: 'x:all', on: on('all'), icon: 'receipt_long', intent: 'brand', n, labelKey: 'stat.total', pct: 100 },
    { k: 'x:settled', on: on('settled'), icon: 'check_circle_outline', intent: 'success', n: se, labelKey: 'txs.settled', pct: pctOf(se, n) },
    { k: 'x:pending', on: on('pending'), icon: 'schedule', intent: 'warning', n: pe, labelKey: 'txs.pending', pct: pctOf(pe, n) },
    { k: 'x:failed', on: on('failed'), icon: 'error_outline', intent: 'danger', n: fa, labelKey: 'txs.failed', pct: pctOf(fa, n) },
    { k: 'x:sub', on: on('sub'), icon: 'trending_up', intent: 'info', n: su, labelKey: 'txn.subscription', pct: pctOf(su, n) },
  ];
}

// ---- Charts (prototype custChart) ----
type Base = ReturnType<typeof chartBase>;
type Cv = (name: string) => string;
/** Donut of the customer's holdings by category of the catalogue (rule DA-02: the same portfolio as the Products tab). `rows` are the holdings of the customer. */
export function callocOptions(base: Base, cv: Cv, rows: readonly Holding[], lang: Lang): ChartOptions {
  const col: Record<ProductCat, string> = { mf: cv('--color-surface-secondary-default'), bond: cv('--color-surface-brand-default'), td: cv('--color-surface-success-default'), stock: cv('--color-surface-warning-default'), gold: cv('--color-surface-warning-strong'), casa: cv('--color-surface-neutral-tertiary'), fx: cv('--color-surface-cyan-default'), bancas: cv('--color-surface-purple-default'), credit: cv('--color-surface-neutral-secondary') };
  const g = PRODUCT_CATS.map((k) => [k, worth(heldIn(rows, k))] as const).filter((x) => x[1] > 0);
  return withChart(base, { type: 'donut' }, {
    series: g.map((x) => x[1] / 1e9), labels: g.map((x) => translate(lang, 'pd.cat.' + x[0])), colors: g.map((x) => col[x[0]]),
    legend: { position: 'bottom', fontSize: cv('--fs-sm') }, plotOptions: { pie: { donut: { size: '68%' } } }, stroke: { width: 2, colors: [cv('--color-surface-neutral-primary')] },
    tooltip: { y: { formatter: (v: number) => idr(v, lang) } },
  });
}
/** Area chart of the AUM over the last 13 weeks. */
export function ctrendOptions(base: Base, cv: Cv, c: Customer, customers: readonly Customer[], opps: readonly Opportunity[], lang: Lang): ChartOptions {
  const tr = trend(c, customers, opps);
  return withChart(base, { type: 'area', height: 260 }, {
    series: [{ name: translate(lang, 'sum.aum'), data: tr.pts.map((p) => p.v) }], xaxis: { categories: tr.pts.map((p) => dfmt(p.date, lang).slice(0, 6)), tickAmount: 6 },
    yaxis: { labels: { formatter: (v: number) => { const x = (Math.round(v * 100) / 100).toFixed(2); return lang === 'id' ? 'Rp ' + x.replace('.', ',') + ' M' : 'Rp' + x + 'B'; } } },
    colors: [cv('--color-surface-brand-default')], stroke: { curve: 'straight', width: 2 }, fill: { type: 'solid', opacity: 0.12 }, tooltip: { y: { formatter: (v: number) => idr(v, lang) } },
  });
}
/** Date shown on the Portfolio summary: today, or two days back with the stale scenario (prototype pfTab). */
export const pfAsOf = (stale: boolean, today: string): string => (stale ? dAdd(-2) : today);
