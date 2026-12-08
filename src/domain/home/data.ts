// Everything the Home screens read, in one object: shared records, marketing records, saved recommendation selections / decisions and the catalogue.
import { emptyLeave, loadLeave, type LeaveState } from '../handover/leave.ts';
import { hoApply, hoRun } from '../handover/plan.ts';
import { currentOrg } from '../org/store.ts';
import { getDepokPack, withDepok } from '../areas/depok.ts';
import { emptyExec, type ExecState } from '../execution/request.ts';
import { createSeed } from '../data';
import type { SeedData } from '../data/types.ts';
import { emptyRunState, loadRules, loadRunState, perfCfgOf, runHydrate, runPerf, srSeed, type PerfTable, type RunState, type SrRule } from '../rules';
import { BASE_TODAY, setToday } from '../time.ts';
import { applyPcat, applyRxSeed, createCatalog, loadWeights, RXW_DEF, type Product, type RxEnv, type RxSel, type RxWeights } from '../rx';

export interface RxDecision { reason: string; note: string; fu: string; by: string; at: string }
export interface HomeData { /** who is away and what was handed over (rules HO-01 to HO-05) */ leave: LeaveState; /** the daily run: log, signals, opportunities the runs made and the demo date (rules RN-09, RN-10) */ run: RunState; seed: SeedData; rxsel: Record<string, RxSel>; rxdec: Record<string, RxDecision>; catalog: Product[]; /** saved scoring weights (Rules area); the defaults until an administrator saves */ weights: RxWeights; /** the Signal rules (Rules area): shared with the recommendation engine, changed in place by the Rules screens */ rules: SrRule[]; /** the stored rules were unreadable and the demo rules were put back */ rulesRecovered: '' | 'bad'; /** the execution requests, their emails and the records of the source systems (rules XR-01 to XR-11), in memory like the opportunities */ exec: ExecState }
export function createHomeData(cfg?: { weights?: RxWeights; catalog?: Product[]; rules?: SrRule[]; rulesRecovered?: '' | 'bad'; /** rule AR-07: the demo pack of the branch of Depok is ON */ depok?: boolean }): HomeData {
  const seed = cfg?.depok ? withDepok(createSeed()) : createSeed(), catalog = cfg?.catalog ?? createCatalog(), weights = { ...(cfg?.weights ?? RXW_DEF) };
  const rules = cfg?.rules ?? srSeed(), env: RxEnv = { lang: 'en', flags: {}, weights, catalog, customers: seed.CUS, opps: seed.OPPS, rules };
  return { leave: emptyLeave(), run: emptyRunState(), seed, rxsel: applyRxSeed(seed, env), rxdec: {}, catalog, weights, rules, rulesRecovered: cfg?.rulesRecovered ?? '', exec: emptyExec() };
}

/** Session data for the running app: the seed (Marketing and its records were removed on 2026-11-20). */
export function loadHomeData(): HomeData {
  const catalog = createCatalog(); applyPcat(catalog);
  setToday(BASE_TODAY);   // the seed is built on the base date; the stored demo date is applied after it (rule RN-12)
  const sr = loadRules(), d = createHomeData({ weights: loadWeights(), catalog, rules: sr.rules, rulesRecovered: sr.recovered, depok: getDepokPack() }), run = loadRunState().state;
  const seed = d.seed; runHydrate(seed, run);
  // HO-05: a record whose task is gone after a reload is dropped; a task of an absent person that is open again is handed over again
  const stored = loadLeave(), box = { leave: { ...stored, items: stored.items.filter((h) => seed.ACTS.some((a) => a.id === h.act)) }, seed };
  if (box.leave.absences.length || box.leave.items.length) { box.seed.ACTS = hoApply(box.leave, box.seed.ACTS); hoRun(box, currentOrg(), run.today); }
  return { ...d, seed: box.seed, run, leave: box.leave };
}

/** The performance table the recommendation engine reads (rule PM-07). `undefined` until a run made an opportunity: nothing changes before that (PM-12). */
export function rxPerf(d: Pick<HomeData, 'seed' | 'run'>): PerfTable | undefined {
  if (!d.run.opps.length) return undefined;
  const cfg = perfCfgOf(d.run.th), r = runPerf(d.seed, d.run, cfg); return { metrics: r.metrics, p0: r.p0, cfg };
}
