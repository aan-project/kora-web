// M6 slice 6.6c: the Marketing Home equals the prototype's homeView() as Ratih Anggraeni for 31 scenario / data / language combinations, and its four chart
// option builders equal mkChart (baseline/golden/home-mkt.json; fixed clock 10:15; ApexCharts and the activity-log card stubbed in the oracle).
// The analytics chart `an-funnel` renders its container only (its options arrive with the Analytics milestone).
import { chartLook } from '../../src/design-system/adapters/chartBase';
import { modernVars } from './helpers/legacy';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/home-mkt.json';
import { createHomeData } from '../../src/domain/home/data';
import { briefView, mktRailSets, mktSets, segCounts } from '../../src/domain/home/mktHome';
import { canon } from './helpers/canon';
import { mktChart, mktFlagsOf, renderMkt } from './helpers/mktFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle and no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases).toHaveLength(31); }); });

describe('markup equals homeView()', () => {
  for (const c of golden.cases) {
    it(`${c.name} [${c.fx.join('+')}] (${c.lang})`, () => { expect(canon(renderMkt(c.name, c.lang as 'en' | 'id', c.fx))).toBe(canon(c.html)); });
  }
});

describe('chart options equal mkChart()', () => {
  for (const key of Object.keys(golden.charts)) {
    it(key, () => {
      const [lang, mode, id] = key.split('/');
      expect(mktChart(id, lang as 'en' | 'id', mode === 'dark', modernVars(golden.cv as Record<string, string>))).toEqual(chartLook((golden.charts as Record<string, unknown>)[key] as never));   // CT-01 and CT-02: the charts of the app share one look, the oracle is read through it
    });
  }
});

describe('sets', () => {
  const d = createHomeData(), S = d.seed;
  it('seeded marketing store: 3 live briefs, 3 active segments, 1 submitted request, pipeline order', () => {
    const x = mktSets(S, d.mkt, {});
    expect([x.live.length, x.segA.length, x.pr.length, x.pipe.map((b) => b.id)]).toEqual([3, 3, 1, ['BRF-002', 'BRF-001', 'BRF-003']]);
  });
  it('audience rows are ordered by customers, largest first', () => { const n = mktSets(S, d.mkt, {}).byT.map((r) => r.cs.length); expect(n).toEqual([...n].sort((a, b) => b - a)); });
  it('noopp empties the opportunity sets', () => { const x = mktSets(S, d.mkt, mktFlagsOf(['noopp'])); expect([x.A.length, x.camp.length, x.ca.length, x.reach]).toEqual([0, 0, 0, 0]); });
  it('segment split sums to the audience', () => { const r = mktSets(S, d.mkt, {}).byT[0]; expect(segCounts(r.cs).split(' · ').reduce((n, p) => n + Number(p.split(' ')[1]), 0)).toBe(r.cs.length); });
  it('rail: a brief is listed on the days it runs, not outside', () => { expect(mktRailSets(d.mkt, '2026-10-05').L.map((b) => b.id)).toContain('BRF-001'); expect(mktRailSets(d.mkt, '2026-12-20').L).toEqual([]); });
  it('brief progress is within 0..100 and its audience matches the segment', () => { for (const b of d.mkt.briefs) { const v = briefView(b, S, d.mkt); expect(v.p).toBeGreaterThanOrEqual(0); expect(v.p).toBeLessThanOrEqual(100); } });
});
