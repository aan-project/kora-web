// What a confirmation does to the data of the app (rules XR-01, XR-02): the opportunity is completed and the verified conversion is written. The caller passes the app data inside `mutate`.
import type { SeedData } from '../data/types.ts';
import { xrConversion } from './close.ts';
import type { ExecState } from './request.ts';

export function xrSettle(d: { seed: SeedData; exec: ExecState }, ids: readonly string[], today: string): void {
  for (const id of ids) {
    const r = d.exec.reqs.find((x) => x.id === id); if (!r || r.status !== 'confirmed') continue;
    const c = xrConversion(d.seed, r, today); if (c) d.seed = { ...d.seed, OUTS: c.outs, OPPS: c.opps };
  }
}
