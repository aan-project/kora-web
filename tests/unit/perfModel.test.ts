// M9 slice 9.2: the performance model (period, data selection, KPI rows, status, funnel, findings, actions, breakdowns) and the eleven report sections equal the prototype
// for role x language x period x filter x scenario combinations (baseline/golden/perf-model.json, captured from the frozen oracle with tools/m9_capture_perf.py).
import { foldAsg, normAs } from './helpers/canon';
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/perf-model.json';
import { createHomeData } from '../../src/domain/home/data';
import { RXW_DEF, type RxEnv } from '../../src/domain/rx';
import { EMPTY_FILTER, perfModel, perfSec, periodOf, PRESETS, type Calc, type PerfEnv } from '../../src/domain/analytics';
import { scOn } from '../../src/scenarios/model';
import type { RoleKey } from '../../src/domain/roles/roles';

type Case = (typeof golden.cases)[number];
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
const SECS = ['exec', 'kpi', 'cmp', 'opp', 'eng', 'conv', 'rec', 'team', 'find', 'act', 'app'];
const HD = createHomeData();
const json = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
/** AS-01, AS-03, AS-04 (2026-12-01): the links to the tabs of Activities (Overdue, Follow-ups, Team Tasks) read My Tasks; both sides are put in the same words. */
const nj = <T,>(v: T): T => foldAsg(JSON.parse(normAs(JSON.stringify(v))));

function envOf(c: Case): PerfEnv {
  const active = new Set<string>(c.sc), lang = c.lang as 'en' | 'id';
  const rxdec: Record<string, { reason: string }> = {};
  ((c.model as unknown as { decIds: string[] }).decIds).forEach((id, i) => { rxdec[id] = { reason: i % 2 ? 'declined' : 'unsuitable' }; });
  const rxEnv: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  return { lang, role: c.role as RoleKey, sessName: NAME[c.role]!, flags: { noteam: scOn(active, 'analytics', 'noteam') }, active, seed: HD.seed, rxsel: HD.rxsel, rxdec, rxEnv, now: new Date(2026, 9, 3, 10, 15) };
}
const sum = (c: Calc) => {
  const ids = (a: { id?: string }[]) => a.map((x) => x.id), o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) if (typeof v === 'number' || typeof v === 'string') o[k] = v;
  return json({ ...o, opps: ids(c.opps), base: ids(c.base), acts: ids(c.acts), doneL: ids(c.doneL), overL: ids(c.overL), eng: c.eng.map((e) => [e.date, e.out, e.rm, e.cid, e.ch].join('|')), conv: ids(c.conv), outs: ids(c.outs), F: c.F });
};
const caseName = (c: Case) => `${c.role} ${c.lang} ${c.per.join('..')}${Object.keys(c.F).length ? ' ' + JSON.stringify(c.F) : ''}${c.sc.length ? ' [' + c.sc.join(',') + ']' : ''}${c.dec ? ' dec' : ''}`;

describe('golden provenance', () => { it('oracle, no page errors, enough cases', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases.length).toBe(golden.meta.n); expect(golden.cases.length).toBeGreaterThan(180); }); });

describe('periodOf', () => {
  it('presets and their comparison ranges', () => {
    expect(periodOf('last30')).toMatchObject({ from: '2026-09-04', to: '2026-10-03', cfrom: '2026-08-05', cto: '2026-09-03', days: 30, cdays: 30, inc: false });
    expect(periodOf('month')).toMatchObject({ from: '2026-10-01', to: '2026-10-03', cfrom: '2026-09-01', cto: '2026-09-03', inc: true });
    expect(periodOf('prevmonth')).toMatchObject({ from: '2026-09-01', to: '2026-09-30', cfrom: '2026-08-01', cto: '2026-08-31' });
    expect(periodOf('quarter')).toMatchObject({ from: '2026-10-01', inc: true });
    expect(periodOf('all')).toMatchObject({ none: true });
    expect(PRESETS.length).toBe(7);
  });
  it('custom range errors', () => {
    expect(periodOf('custom', '', '2026-09-20').err).toBe('need'); expect(periodOf('custom', '2026-09-20', '2026-09-01').err).toBe('order');
    expect(periodOf('custom', '2026-09-01', '2026-12-01').err).toBe('future'); expect(periodOf('custom', '2025-01-01', '2026-09-30').err).toBe('long');
  });
});

describe('performance model equals the prototype', () => {
  golden.cases.forEach((c) => it(caseName(c), () => {
    const env = envOf(c), P = periodOf(c.per[0] as string, c.per[1], c.per[2]), F = { ...EMPTY_FILTER, ...c.F };
    const M = perfModel(env, P, F), g = c.model as Record<string, unknown> & { secs?: Record<string, unknown> };
    expect(nj(M.P)).toEqual(nj(g.P)); expect(nj(M.F)).toEqual(nj(g.F));
    expect(nj(M.rows)).toEqual(nj(g.rows));
    expect(nj({ st: M.st.st, up: M.st.up, dn: M.st.dn, stb: M.st.stb, S: M.st.S.map((x) => x.k) })).toEqual(nj(g.st));
    expect(nj(M.fun)).toEqual(nj(g.fun)); expect(nj(M.fnd)).toEqual(nj(g.fnd)); expect(nj(M.acts)).toEqual(nj(g.acts)); expect(nj(M.bk)).toEqual(nj(g.bk));
    expect(nj(M.X)).toEqual(nj(g.X)); expect([M.empty, M.asof, M.gen]).toEqual([g.empty, g.asof, g.gen]);
    expect(nj(sum(M.cur))).toEqual(nj(g.cur)); expect(nj(M.prev ? sum(M.prev) : null)).toEqual(nj(g.prev));
    if (g.secs) for (const k of SECS) { if (k === 'rec' && !(g.secs as Record<string, unknown>)[k]) continue; expect(nj(perfSec(env, k, M))).toEqual(nj(g.secs[k])); }
  }));
});
