// What the derived features read in the running application while the entity pack is active (rule FT-03): the entity demo data of every customer, and a small, deterministic, synthetic set of activity data for the 19 customers
// of the seed (balances, transactions, value snapshots). It is separate from the transactions, balances and AUM of the application (those are untouched) and nothing here is stored. A customer whose history is short on
// purpose shows the "not available" state (rule FT-02). No random value, no clock: the same date and customers give the same data. Amounts in billions of rupiah (B).
import { entDemo } from '../entities/demo.ts';
import { emptyAct, type ActData } from '../entities/activity.ts';
import { actDemo } from '../entities/activityDemo.ts';
import { makeEntityRepo, type EntRepo, type EntSource } from '../entities/repo.ts';
import type { HoldingX } from '../entities/types.ts';
import type { Customer, Opportunity } from '../data/types.ts';
import type { IntState } from '../integration/status.ts';
import type { FtCtx } from './catalog.ts';

const addDays = (iso: string, n: number): string => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const p2 = (n: number): string => String(n).padStart(2, '0');

/** The activity data of the customers of the seed. Every fifth customer has a short balance history (40 days), every sixth a short transaction history (20 days) and every seventh no value snapshot of 30 and 90 days ago. */
export function ftAppDemo(cus: readonly { id: string; aum: number }[], today: string): ActData {
  const a = emptyAct(), day = (ago: number): string => addDays(today, -ago); let n = 0;
  const tx = (cid: string, ago: number, hm: string, kind: 'investment_purchase' | 'payment', amount: number): void => { a.txns.push({ id: 'FT-' + String(++n).padStart(5, '0'), cid, at: day(ago) + 'T' + hm, kind, amount, status: 'settled', channel: 'mobile' }); };
  cus.forEach((c, i) => {
    const short = i % 6 === 5, from = short ? 20 : 130;
    a.cover.push({ cid: c.id, txnFrom: day(from), oblFrom: null, dueSync: false });
    const days = i % 5 === 4 ? 40 : 90, level = Math.round((0.1 + 0.05 * (i % 7)) * 1000) / 1000;
    for (let ago = days - 1; ago >= 0; ago--) a.balances.push({ cid: c.id, date: day(ago), cash: i % 2 === 1 && ago === 10 ? Math.round(level * 500) / 1000 : level });
    for (let j = 0; j < 3 + ((i * 5) % 9); j++) { const ago = 1 + ((j * 7 + i) % 55); if (ago <= from) tx(c.id, ago, p2(9 + (j % 8)) + ':00', 'payment', 0.01); }
    if (i % 4 === 1) for (let j = 0; j < 3; j++) tx(c.id, 0, p2(8 + j) + ':30', 'payment', 0.01);
    if (i % 2 === 0) { if (20 + (i % 10) <= from) tx(c.id, 20 + (i % 10), '10:00', 'investment_purchase', 0.05); if (i % 3 === 0 && 75 <= from) tx(c.id, 75, '10:00', 'investment_purchase', 0.05); }
    const snap = (ago: number, f: number, eq: number): void => { a.snaps.push({ cid: c.id, date: day(ago), equity: Math.round(c.aum * f * eq * 1000) / 1000, fixedIncome: Math.round(c.aum * f * (0.9 - eq) * 1000) / 1000, cash: Math.round(c.aum * f * 0.1 * 1000) / 1000, other: 0 }); };
    snap(0, 1, 0.3 + 0.02 * (i % 8)); if (i % 7 !== 6) { snap(30, 0.97 + 0.005 * (i % 4), 0.28 + 0.02 * (i % 8)); snap(90, 0.9 + 0.01 * (i % 5), 0.25 + 0.02 * (i % 8)); }
  });
  return a;
}
let cache: { key: string; v: FtCtx } | null = null;
/** The data the derived features read for the customers of the seed on a date. Computed once per date and set of customers. */
export function ftData(cus: readonly { id: string; aum: number }[], today: string): FtCtx {
  const key = today + '|' + cus.map((c) => c.id + c.aum).join(',');
  if (cache && cache.key === key) return cache.v;
  const v: FtCtx = { act: ftAppDemo(cus, today), ent: entDemo(cus, today), today }; cache = { key, v }; return v;
}
let hxCache: { today: string; v: HoldingX[] } | null = null;
const actHoldings = (today: string): HoldingX[] => (hxCache && hxCache.today === today ? hxCache.v : (hxCache = { today, v: actDemo(today).holdings }).v);
/** Rule PE-18: the demo source of the rules scoped to an entity: the entity demo data, plus the product holdings of the activity generator (the scenario R11) for the customers it is asked for, and for no other, so the 19 customers of the seed get none and the data of every other scenario is what it was. */
export const ftSource: EntSource = {
  name: 'demo+activity',
  load: (cus, today) => { const e = entDemo(cus, today), want = new Set(cus.map((c) => c.id)), hx = actHoldings(today).filter((h) => want.has(h.cid)); return hx.length ? { ...e, holdings: [...e.holdings, ...hx] } : e; },
};
/** The repository the rules scoped to an entity read (rules PE-02, PE-10): the entity demo data of the customers of the seed, with the status of the sources. The application passes it only while the entity pack is active. */
export const ftRepo = (cus: readonly Customer[], opps: readonly Opportunity[], int: IntState | undefined, today: string): EntRepo => makeEntityRepo({ on: true, cus, opps, int, today, src: ftSource });
