// The oracle's RX seed: two earlier selections linked to existing activities and outcomes (OPP-0005 -> ACT-0009 / OUT-0002,
// OPP-0010 -> ACT-0008 / OUT-0001). Also adds `recIds` / `exp` to those records, exactly like the prototype does at load.
import type { SeedData } from '../data/types.ts';
import { rxFor, type Est, type RxEnv } from './engine.ts';

export interface RxSnap { id: string; key: string; act: string; code: string; amt: number | null; from: string; rank?: number; score: number | null; oid: string; est: Est }
export interface RxSel { recIds: string[]; snap: RxSnap[]; status: string; by: string; at: string; actId: string }
export const rxSnap = (r: ReturnType<typeof rxFor>['all'][number]): RxSnap =>
  ({ id: r.id, key: r.key, act: r.act, code: r.p ? r.p.code : '', amt: r.amt, from: r.from, rank: r.rank, score: r.score, oid: r.oid, est: r.est });

/** Mutates `data` (ACTS, OUTS) and returns the selections by opportunity id. `env` must be built from the same `data` with default weights. */
export function applyRxSeed(data: SeedData, env: RxEnv): Record<string, RxSel> {
  const sel: Record<string, RxSel> = {};
  const seed = (oid: string, key: string, aid: string) => {
    const o = data.OPPS.find((z) => z.id === oid), a = data.ACTS.find((z) => z.id === aid);
    if (!o || !a) return;
    const r = rxFor(o, env).all.find((z) => z.key === key);
    if (!r) return;
    sel[oid] = { recIds: [r.id], snap: [rxSnap(r)], status: 'confirmed', by: o.rm, at: a.created, actId: a.id };
    const ext = a as unknown as { recIds?: string[]; exp?: RxSnap[] };
    ext.recIds = [r.id]; ext.exp = [rxSnap(r)];
    data.OUTS.filter((z) => z.aid === aid).forEach((z) => { (z as unknown as { recIds?: string[] }).recIds = [r.id]; });
  };
  seed('OPP-0005', 'RNW', 'ACT-0009'); seed('OPP-0010', 'INS', 'ACT-0008');
  return sel;
}
