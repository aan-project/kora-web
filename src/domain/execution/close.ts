// The effect of a confirmed request on the opportunity (rules XR-01, XR-02): the opportunity is completed and ONE verified conversion is written (outcome `converted`), with the product and the amount of the request.
// Before the confirmation the opportunity stays in progress and nothing counts as a conversion.
import { pad } from '../data/dates.ts';
import type { Opportunity, Outcome, SeedData } from '../data/types.ts';
import { infoOf } from '../products/directory.ts';
import type { ExecutionRequest } from './request.ts';

/** The records a confirmation adds to the data: the verified conversion and the opportunity as completed. The amount of an Outcome is kept in billions of rupiah. */
export function xrConversion(seed: Pick<SeedData, 'OPPS' | 'OUTS'>, r: ExecutionRequest, today: string): { outs: Outcome[]; opps: Opportunity[] } | null {
  const oi = seed.OPPS.findIndex((o) => o.id === r.oppId); if (oi < 0) return null;
  const out: Outcome = { id: pad('OUT', seed.OUTS.length + 1), aid: r.actId, oi, key: 'converted', remarks: '', nextFu: '', cs: 'converted', product: infoOf(r.code)?.en ?? r.code, amt: Math.round((r.rupiah / 1e9) * 1e6) / 1e6, date: today, recIds: null };
  return { outs: [...seed.OUTS, out], opps: seed.OPPS.map((o, i) => (i === oi ? { ...o, status: 'completed' } : o)) };
}
