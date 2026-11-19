// What a customer holds, product by product (rule DA-02, owner 2026-11-19): ONE source for the portfolio of a customer. The Customer 360 tabs (Portfolio, Products), the holders of a product (Products & rates), the products an RM can sell
// in the Outcome of "Customer agreed" and every total read it; none of them makes its own numbers. The holdings are DEMO data made from the customer and the catalogue (the same customer always gets the same products), kept to the AUM of
// the customer: the sum of the holdings is the AUM, and a confirmed execution request moves the money (a purchase from the cash of the customer into the product, a sale back into cash), so the total does not change.
import { holdings } from '../data/seed.ts';
import { dAdd, TODAY } from '../data/dates.ts';
import type { Customer, Opportunity } from '../data/types.ts';
import type { ExecutionRequest } from '../execution/request.ts';
import { DIRECTORY, infoOf } from './directory.ts';
import { hash, rng } from './rng.ts';
import { PRODUCT_CATS, type ProductCat } from './taxonomy.ts';

/** One product a customer holds; `value` is the market value in rupiah, `units` the number of units, lots or grams when the catalogue has a price or a NAV. */
export interface Holding {
  code: string; cat: ProductCat; sub: string; units: number | null; value: number; since: string;
  /** what the customer paid for what is held now, in rupiah; null for a class with no market price (cash, deposits, bancassurance, credit): unrealized gain or loss = value - cost */ cost: number | null;
  /** the gain or loss the customer already made by selling part of it, in rupiah; null as `cost` */ realized: number | null;
}
/** The categories that have a market price: their holdings have a cost, an unrealized and a realized gain or loss (rule DA-05). */
export const GL_CATS: readonly ProductCat[] = ['mf', 'bond', 'stock', 'gold', 'fx'];
/** The columns of the table of each category in Customer 360 (rule DA-05): the name of the product comes first and the allocation last (the date held since, when the class has it), the rest depends on what the class is. */
export type HoldCol = 'sub' | 'risk' | 'units' | 'rate' | 'value' | 'unreal' | 'real' | 'alloc' | 'since';
const MKT: readonly HoldCol[] = ['sub', 'risk', 'units', 'value', 'unreal', 'real', 'alloc'], TRADE: readonly HoldCol[] = [...MKT, 'since'];
export const HOLD_COLS: Readonly<Record<ProductCat, readonly HoldCol[]>> = { mf: MKT, bond: MKT, stock: TRADE, gold: TRADE, fx: MKT, casa: ['sub', 'value', 'alloc'], td: ['sub', 'rate', 'value', 'alloc'], bancas: ['sub', 'value', 'alloc'], credit: ['sub', 'value', 'alloc'] };
/** Whether the date a customer has held a product since is shown: only for stocks and ETF Gold, where how long a position has been held matters; it is left out of every other class, in the tables, the product page and the Outcome (rule DA-05). */
export const showsSince = (cat: ProductCat): boolean => HOLD_COLS[cat].includes('since');
/** One colour for each category, by intent: the donut, the bar and the legend of Customer 360 all read it. */
export const CAT_INT: Readonly<Record<ProductCat, string>> = { mf: 'purple', bond: 'brand', casa: 'cyan', td: 'success', stock: 'warning', gold: 'secondary', fx: 'info', bancas: 'neutral', credit: 'danger' };
/** The range of the return since purchase of each market class (demo values). */
const RET: Readonly<Partial<Record<ProductCat, readonly [number, number]>>> = { mf: [-0.04, 0.14], bond: [-0.02, 0.06], stock: [-0.15, 0.3], gold: [0, 0.25], fx: [-0.06, 0.08] };
/** What the portfolio needs from the app besides the customer: the opportunities (the engine keeps idle cash for them) and the execution requests (a confirmed one has moved money). */
export interface PortfolioCtx { opps: readonly Opportunity[]; reqs: readonly ExecutionRequest[] }
export const NO_CTX: PortfolioCtx = { opps: [], reqs: [] };

/** The classes of the first allocation model of the app (`holdings`) are split into the categories of the catalogue: [category, sub class or null for all, share]. */
const SPLIT: Readonly<Record<string, readonly (readonly [ProductCat, string | null, number])[]>> = {
  'Time Deposit': [['td', null, 1]], 'Fixed Income': [['bond', null, 1]], 'Mutual Fund': [['mf', null, 0.85], ['gold', null, 0.15]], 'Equity Fund': [['mf', 'equity', 0.5], ['stock', null, 0.5]],
  Cash: [['casa', null, 1]], Insurance: [['bancas', null, 1]],
};
/** The share of the AUM that moves from the mutual funds into a category for some customers (the ones the hash picks), so that Foreign exchange and Bancassurance are not always empty. */
const CARVE: readonly (readonly [ProductCat, number, number])[] = [['bancas', 3, 0.06], ['fx', 5, 0.04]];
/** The most products a customer holds in one place of the split. */
const MOST = 3;
/** The order types that sell a holding (the others buy, open or apply): the products an RM can offer for them are the ones the customer holds. */
export const REDUCE: Readonly<Record<ProductCat, readonly string[]>> = { mf: ['redemption', 'switch'], bond: ['sale'], casa: [], td: ['withdrawal'], fx: ['sell'], stock: ['sell'], gold: ['sell'], bancas: ['surrender'], credit: [] };
export const isReduce = (cat: ProductCat, order: string): boolean => REDUCE[cat].includes(order);
const BUYS: Readonly<Record<ProductCat, readonly string[]>> = { mf: ['purchase'], bond: ['purchase'], casa: [], td: ['placement'], fx: ['buy'], stock: ['buy'], gold: ['buy'], bancas: ['purchase'], credit: [] };

const navOf = (code: string): number => { const m = infoOf(code)?.m ?? {}; return typeof m.nav === 'number' ? m.nav : typeof m.price === 'number' ? m.price : 0; };
const unitsOf = (code: string, value: number): number | null => { const n = navOf(code); return n ? Math.round(value / n) : null; };

function base(c: Customer, opps: readonly Opportunity[]): Holding[] {
  const want = new Map<string, number>(), add = (cat: ProductCat, sub: string | null, b: number) => { if (b > 0) want.set(cat + '|' + (sub ?? ''), (want.get(cat + '|' + (sub ?? '')) ?? 0) + b); };
  const legacy = holdings(c, opps).map((x) => [x[0], x[1]] as [string, number]);
  // Foreign exchange and Bancassurance come out of the mutual funds of some customers (the hash picks them), never out of cash: the cash of the customer is what the engine reads as idle funds
  CARVE.forEach(([cat, every, share]) => {
    if (hash(c.id + ':' + cat) % every !== 0) return;
    const mf = legacy.find((x) => x[0] === 'Mutual Fund'); if (!mf) return;
    const take = Math.min(mf[1] * 0.5, c.aum * share); if (take <= 0) return;
    mf[1] -= take; add(cat, null, take);
  });
  legacy.forEach(([name, amt]) => (SPLIT[name] ?? SPLIT.Cash!).forEach(([cat, sub, share]) => add(cat, sub, amt * share)));
  const out: Holding[] = [];
  want.forEach((amt, key) => {
    const [cat, sub] = key.split('|') as [ProductCat, string], pool = DIRECTORY.filter((p) => p.category === cat && (!sub || p.sub === sub));
    if (!pool.length) return;
    const ranked = [...pool].sort((a, b) => hash(a.code + ':' + c.id) - hash(b.code + ':' + c.id) || a.code.localeCompare(b.code));
    const n = 1 + (hash(c.id + ':n:' + key) % Math.min(MOST, ranked.length)), picked = ranked.slice(0, n);
    const w = picked.map((p) => 0.3 + rng('h:' + p.code + ':' + c.id)()), sum = w.reduce((a, b) => a + b, 0);
    picked.forEach((p, i) => {
      const r = rng('s:' + p.code + ':' + c.id), span = Math.max(30, Math.round((Date.parse(dAdd(0)) - Date.parse(p.launch)) / 864e5)), value = Math.round((amt * w[i]! / sum) * 1e9);
      const since = dAdd(-Math.round(r() * span)), band = RET[cat];
      const ret = band ? band[0] + (band[1] - band[0]) * r() : 0, cost = band ? Math.round(value / (1 + ret)) : null, realized = band ? Math.round(value * (-0.03 + 0.11 * r())) : null;
      out.push({ code: p.code, cat, sub: p.sub, units: unitsOf(p.code, value), value, since, cost, realized });
    });
  });
  return out;
}

/** A confirmed request moves its amount: a purchase out of the cash of the customer into the product, a sale (or a withdrawal, a surrender) back into the cash. Casa and credit requests are not holdings. */
function settle(rows: Holding[], reqs: readonly ExecutionRequest[], cid: string): Holding[] {
  const out = rows.map((h) => ({ ...h }));
  const cash = (): Holding => { let h = out.find((x) => x.cat === 'casa'); if (!h) { const p = DIRECTORY.find((x) => x.category === 'casa'); if (!p) return { code: '', cat: 'casa', sub: '', units: null, value: 0, since: TODAY, cost: null, realized: null }; h = { code: p.code, cat: 'casa', sub: p.sub, units: null, value: 0, since: TODAY, cost: null, realized: null }; out.push(h); } return h; };
  reqs.filter((r) => r.cid === cid && r.status === 'confirmed' && r.rupiah > 0 && r.cat !== 'casa' && r.cat !== 'credit').sort((a, b) => (a.confirmedAt ?? '').localeCompare(b.confirmedAt ?? '') || a.id.localeCompare(b.id)).forEach((r) => {
    const order = String(r.fields.order ?? ''), sell = isReduce(r.cat, order), buy = BUYS[r.cat].includes(order); if (!sell && !buy) return;
    let h = out.find((x) => x.code === r.code);
    if (sell) {
      if (!h) return;
      const cut = Math.min(h.value, r.rupiah), part = cut / h.value;
      if (h.cost != null) { const paid = Math.round(h.cost * part); h.realized = (h.realized ?? 0) + (cut - paid); h.cost -= paid; }   // what is sold becomes realized: the proceeds less what was paid for that part
      h.value -= cut; h.units = unitsOf(h.code, h.value); cash().value += cut;
    } else {
      const pool = out.filter((x) => x.cat === 'casa').sort((a, b) => b.value - a.value), put = Math.min(pool.reduce((n, x) => n + x.value, 0), r.rupiah); if (put <= 0) return;
      let left = put; for (const x of pool) { const t = Math.min(x.value, left); x.value -= t; left -= t; if (left <= 0) break; }   // the cash is taken from the accounts, the largest first
      if (!h) { const p = infoOf(r.code); if (!p) { cash().value += put; return; } h = { code: p.code, cat: p.category, sub: p.sub, units: null, value: 0, since: r.confirmedAt ?? TODAY, cost: GL_CATS.includes(p.category) ? 0 : null, realized: GL_CATS.includes(p.category) ? 0 : null }; out.push(h); }
      h.value += put; if (h.cost != null) h.cost += put; h.units = unitsOf(h.code, h.value);
    }
  });
  return out.filter((h) => h.value > 0 && h.code !== '');
}

const memo = new WeakMap<object, WeakMap<object, Map<string, Holding[]>>>();
/** The products a customer holds now: by category (the order of the catalogue) and, inside it, the largest first. The total is the AUM of the customer. */
export function portfolioOf(c: Customer, ctx: PortfolioCtx = NO_CTX): Holding[] {
  let a = memo.get(ctx.opps); if (!a) { a = new WeakMap(); memo.set(ctx.opps, a); }
  let b = a.get(ctx.reqs); if (!b) { b = new Map(); a.set(ctx.reqs, b); }
  const key = c.id + '|' + c.aum + '|' + c.risk, hit = b.get(key); if (hit) return hit;
  const rows = settle(base(c, ctx.opps), ctx.reqs, c.id).sort((x, y) => PRODUCT_CATS.indexOf(x.cat) - PRODUCT_CATS.indexOf(y.cat) || y.value - x.value || x.code.localeCompare(y.code));
  b.set(key, rows); return rows;
}
/** The holdings of one category. */
export const heldIn = (rows: readonly Holding[], cat: ProductCat): Holding[] => rows.filter((h) => h.cat === cat);
/** The value of a list of holdings, in rupiah. */
export const worth = (rows: readonly Holding[]): number => rows.reduce((n, h) => n + h.value, 0);
/** The value of each category the customer holds, in the order of the catalogue (the donut, the bar and the Portfolio tab). */
export const classesOf = (rows: readonly Holding[]): { cat: ProductCat; value: number }[] => PRODUCT_CATS.map((cat) => ({ cat, value: worth(heldIn(rows, cat)) })).filter((x) => x.value > 0);
