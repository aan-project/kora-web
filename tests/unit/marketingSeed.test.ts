// M6 slice 6.3: the marketing seed and its helpers equal the frozen prototype (baseline/golden/marketing.json, captured by tools/m6_capture_mkt.py).
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/marketing.json';
import { createSeed } from '../../src/domain/data';
import { BRF_LIVE, BT, createMkt, mkCrit, mktDot, nextActId, nextId, seedMkt, validMk } from '../../src/domain/marketing';
import { BSI } from '../../src/domain/badgeMaps';

const g = golden.data;
const json = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

describe('marketing seed equals the oracle', () => {
  it('seedMkt (4 segments, 3 briefs, 2 requests)', () => { const s = seedMkt(); expect(json(s)).toEqual(g.seed); expect([s.segs.length, s.briefs.length, s.reqs.length, s.acts.length]).toEqual([4, 3, 2, 0]); });
  it('the loaded store (seed after the load-time normalisation)', () => { expect(json(createMkt())).toEqual(g.mk); });
  it('createMkt returns an independent copy each time', () => { const a = createMkt(); a.segs[0].name = 'x'; a.reqs[0].acts.push('ACT-1'); expect(createMkt().segs[0].name).toBe('Priority idle cash'); expect(createMkt().reqs[0].acts).toEqual([]); });
  it('every brief points to an existing segment, and its request back to it', () => {
    const m = createMkt(); m.briefs.forEach((b) => { expect(m.segs.some((s) => s.id === b.seg)).toBe(true); if (b.reqId) expect(m.reqs.find((r) => r.id === b.reqId)?.briefId).toBe(b.id); });
  });
});

describe('helpers equal the oracle', () => {
  it('BRF_LIVE and the status transitions', () => { expect([...BRF_LIVE]).toEqual(g.live); expect(BT).toEqual(g.bt); });
  it('brief status colours cover every status of the transitions', () => { Object.keys(BT).forEach((k) => expect(BSI[k]).toBeDefined()); });
  it('mkCrit', () => {
    const inputs = [undefined, {}, { seg: 'Mass', aumMin: 5 }, { seg: 'X', bogus: 1 }];
    inputs.forEach((o, i) => expect(json(mkCrit(o as never))).toEqual(g.crit[i]));
  });
  it('nextId', () => { g.nextId.forEach(([p, list, r]) => expect(nextId(p as string, list as { id: string }[])).toBe(r)); });
  it('nextActId', () => { const S = createSeed(); const lists = [[], S.ACTS, [{ id: 'ACT-0099' }]]; lists.forEach((l, i) => expect(nextActId(l)).toBe(g.nextAct[i][1])); });
  it('validMk', () => {
    const inputs = [null, {}, { v: 1, segs: [], briefs: [], reqs: [], acts: [] }, { v: 1, segs: [], briefs: [], reqs: [] }, { v: 2, segs: [], briefs: [], reqs: [], acts: [] }, createMkt()];
    inputs.forEach((v, i) => expect(validMk(v)).toBe(g.valid[i]));
  });
  it('mktDot over 80 days', () => { const m = createMkt(); expect(g.dots).toHaveLength(80); g.dots.forEach(([d, r]) => expect(mktDot(m.briefs, d)).toBe(r)); });
});
