// The access to the entities (rules EN-01, EN-04, EN-05): a thin repository over an adapter of the client systems. While the pack is off every access says "not available" (cause `off`); a source that is
// missing or older than its limit makes its entities "not available" (causes `source`, `stale`, from the status of P4). The records come from `EntSource`; nothing here creates or edits one. Pure.
import type { Customer, Opportunity } from '../data/types.ts';
import { holdings } from '../data/seed.ts';
import { intView, type IntState } from '../integration/status.ts';
import { TODAY } from '../data/dates.ts';
import { entDemo } from './demo.ts';
import { entFeaturesOf, warningCategories, type FV } from './features.ts';
import { instructionHolding, holdingGoal, policyCases, portfolioBenchmark, portfolioGoal, type Rel } from './relations.ts';
import { na, ok, type EntData, type EntKind, type Goal, type HoldingX, type InsurancePolicy, type Portfolio, type RecurringInstruction, type Res, type ServiceCase, type Benchmark } from './types.ts';

/** The adapter of the client systems (rule EN-01). The demo adapter generates synthetic records. */
export interface EntSource { name: string; load(cus: readonly { id: string }[], today: string): EntData }
export const demoSource: EntSource = { name: 'demo', load: (cus, today) => entDemo(cus, today) };

/** Rule EN-05: the source of P4 each entity reads. Policy reads the insurance system: not one of the five sources of P4 but the optional source "Insurance System" (rule UI-09, P6c stage 3); until stage 3 it had no status (`null`). */
export const ENT_SOURCE: Readonly<Record<EntKind, string | null>> = { goals: 'WMS', portfolios: 'WMS', benchmarks: 'WMS', holdings: 'WMS', instructions: 'WMS', policies: 'Insurance System', cases: 'CRM' };
/** The source of the cash a recurring-instruction feature reads. */
export const ENT_CASH_SOURCE = 'Core Banking';

export interface EntRepoIn { on: boolean; cus: readonly Customer[]; opps?: readonly Opportunity[]; src?: EntSource; int?: IntState; today?: string }
export interface EntRepo {
  on: boolean; today: string;
  /** whether the entities of a kind can be read at all (rule EN-04, EN-05) */
  avail(kind: EntKind): Res<true>;
  data(): Res<EntData>;
  goals(cid: string): Res<Goal[]>; portfolios(cid: string): Res<Portfolio[]>; holdings(cid: string): Res<HoldingX[]>; instructions(cid: string): Res<RecurringInstruction[]>; policies(cid: string): Res<InsurancePolicy[]>; cases(cid: string): Res<ServiceCase[]>; benchmarks(): Res<Benchmark[]>;
  /** the derived features of one entity (rule EN-03) */
  features(kind: EntKind, id: string): Res<Record<string, FV>>;
  /** the customer features over the cases, goals and instructions of a customer (rule EN-09); each carries its own cause when its source is not available. `warnThreshold` is what `warning_category_count` is compared with (default 2) */
  customerFeatures(cid: string, warnThreshold?: number): Res<Record<string, FV>>;
  /** the warning categories of a customer, each with its source and whether it is present, absent or not available */
  warningCategories(cid: string): Res<ReturnType<typeof warningCategories>>;
  rel: {
    holdingGoal(h: HoldingX): Rel<Goal>; portfolioGoal(p: Portfolio): Rel<Goal>; portfolioBenchmark(p: Portfolio): Rel<Benchmark>; instructionHolding(r: RecurringInstruction): Rel<HoldingX>; policyCases(p: InsurancePolicy): Rel<ServiceCase[]>;
  };
}

export function makeEntityRepo(i: EntRepoIn): EntRepo {
  const today = i.today ?? TODAY, src = i.src ?? demoSource, IV = i.int ? intView(i.int, today) : null;
  let cache: EntData | null = null;
  const load = (): EntData => (cache ??= src.load(i.cus, today));
  const gate = (name: string | null): Res<true> => { if (!i.on) return na('off'); if (!name || !IV) return ok(true); const d = IV[name]?.data; return d === 'missing' ? na('source') : d === 'stale' ? na('stale') : ok(true); };
  const avail = (k: EntKind): Res<true> => gate(ENT_SOURCE[k]);
  const list = <T extends { cid: string }>(k: EntKind, pick: (d: EntData) => T[], cid: string): Res<T[]> => { const a = avail(k); return a.ok ? ok(pick(load()).filter((x) => x.cid === cid)) : a; };
  const cash = (cid: string): Res<number> => {
    const g = gate(ENT_CASH_SOURCE); if (!g.ok) return g; const c = i.cus.find((x) => x.id === cid); if (!c || !i.opps) return na('cash');
    const h = holdings(c, i.opps).find((x) => x[0] === 'Cash'); return ok(h ? h[1] : 0);   // the portfolio is known: no Cash row is a real 0
  };
  const find = (k: EntKind, id: string): { cid: string } | undefined => (load()[k] as { id: string; cid: string }[]).find((x) => x.id === id);
  const availMap = (): Partial<Record<EntKind, Res<true>>> => ({ goals: avail('goals'), instructions: avail('instructions'), cases: avail('cases') });
  const noOff = (r: Res<true>): Rel<never> | null => (r.ok ? null : { st: 'unavailable' });
  return {
    on: i.on, today, avail,
    data: () => (i.on ? ok(load()) : na('off')),
    goals: (cid) => list('goals', (d) => d.goals, cid), portfolios: (cid) => list('portfolios', (d) => d.portfolios, cid), holdings: (cid) => list('holdings', (d) => d.holdings, cid),
    instructions: (cid) => list('instructions', (d) => d.instructions, cid), policies: (cid) => list('policies', (d) => d.policies, cid), cases: (cid) => list('cases', (d) => d.cases, cid),
    benchmarks: () => { const a = avail('benchmarks'); return a.ok ? ok(load().benchmarks) : a; },
    features: (kind, id) => {
      const a = avail(kind); if (!a.ok) return a;
      if (kind === 'benchmarks') return na('invalid');
      const e = find(kind, id); if (!e) return na('missing');
      return ok(entFeaturesOf(kind, e, { d: load(), today, cash: kind === 'instructions' ? cash(e.cid) : undefined }));
    },
    customerFeatures: (cid, warnThreshold) => (i.on ? ok(entFeaturesOf('customer', cid, { d: load(), today, avail: availMap(), warnThreshold })) : na('off')),
    warningCategories: (cid) => (i.on ? ok(warningCategories(cid, { d: load(), today, avail: availMap() })) : na('off')),
    rel: {
      holdingGoal: (h) => noOff(avail('holdings')) ?? holdingGoal(h, load()), portfolioGoal: (p) => noOff(avail('portfolios')) ?? portfolioGoal(p, load()),
      portfolioBenchmark: (p) => noOff(avail('portfolios')) ?? portfolioBenchmark(p, load()), instructionHolding: (r) => noOff(avail('instructions')) ?? instructionHolding(r, load()),
      policyCases: (p) => noOff(avail('policies')) ?? noOff(avail('cases')) ?? policyCases(p, load()),
    },
  };
}
