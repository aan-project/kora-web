// Sub rules (rules SB-01 to SB-05, owner decision 2026-11-20): a Branch Manager proposes a sub rule of a rule of the Administrator for his own area; the Administrator approves and publishes it; once it is live the sub rule REPLACES its parent in that area (the parent keeps running in every other area), so a customer never gets the same opportunity twice.
import { AREAS, inAreas, isAllAreas, ruleAreas } from '../areas/areas.ts';

/** The sentinel area of a parent whose every area is taken by sub rules: it matches no customer. */
export const SR_NOAREA = 'none';
interface Sub { id: string; status: string; areas?: string[]; parent?: string }
/** Rule SB-03: the rules as they are EVALUATED. A live parent loses the areas of its live sub rules; a rule without a live sub rule is returned as it is (the same object). */
export function srSubstitute<T extends Sub>(rules: readonly T[]): T[] {
  return rules.map((r) => {
    if (r.parent) return r;
    const taken = new Set(rules.filter((s) => s.parent === r.id && s.status === 'active').flatMap((s) => [...ruleAreas(s)]));
    if (!taken.size) return r;
    const base = isAllAreas(ruleAreas(r)) ? AREAS.map((a) => a.id) : [...ruleAreas(r)], rest = base.filter((a) => !taken.has(a));
    return { ...r, areas: rest.length ? rest : [SR_NOAREA] };
  });
}
/** Rule SB-01: can a Branch Manager of `area` propose a sub rule of this rule? A live rule of the Administrator that applies in the area, is not itself a sub rule, and has no sub rule for the area yet (open or live). */
export function srSubEligible(r: Sub & { ownerRole: string; ver: number }, rules: readonly Sub[], area: string | null): boolean {
  if (!area || r.parent || r.ownerRole !== 'adm' || r.status !== 'active' || !inAreas(ruleAreas(r), area)) return false;
  return !rules.some((s) => s.parent === r.id && s.status !== 'archived' && inAreas(ruleAreas(s), area));
}
