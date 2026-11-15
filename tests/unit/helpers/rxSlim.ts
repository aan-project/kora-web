// Shared by the RX engine test and the sandbox check: the same "slim" projection the capture tool (tools/m6_capture_rx.py) records.
import type { Lang } from '../../../src/i18n';
import { createSeed } from '../../../src/domain/data';
import { createCatalog, rxFor, RXW_DEF, type Rec, type RxCtx, type RxEnv, type RxFlag, type RxWeights } from '../../../src/domain/rx';

export const slim = (r: Rec) => ({
  id: r.id, key: r.key, act: r.act, amt: r.amt, basis: r.basis, code: r.p ? r.p.code : null, ch: r.ch, from: r.from, hold: r.hold || null, hv: r.hv === undefined ? null : r.hv, elig: r.elig,
  needsVer: r.needsVer, chk: r.chk, F: r.F, score: r.score, stars: r.stars, est: r.est, conf: r.conf, rank: r.rank === undefined ? null : r.rank, srW: r.srW, srRule: r.srRule, W: r.W, oid: r.oid,
});
export const xs = (x: RxCtx) => ({
  conf: x.conf, missing: x.missing, base: x.base, avail: x.avail, amtBase: x.amtBase, rpExp: x.rpExp, verified: x.verified, obj: x.obj, liq: x.liq, over: x.over, cap: x.cap, stale: x.stale,
  ins: x.ins, k: x.k, hold: x.hold, off: x.off, offName: x.offName || null, srKeys: x.srKeys || null, srW: x.srW ?? null, srRule: x.srRule ?? null, // Playwright returns undefined as null
});
export interface GoldenCase { lang: Lang; state: string; flags: string[]; cap: boolean; weights: RxWeights | null; opps: { oid: string; all: unknown[]; ranked: string[]; excluded: string[]; x: unknown }[] }
export function runCase(c: GoldenCase) {
  const S = createSeed();
  const flags: Partial<Record<RxFlag, boolean>> = {};
  c.flags.forEach((f) => { flags[f as RxFlag] = true; });
  const env: RxEnv = { lang: c.lang, flags, weights: c.weights ?? RXW_DEF, catalog: createCatalog(), customers: S.CUS, opps: S.OPPS, capped: c.cap ? new Set(S.OPPS.map((o) => o.id)) : new Set() };
  return S.OPPS.map((o) => { const R = rxFor(o, env); return { oid: o.id, all: R.all.map(slim), ranked: R.ranked.map((r) => r.id), excluded: R.excluded.map((r) => r.id), x: xs(R.x) }; });
}
