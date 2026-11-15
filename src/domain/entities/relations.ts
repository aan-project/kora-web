// Entity relations (rule EN-02): one hop, three states that are told apart. Pure.
import type { Benchmark, EntData, Goal, HoldingX, InsurancePolicy, Link, Portfolio, RecurringInstruction, ServiceCase } from './types.ts';

/** `established`: the target exists. `none`: the relation really does not exist. `unavailable`: its data is not available, or the target it names is missing. */
export type Rel<T> = { st: 'established'; to: T } | { st: 'none' } | { st: 'unavailable' };
const pick = <T extends { id: string }>(l: Link, all: readonly T[]): Rel<T> => {
  if (l.k === 'none') return { st: 'none' };
  if (l.k === 'unavailable') return { st: 'unavailable' };
  const t = all.find((x) => x.id === l.id); return t ? { st: 'established', to: t } : { st: 'unavailable' };
};
export const holdingGoal = (h: HoldingX, d: Pick<EntData, 'goals'>): Rel<Goal> => pick(h.goalLink, d.goals);
export const portfolioGoal = (p: Portfolio, d: Pick<EntData, 'goals'>): Rel<Goal> => pick(p.goalLink, d.goals);
export const portfolioBenchmark = (p: Portfolio, d: Pick<EntData, 'benchmarks'>): Rel<Benchmark> => pick(p.benchmarkLink, d.benchmarks);
export const instructionHolding = (r: RecurringInstruction, d: Pick<EntData, 'holdings'>): Rel<HoldingX> => pick(r.holdingLink, d.holdings);
/** The cases of a policy: `established` with the cases that name it, `none` when the cases are reported and no one names it, `unavailable` when the cases of the policy are not reported. */
export function policyCases(p: InsurancePolicy, d: Pick<EntData, 'cases'>): Rel<ServiceCase[]> {
  if (!p.caseSync) return { st: 'unavailable' };
  const c = d.cases.filter((x) => x.policyLink.k === 'id' && x.policyLink.id === p.id);
  return c.length ? { st: 'established', to: c } : { st: 'none' };
}
