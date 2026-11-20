// Everything the Home screens read, in one object: shared records, marketing records, saved recommendation selections / decisions and the catalogue.
import { getDepokPack, withDepok } from '../areas/depok.ts';
import { emptyExec, type ExecState } from '../execution/request.ts';
import { createSeed } from '../data';
import type { SeedData } from '../data/types.ts';
import { createMkt, loadMkt, restoreMktActs, type MktStore } from '../marketing';
import { emptyRunState, loadRules, loadRunState, perfCfgOf, runHydrate, runPerf, srSeed, type PerfTable, type RunState, type SrRule } from '../rules';
import { BASE_TODAY, setToday } from '../time.ts';
import { applyPcat, applyRxSeed, createCatalog, loadWeights, RXW_DEF, type Product, type RxEnv, type RxSel, type RxWeights } from '../rx';

export interface RxDecision { reason: string; note: string; fu: string; by: string; at: string }
export interface HomeData { /** the daily run: log, signals, opportunities the runs made and the demo date (rules RN-09, RN-10) */ run: RunState; seed: SeedData; mkt: MktStore; rxsel: Record<string, RxSel>; rxdec: Record<string, RxDecision>; catalog: Product[]; /** saved scoring weights (Rules area); the defaults until an administrator saves */ weights: RxWeights; /** the Signal rules (Rules area): shared with the recommendation engine, changed in place by the Rules screens */ rules: SrRule[]; /** the stored rules were unreadable and the demo rules were put back */ rulesRecovered: '' | 'bad'; /** the execution requests, their emails and the records of the source systems (rules XR-01 to XR-11), in memory like the opportunities */ exec: ExecState }
export function createHomeData(cfg?: { weights?: RxWeights; catalog?: Product[]; rules?: SrRule[]; rulesRecovered?: '' | 'bad'; /** rule AR-07: the demo pack of the branch of Depok is ON */ depok?: boolean }): HomeData {
  const seed = cfg?.depok ? withDepok(createSeed()) : createSeed(), catalog = cfg?.catalog ?? createCatalog(), mkt = createMkt(), weights = { ...(cfg?.weights ?? RXW_DEF) };
  const rules = cfg?.rules ?? srSeed(), env: RxEnv = { lang: 'en', flags: {}, weights, catalog, customers: seed.CUS, opps: seed.OPPS, rules };
  return { run: emptyRunState(), seed, mkt, rxsel: applyRxSeed(seed, env), rxdec: {}, catalog, weights, rules, rulesRecovered: cfg?.rulesRecovered ?? '', exec: emptyExec() };
}

/** Session data for the running app: the seed plus the browser-kept marketing records, with their converted activities restored into the shared list (prototype load order). */
export function loadHomeData(): HomeData {
  const catalog = createCatalog(); applyPcat(catalog);
  setToday(BASE_TODAY);   // the seed is built on the base date; the stored demo date is applied after it (rule RN-12)
  const sr = loadRules(), d = createHomeData({ weights: loadWeights(), catalog, rules: sr.rules, rulesRecovered: sr.recovered, depok: getDepokPack() }), mkt = loadMkt(), run = loadRunState().state;
  const seed = restoreMktActs(mkt, d.seed); runHydrate(seed, run);
  return { ...d, mkt, seed, run };
}

/** The performance table the recommendation engine reads (rule PM-07). `undefined` until a run made an opportunity: nothing changes before that (PM-12). */
export function rxPerf(d: Pick<HomeData, 'seed' | 'run'>): PerfTable | undefined {
  if (!d.run.opps.length) return undefined;
  const cfg = perfCfgOf(d.run.th), r = runPerf(d.seed, d.run, cfg); return { metrics: r.metrics, p0: r.p0, cfg };
}
