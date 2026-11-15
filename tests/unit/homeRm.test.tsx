// M6 slice 6.5: the RM Home equals the prototype's homeView() for 18 scenario / language combinations, and its two chart option builders equal mkChart's
// (baseline/golden/home-rm.json; fixed clock 10:15; ApexCharts stubbed in the oracle; the activity-log card is not part of this slice).
import { modernVars } from './helpers/legacy';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/home-rm.json';
import { createSeed } from '../../src/domain/data';
import { rmHomeSets, trendWeeks } from '../../src/domain/home/rmHome';
import { canon } from './helpers/canon';
import { chartOptions, flagsOf, renderRm } from './helpers/rmFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle and no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases).toHaveLength(18); }); });

describe('markup equals homeView()', () => {
  for (const c of golden.cases) {
    it(`${c.name} (${c.lang})`, () => { expect(canon(renderRm(c.lang as 'en' | 'id', c.fx))).toBe(canon(c.html)); });
  }
});

describe('chart options equal mkChart()', () => {
  for (const key of Object.keys(golden.charts)) {
    it(key, () => {
      const [lang, mode, id] = key.split('/');
      expect(chartOptions(id as 'dist' | 'trend', lang as 'en' | 'id', mode === 'dark', modernVars(golden.cv as Record<string, string>))).toEqual((golden.charts as Record<string, unknown>)[key]);
    });
  }
});

describe('sets', () => {
  const S = createSeed();
  it('Andi Wijaya: active, high, due, follow-up, top 5 order', () => {
    const x = rmHomeSets('Andi Wijaya', S.OPPS, S.ACTS, S.CUS, {});
    expect([x.A.length, x.H.length, x.top.length, x.signals.length]).toEqual([x.A.length, x.H.length, Math.min(5, x.A.length), Math.min(5, x.mine.length)]);
    expect(x.top.map((o) => o.pri)).toEqual([...x.top.map((o) => o.pri)].sort((a, b) => ({ high: 3, medium: 2, low: 1 }[b] as number) - ({ high: 3, medium: 2, low: 1 }[a] as number)));
  });
  it('scenario flags empty the sets', () => {
    const x = rmHomeSets('Andi Wijaya', S.OPPS, S.ACTS, S.CUS, flagsOf(['noopp', 'noact']));
    expect([x.mine.length, x.A.length, x.myActs.length, x.due, x.fu, x.reengage.length]).toEqual([0, 0, 0, 0, 0, 0]);
  });
  it('trend buckets add up to all opportunities', () => { expect(trendWeeks(S.OPPS).reduce((a, b) => a + b, 0)).toBe(S.OPPS.length); });
});
