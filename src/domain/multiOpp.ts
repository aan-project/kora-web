// The scenario "customer with several opportunities" (owner 2026-11-19, rule DA-04): the seed gives each customer one opportunity, so a second and a third one are added for a customer when the scenario is on, and taken away when it is off.
// They are real records, appended at the END of the list (an activity keeps its index into the opportunities), so the list, the customer page and every count agree. They are never added twice; a removal keeps one that has an activity or is no longer open.
import { dAdd, pad } from './data/dates.ts';
import { isActive } from './data/derive.ts';
import type { Opportunity, OppType, SeedData } from './data/types.ts';

/** The number the ids of these opportunities start from: far above the ones of the seed. */
export const MULTI_FROM = 5000;
export const isMulti = (o: Pick<Opportunity, 'id'>): boolean => Number(o.id.slice(4)) >= MULTI_FROM;
const TYPES: readonly OppType[] = ['investment', 'maturity', 'retention', 'inactivity', 'campaign'];

/** The two extra opportunities of a customer, from the one it has: other types, a lower score (so the quick actions still go to the first), the same RM and the same status family. */
export function multiRows(seed: Pick<SeedData, 'CUS' | 'OPPS'>, cid: string): Opportunity[] {
  const o = seed.OPPS.find((x) => x.cid === cid && !isMulti(x)), n = seed.CUS.findIndex((c) => c.id === cid); if (!o || n < 0) return [];
  const types = TYPES.filter((t) => t !== o.type).slice(n % 2, (n % 2) + 2), ch: readonly Opportunity['ch'][] = ['whatsapp', 'email', 'meeting', 'phone'];
  return types.map((type, k) => ({
    ...o, id: pad('OPP', MULTI_FROM + n * 2 + k), type, pri: o.pri === 'high' && k === 0 ? 'medium' : 'low', score: Math.max(10, o.score - 12 - k * 9), status: 'new', created: dAdd(-1 - k), expiry: dAdd(25 + k * 10), due: dAdd(3 + k * 4),
    a: Math.round(o.a * (0.7 - k * 0.25) * 100) / 100, b: o.b, ch: ch[(n + k) % ch.length]!, dismissReason: undefined,
  }));
}
/** The seed with the extra opportunities of the customer (the same seed when it already has them or has none). */
export function withMulti(seed: SeedData, cid: string): SeedData {
  const add = multiRows(seed, cid).filter((r) => !seed.OPPS.some((x) => x.id === r.id)); return add.length ? { ...seed, OPPS: [...seed.OPPS, ...add] } : seed;
}
/** The seed without the extra opportunities that are open and have no activity (the same seed when there is nothing to take away). */
export function withoutMulti(seed: SeedData): SeedData {
  const used = new Set(seed.ACTS.map((a) => a.oi)), keep = seed.OPPS.filter((o, i) => !(isMulti(o) && isActive(o) && o.status === 'new' && !used.has(i)));
  return keep.length === seed.OPPS.length ? seed : { ...seed, OPPS: keep };
}
