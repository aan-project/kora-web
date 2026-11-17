// M9 slice 9.2: the Analytics screen equals the prototype (baseline/golden/analytics.json, captured from the frozen oracle with tools/m9_capture_analytics.py):
// anView() for every load state, scenario, role, language, period, filter and team-table state; the page head; the filter drawer; and the options of the seven charts.
import { modernVars } from './helpers/legacy';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/analytics.json';
import { chartBase, chartLook } from '../../src/design-system/adapters/chartBase';
import { AN_CHARTS, anChartOptions, perApply, emptyAnFilters } from '../../src/domain/analytics/anState';
import { canon } from './helpers/canon';
import { anSetup, renderDrawer, renderHead, renderView, type AnCase } from './helpers/anFixture';

beforeEach(() => { localStorage.clear(); });
const cases = golden.cases as unknown as AnCase[];
const label = (c: AnCase, i: number) => `${i} ${c.name} [${c.role} ${c.lang} ${c.per} ${Object.keys(c.f).length ? JSON.stringify(c.f) : ''} ${c.st}${c.err ? ':' + c.err : ''}${c.meta.empty ? ' empty' : ''}${c.meta.partial ? ' partial' : ''}${c.sc.length ? ' ' + c.sc.join('+') : ''}${c.crit ? ' crit' : ''}${c.cfail.length ? ' cfail' + c.cfail.length : ''}${c.table ? ' ' + c.table : ''}${Object.keys(c.r).length ? ' ' + JSON.stringify(c.r) : ''}]`;

describe('golden provenance', () => { it('oracle, no page errors, table library absent', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.meta.dt).toBe(false); expect(cases.length).toBeGreaterThan(250); expect(Object.keys(golden.charts).length).toBe(golden.chartSpecs.length * 7); }); });
describe('view equals anView()', () => { cases.forEach((c, i) => it(label(c, i), () => { expect(canon(renderView(c))).toBe(canon(c.view)); })); });
describe('head equals pageHead(analytics)', () => { cases.filter((_, i) => i % 7 === 0).forEach((c, i) => it(label(c, i * 7), () => { expect(canon(renderHead(c))).toBe(canon(c.head)); })); });
describe('filter drawer equals anFilterDrawer()', () => { cases.filter((_, i) => i % 5 === 0).forEach((c, i) => it(label(c, i * 5), () => { expect(canon(renderDrawer(c))).toBe(canon(c.drawer)); })); });

const SER = (o: unknown) => JSON.parse(JSON.stringify(o, (_k, v) => (typeof v === 'function' ? 'fn:' + JSON.stringify([0, 0.4, 1.5, 2.5].map((x) => { try { return (v as (n: number) => unknown)(x); } catch { return 'E'; } })) : v)));
describe('chart options equal mkChart()', () => {
  const cvMap = modernVars(golden.cv as Record<string, string>), cv = (n: string) => cvMap[n] ?? '';
  (golden.chartSpecs as unknown as { role: string; lang: string; mode: string; per: string; f: Record<string, string>; part: boolean }[]).forEach((s, i) => {
    for (const id of AN_CHARTS) it(`${i} ${id} ${s.role} ${s.lang} ${s.mode} ${s.per} ${JSON.stringify(s.f)}${s.part ? ' partial' : ''}`, () => {
      const base = chartBase(s.mode === 'dark', cv), { env } = anSetup({ role: s.role, lang: s.lang, per: s.per, f: s.f, sc: [], table: null, r: {}, meta: { empty: false, partial: s.part }, st: 'ok', err: '', crit: false, cfail: [] });
      let A = perApply({ per: 'last30', f: emptyAnFilters() }, s.per); A = { ...A, f: { ...A.f, ...s.f } };
      expect(SER(anChartOptions(id, base, cv, env, A, s.part))).toEqual(chartLook((golden.charts as Record<string, unknown>)[`${i}/${id}`] as never));   // CT-01 and CT-02: the charts of the app share one look, the oracle is read through it
    });
  });
});
