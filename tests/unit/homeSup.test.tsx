// M6 slice 6.6a: the Supervisor Home equals the prototype's homeView() as Yohanes Setiawan for 24 scenario / language combinations, and its status chart
// options equal mkChart('h-status') (baseline/golden/home-sup.json; fixed clock 10:15; ApexCharts and the activity-log card stubbed in the oracle).
import { modernVars } from './helpers/legacy';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/home-sup.json';
import { supSets, noActHi } from '../../src/domain/home/supHome';
import { TEAM } from '../../src/domain/roles/roles';
import { canon } from './helpers/canon';
import { renderSup, statusChart, supData, supFlagsOf } from './helpers/supFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle and no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases).toHaveLength(24); }); });

describe('markup equals homeView()', () => {
  for (const c of golden.cases) {
    it(`${c.name} (${c.lang})`, () => { expect(canon(renderSup(c.lang as 'en' | 'id', c.fx, c.name === 'rxdec'))).toBe(canon(c.html)); });
  }
});

describe('chart options equal mkChart()', () => {
  for (const key of Object.keys(golden.charts)) {
    it(key, () => {
      const [lang, mode] = key.split('/');
      expect(statusChart(lang as 'en' | 'id', mode === 'dark', modernVars(golden.cv as Record<string, string>))).toEqual((golden.charts as Record<string, unknown>)[key]);
    });
  }
});

describe('sets', () => {
  const d = supData(), S = d.seed;
  const run = (fx: string[]) => supSets(TEAM.members, TEAM.id, S.OPPS, S.ACTS, S.OUTS, d.mkt, supFlagsOf(fx));
  it('team of four; every member listed in the workload', () => { const x = run([]); expect(x.mem).toHaveLength(4); expect(x.load.map((r) => r.rm)).toEqual([...TEAM.members]); });
  it('noteam drops two members and their opportunities', () => { const x = run(['noteam']); expect(x.mem).toEqual(['Andi Wijaya', 'Rizky Pratama']); expect(x.allT.every((o) => x.mem.includes(o.rm))).toBe(true); });
  it('noopp / noact empty their sets', () => { const x = run(['noopp', 'noact']); expect([x.allT.length, x.A.length, x.acts.length, x.due, x.over.length, x.hpNo.length]).toEqual([0, 0, 0, 0, 0, 0]); });
  it('high-priority without activity: sorted by score, each really has none', () => {
    const x = run([]); expect(x.hpNo.every((o) => noActHi(o, S.OPPS, S.ACTS))).toBe(true);
    expect(x.hpNo.map((o) => o.score)).toEqual([...x.hpNo.map((o) => o.score)].sort((a, b) => b - a));
  });
  it('top is ordered by priority then score', () => { const r = { high: 3, medium: 2, low: 1 } as Record<string, number>, x = run([]); for (let i = 1; i < x.top.length; i++) { const a = x.top[i - 1], b = x.top[i]; expect(r[a.pri] > r[b.pri] || (r[a.pri] === r[b.pri] && a.score >= b.score)).toBe(true); } });
  it('signals: five newest', () => { const x = run([]); expect(x.signals).toHaveLength(Math.min(5, x.allT.length)); });
});
