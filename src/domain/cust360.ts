// Customer 360 model (prototype CTABS, TABFX, trend, sigsOf, tabCount, c3Top, loadCust / loadTab flags). Pure: records and scenario flags are passed in.
import { dAdd } from './data/dates.ts';
import { RANK, isActive } from './data/derive.ts';
import { txOf } from './data/seed.ts';
import { portfolioOf, type PortfolioCtx } from './products/portfolio.ts';
import type { Customer, Opportunity, SeedData } from './data/types.ts';
import { engOf } from './marketing/audience.ts';
import type { Lang } from '../i18n';

export const CTABS = ['overview', 'portfolio', 'products', 'transactions', 'risk', 'engagement', 'signals'] as const;
/** Tabs that load lazily through api('customer-360') (prototype TABSCR / loadTab) and the scenario effect that makes each fail (TABFX). */
export const LAZY_TABS: readonly string[] = ['portfolio', 'products', 'transactions', 'engagement', 'signals'];
export const TABFX: Readonly<Record<string, string>> = { portfolio: 'pfdown', products: 'pfdown', transactions: 'txerr', engagement: 'enerr' };

/** The scenario flags the Customer 360 screens read. `isOn(screen, effect)` is the scenario engine's check. */
export interface C360Flags { partial: boolean; pfdown: boolean; txerr: boolean; enerr: boolean; side: boolean; c3noopp: boolean; c3noact: boolean; chart: boolean; stale: boolean; pfEmpty: boolean; txEmpty: boolean; enEmpty: boolean; sgEmpty: boolean; ovNoopp: boolean; multi: boolean }
export function c360Flags(on: (screen: string, effect: string) => boolean): C360Flags {
  const f = (e: string) => on('customer-360', e);
  return {
    partial: f('partial'), pfdown: f('pfdown'), txerr: f('txerr'), enerr: f('enerr'), side: f('side'), c3noopp: f('c3noopp'), c3noact: f('c3noact'), chart: f('chart'), stale: f('stale'),
    pfEmpty: on('customer-portfolio', 'empty'), txEmpty: on('customer-transactions', 'empty'), enEmpty: on('customer-engagement', 'empty'), sgEmpty: on('customer-signals', 'empty'), ovNoopp: on('customer-overview', 'noopp'), multi: f('multiopp'),
  };
}

export interface TrendPt { date: string; v: number }
/** 13 weekly points ending in today's AUM and the 30-day change in percent (prototype trend). */
export function trend(c: Customer, customers: readonly Customer[], opps: readonly Opportunity[]): { pts: TrendPt[]; ch30: number } {
  const i = customers.indexOf(c), o = opps.find((x) => x.cid === c.id && x.type === 'retention');
  const ch = o ? -o.b / 100 : ((i * 37) % 11 - 3) / 100, v30 = c.aum / (1 + ch), v84 = v30 * (0.95 + ((i * 13) % 9) / 100), pts: TrendPt[] = [];
  for (let w = 12; w >= 0; w--) {
    const d = w * 7; let v = d >= 30 ? v84 + (v30 - v84) * ((84 - d) / 54) : v30 + (c.aum - v30) * ((30 - d) / 30);
    v *= 1 + Math.sin(w * 1.7 + i) * 0.006; pts.push({ date: dAdd(-d), v: Math.round(v * 100) / 100 });
  }
  pts[pts.length - 1]!.v = c.aum;
  return { pts, ch30: Math.round(ch * 1000) / 10 };
}
export interface Signal { key: string; date: string; oid: string | null }
/** Signals behind a customer's opportunity plus a demo digital signal for every fourth customer (prototype sigsOf). */
export function sigsOf(c: Customer, customers: readonly Customer[], opps: readonly Opportunity[]): Signal[] {
  const i = customers.indexOf(c), o = opps.find((x) => x.cid === c.id), r: Signal[] = o ? [{ key: o.type, date: o.created, oid: o.id }] : [];
  if (i % 4 === 1) r.push({ key: 'digital', date: dAdd(-3 - (i % 5)), oid: null });
  return r;
}
export const cActiveOf = (c: Customer, opps: readonly Opportunity[]): Opportunity[] => opps.filter((o) => o.cid === c.id && isActive(o));
const byRank = (x: Opportunity, y: Opportunity) => RANK[y.pri]! - RANK[x.pri]! || y.score - x.score;
/** The customer's most important active opportunity: the target of the quick actions (prototype c3Top). */
export const c3Top = (c: Customer, opps: readonly Opportunity[], f: C360Flags): Opportunity | null => (f.c3noopp ? null : cActiveOf(c, opps).slice().sort(byRank)[0] ?? null);
export const c3Opps = (c: Customer, opps: readonly Opportunity[], f: C360Flags): Opportunity[] => (f.c3noopp ? [] : cActiveOf(c, opps).slice().sort(byRank));
/** Count shown on a tab (prototype tabCount); undefined = no count. */
export function tabCount(c: Customer, k: string, D: SeedData, f: C360Flags, lang: Lang, reqs: PortfolioCtx['reqs'] = []): number | undefined {
  if (k === 'products') return f.pfEmpty ? 0 : portfolioOf(c, { opps: D.OPPS, reqs }).length;   // DA-02: the products the customer holds
  if (k === 'transactions') return f.txEmpty ? 0 : txOf(D.TXN, c.id).length;
  if (k === 'engagement') return f.enEmpty ? 0 : engOf(c.id, D, lang).length;
  if (k === 'signals') return f.sgEmpty ? 0 : sigsOf(c, D.CUS, D.OPPS).length;
  return undefined;
}
