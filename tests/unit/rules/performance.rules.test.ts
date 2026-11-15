// Rule guards: the performance of the rules from outcomes (PM-01 to PM-13; owner decision 2026-10-27, P2). Browser checks: tests/e2e/rules/performance.spec.ts. A failing test is a broken rule: do not weaken it.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data';
import type { Activity, Opportunity, Outcome } from '../../../src/domain/data/types.ts';
import { createHomeData, rxPerf } from '../../../src/domain/home/data.ts';
import { dictionaries } from '../../../src/i18n';
import { rxFor, type RxEnv } from '../../../src/domain/rx/engine.ts';
import {
  PERF_CFG, clearRunState, emptyRunState, loadRunState, migrateRunState, perfCount, perfGlobal, perfHistory, perfIgnore, perfMetrics, perfReconcile, perfRows, perfShrink, perfView, runAdvance, runApplySim, runConfirm, runHydrate,
  runIgnore, runPerf, runPerfStep, runSimPlan, runSimProfile, runSimulate, runSync, runToday, saveRunState, srSeed, SIM_NOTE, type PerfDismissal, type PerfRow, type RunCtx, type RunState,
} from '../../../src/domain/rules';
import { BASE_TODAY, setToday } from '../../../src/domain/time.ts';
import { scenariosOf } from '../../../src/scenarios/model';

afterEach(() => { setToday(BASE_TODAY); clearRunState(); });
const TODAY = '2026-11-20';
const day = (n: number): string => new Date(Date.parse(TODAY + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);   // n days from TODAY (negative: before)
const src = (...rv: [string, number][]) => ({ run: 'RUN-x', date: '2026-10-01', F: {}, signals: rv.map(([rule, ver], i) => ({ id: 'SIG-' + i, rule, ver, sev: 'medium' as const, name: rule, why: '' })) });
const mkOpp = (id: string, age: number, status = 'new', s: ReturnType<typeof src> | null = src(['SRL-A', 1])): Opportunity => ({ id, cid: 'CUS-0001', type: 'inactivity', pri: 'medium', score: 50, status, created: day(-age), expiry: day(30), due: day(-age), product: 'Mutual Fund', a: 0, b: 40, ch: 'phone', rm: 'Andi Wijaya', ...(s ? { src: s } : {}) } as Opportunity);
const mkAct = (oi: number): Activity => ({ id: 'ACT-' + oi, oi, ch: 'phone', due: day(0), at: '10:00', state: 'done', rm: 'x', created: day(0), outcome: '', title: '', notes: '' });
const mkOut = (oi: number, key: string): Outcome => ({ id: 'OUT-' + oi + key, aid: 'ACT-' + oi, oi, key, remarks: '', nextFu: '', cs: 'pending', product: '', amt: 0, date: day(0) });
/** n opportunities of rule A at the given age: the spec of each says what happened */
type Spec = { status?: string; act?: boolean; out?: string };
function metrics(specs: Spec[], age = 20, cfg = PERF_CFG, s = src(['SRL-A', 1])) {
  const opps = specs.map((x, i) => mkOpp('OPP-' + (i + 100), age, x.status ?? 'new', s)), acts: Activity[] = [], outs: Outcome[] = [];
  specs.forEach((x, i) => { if (x.act) acts.push(mkAct(i)); if (x.out) outs.push(mkOut(i, x.out)); });
  const rows = perfRows(opps, acts, outs); return perfMetrics(rows, TODAY, cfg);
}
const rep = (n: number, x: Spec): Spec[] => Array.from({ length: n }, () => x);

describe('performance: the metrics', () => {
  it('[PM-01] each metric has its own definition: Hit, Engaged (an activity OR an outcome Interested, Need more information, Follow-up required, Converted), Converted, Dismissed, Expired, No response', () => {
    const m = metrics([
      {}, { act: true }, { out: 'interested' }, { out: 'need_info' }, { out: 'follow_up' }, { out: 'converted' }, { out: 'not_interested' }, { out: 'no_response' }, { status: 'dismissed' }, { status: 'expired' },
    ])[0]!;
    expect(m.sample).toEqual({ hit: 10, engaged: 5, converted: 1, dismissed: 1, expired: 1, noResponse: 1 });   // act, interested, need_info, follow_up, converted; not_interested and no_response alone are not engaged
    expect(m.ratio).toEqual({ engaged: 0.5, converted: 0.1, dismissed: 0.1, expired: 0.1, noResponse: 0.1 });
    expect(perfCount([])).toEqual({ hit: 0, engaged: 0, converted: 0, dismissed: 0, expired: 0, noResponse: 0 });
  });
  it('[PM-01] per rule and per version; an opportunity of two rules counts for both, once for each; an opportunity without a source marker counts for none', () => {
    const opps = [mkOpp('OPP-1', 20, 'new', src(['SRL-A', 1])), mkOpp('OPP-2', 20, 'new', src(['SRL-A', 2])), mkOpp('OPP-3', 20, 'new', src(['SRL-A', 1], ['SRL-B', 1], ['SRL-A', 1])), mkOpp('OPP-4', 20, 'new', null)];
    const m = perfMetrics(perfRows(opps, [], []), TODAY), key = (x: { rule: string; ver: number }) => x.rule + 'v' + x.ver;
    expect(m.map(key)).toEqual(['SRL-Av1', 'SRL-Av2', 'SRL-Bv1']); expect(m.map((x) => x.window.hit)).toEqual([2, 1, 1]);
  });
  it('[PM-02] the window is 30 days and the sample is the opportunities at least 14 days old; a rule needs the minimum sample (5, here also 9 and 10)', () => {
    const at = (age: number) => perfMetrics(perfRows([mkOpp('OPP-1', age)], [], []), TODAY)[0];
    expect(at(30)?.window.hit).toBe(1); expect(at(31)).toBeUndefined(); expect(at(0)?.sample.hit).toBe(0); expect(at(13)?.sample.hit).toBe(0); expect(at(14)?.sample.hit).toBe(1);
    expect(PERF_CFG.windowDays).toBe(30); expect(PERF_CFG.matureDays).toBe(14); expect(PERF_CFG.minSample).toBe(5);
    const n = (k: number, cfg = PERF_CFG) => metrics(rep(k, { out: 'interested' }), 20, cfg)[0]!;
    expect(n(4).enough).toBe(false); expect(n(4).failing).toEqual([]); expect(n(5).enough).toBe(true);
    const ten = { ...PERF_CFG, minSample: 10 }; expect(n(9, ten).enough).toBe(false); expect(n(10, ten).enough).toBe(true);
    const mix = metrics([...rep(5, { out: 'interested' }), ...rep(3, {})], 20)[0]!;   // all of them old: 8 in the sample
    expect(mix.sample.hit).toBe(8);
    const young = perfMetrics(perfRows([...Array.from({ length: 5 }, (_, i) => mkOpp('OPP-' + i, 20)), ...Array.from({ length: 5 }, (_, i) => mkOpp('OPP-y' + i, 5))], [], []), TODAY)[0]!;
    expect(young.window.hit).toBe(10); expect(young.sample.hit).toBe(5);
  });
  it('[PM-03] Needs review when, on an enough sample, engaged is below 20% OR converted below 5% OR dismissed above 50% (strict); each criterion alone and together', () => {
    const f = (specs: Spec[]) => metrics(specs)[0]!.failing;
    expect(f([...rep(1, { out: 'converted' }), ...rep(0, {}), ...rep(9, {})])).toEqual(['engaged']);                                   // 10%: engaged only (converted 10% is fine)
    expect(f([...rep(5, { out: 'interested' }), ...rep(5, {})])).toEqual(['converted']);                                              // engaged 50%, converted 0
    expect(f([...rep(6, { status: 'dismissed' }), ...rep(2, { out: 'interested' }), { out: 'converted' }, {}])).toEqual(['dismissed']);   // dismissed 60%, engaged 30%, converted 10%
    expect(f([...rep(10, { status: 'dismissed' })])).toEqual(['engaged', 'converted', 'dismissed']);
    expect(f([...rep(2, { out: 'converted' }), ...rep(8, {})])).toEqual([]);                                                          // engaged exactly 20%: not below
    expect(f([{ out: 'converted' }, ...rep(18, { out: 'interested' }), {}])).toEqual([]);                                              // converted exactly 5% (1 of 20)
    expect(f([...rep(5, { status: 'dismissed' }), ...rep(3, { out: 'interested' }), ...rep(2, { out: 'converted' })])).toEqual([]);   // dismissed exactly 50%
    expect([PERF_CFG.engagedMin, PERF_CFG.convertedMin, PERF_CFG.dismissedMax]).toEqual([0.2, 0.05, 0.5]);
    expect(f(rep(4, {}))).toEqual([]);                                                                                                 // not enough: nothing is flagged
  });
  it('[PM-12] the metrics are pure and deterministic: the same input twice gives the same output and the input is not changed', () => {
    const opps = [mkOpp('OPP-1', 20), mkOpp('OPP-2', 25, 'dismissed')], acts = [mkAct(0)], outs = [mkOut(0, 'interested')], before = JSON.stringify([opps, acts, outs]);
    const a = JSON.stringify(perfMetrics(perfRows(opps, acts, outs), TODAY)), b = JSON.stringify(perfMetrics(perfRows(opps, acts, outs), TODAY));
    expect(a).toBe(b); expect(JSON.stringify([opps, acts, outs])).toBe(before);
    const src0 = readFileSync('src/domain/rules/performance.ts', 'utf8'); expect(src0).not.toMatch(/Date\.now|new Date\(\)|Math\.random|localStorage|from 'react'/);
  });
});

describe('performance: the flag, Ignore and its limits', () => {
  const bad = () => metrics(rep(10, { status: 'dismissed' }))[0]!;   // engaged, converted and dismissed fail
  it('[PM-04] a flag never pauses, archives or changes a rule: the performance code has no way to', () => {
    const run = readFileSync('src/domain/rules/runStore.ts', 'utf8'), perf = readFileSync('src/domain/rules/performance.ts', 'utf8');
    expect(perf).not.toMatch(/paused|archived|\.status\s*=[^=]/);
    const part = run.slice(run.indexOf('performance of the rules (PM-01')); expect(part).not.toMatch(/'paused'|'archived'|rules\.(splice|push)|\.status\s*=[^=]/);
    const card = readFileSync('src/features/rules/PerfCard.tsx', 'utf8'); expect(card).toContain("R.rowAct('srEdit'"); expect(card).toContain("R.rowAct('srPause'");   // the existing flows, started by the Administrator
  });
  it('[PM-05] Ignore needs a note and a flag, and refuses when the metrics changed; it hides the flag for that version only', () => {
    const m = bad();
    expect(perfIgnore([], m, m.sig, '  ', 'A', TODAY)).toEqual({ ok: false, err: 'note' });
    expect(perfIgnore([], undefined, m.sig, 'x', 'A', TODAY)).toEqual({ ok: false, err: 'none' });
    expect(perfIgnore([], metrics(rep(10, { out: 'converted' }))[0]!, 'x', 'x', 'A', TODAY)).toEqual({ ok: false, err: 'none' });
    expect(perfIgnore([], m, m.sig + 'x', 'ok', 'A', TODAY)).toEqual({ ok: false, err: 'conflict' });
    const ok = perfIgnore([], m, m.sig, ' because ', 'A', TODAY); expect(ok.ok).toBe(true);
    const d = (ok as { dismissals: PerfDismissal[] }).dismissals; expect(d[0]).toMatchObject({ rule: 'SRL-A', ver: 1, note: 'because', crit: ['engaged', 'converted', 'dismissed'] });
    expect(perfView(m, d).state).toBe('ignored'); expect(perfView({ ...m, ver: 2 }, d).state).toBe('review');   // another version is still flagged
  });
  it('[PM-05] a criterion that recovered flags again when it fails again; a criterion that was not failing flags at once', () => {
    const m = bad(), d: PerfDismissal[] = [{ rule: 'SRL-A', ver: 1, by: 'A', at: TODAY, note: 'n', crit: ['engaged', 'converted', 'dismissed'] }];
    expect(perfReconcile(d, [m])).toBe(d);                                                                                              // nothing changed: the same array
    const rec = metrics([...rep(5, { out: 'converted' }), ...rep(5, { status: 'dismissed' })])[0]!;                                     // engaged and converted recovered, dismissed 50% is not above
    expect(rec.failing).toEqual([]); expect(perfReconcile(d, [rec])).toEqual([]);                                                       // no criterion left: dropped
    const part = metrics([...rep(5, { out: 'converted' }), ...rep(2, {}), ...rep(3, { status: 'dismissed' })])[0]!;                    // engaged 50% (ok), converted 50% (ok), dismissed 30%: nothing fails
    expect(perfReconcile(d, [part])).toEqual([]);
    const one = metrics([...rep(2, { out: 'interested' }), ...rep(8, { status: 'dismissed' })])[0]!;                                    // engaged 20% ok, converted 0 fails, dismissed 80% fails
    const dm = [{ ...d[0]!, crit: ['converted', 'dismissed'] as PerfDismissal['crit'] }]; expect(perfView(one, dm).state).toBe('ignored');
    const worse = metrics([...rep(1, { out: 'interested' }), ...rep(9, { status: 'dismissed' })])[0]!; expect(perfView(worse, dm).state).toBe('review');   // engaged fails too: a new criterion
    const back = perfReconcile(dm, [metrics([...rep(2, { out: 'interested' }), ...rep(2, { out: 'converted' }), ...rep(6, { status: 'dismissed' })])[0]!]);   // converted recovered (20%), dismissed 60% still fails
    expect(back).toEqual([{ ...dm[0]!, crit: ['dismissed'] }]); expect(perfView(one, back as PerfDismissal[]).state).toBe('review');                  // converted fails again: it flags again
  });
  it('[PM-05] only an Administrator (sig.publish) ignores; a scenario can revoke it or force the conflict; the flag state step writes one "flagged" when a version goes into review', () => {
    const D = createSeed(), rules = srSeed(), m = bad(), ctx = (role: RunCtx['role'], fx: (k: string) => boolean = () => false): RunCtx => ({ rules, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, role, actor: 'Fikri Ramadhan', fx });
    const s = emptyRunState();
    for (const role of ['rm', 'sup', 'mkt'] as const) { const r = runIgnore(s, ctx(role), [m], 'SRL-A', 1, m.sig, 'n'); expect(r.kind, role).toBe('denied'); expect(r.state).toBe(s); }
    expect(runIgnore(s, ctx('adm', (k) => k === 'perfnoperm'), [m], 'SRL-A', 1, m.sig, 'n').kind).toBe('denied');
    expect(runIgnore(s, ctx('adm', (k) => k === 'perfconflict'), [m], 'SRL-A', 1, m.sig, 'n').kind).toBe('conflict');
    expect(runIgnore(s, ctx('adm'), [m], 'SRL-A', 1, m.sig, '').kind).toBe('note');
    const ok = runIgnore(s, ctx('adm'), [m], 'SRL-A', 1, m.sig, 'fine'); expect(ok.kind).toBe('ignored'); expect(ok.state.flags).toHaveLength(1); expect(ok.state.seen['SRL-A|1']).toBe('ignored');
    const st = runPerfStep(s, [m]); expect(st.flagged.map((x) => x.rule)).toEqual(['SRL-A']); expect(st.state.seen['SRL-A|1']).toBe('review');
    expect(runPerfStep(st.state, [m])).toEqual({ state: st.state, flagged: [] }); expect(runPerfStep(st.state, [m]).state).toBe(st.state);   // idempotent: one event per going into review
    const ig = runIgnore(st.state, ctx('adm'), [m], 'SRL-A', 1, m.sig, 'fine').state, again = runPerfStep(ig, [bad()]); expect(again.flagged).toEqual([]);
  });
});

describe('performance: the recommendation score', () => {
  const D = createSeed(), hd = createHomeData(), env = (perf?: RxEnv['perf']): RxEnv => ({ lang: 'en', flags: {}, weights: hd.weights, rules: hd.rules, catalog: hd.catalog, customers: D.CUS, opps: D.OPPS, ...(perf ? { perf } : {}) });
  const runOpp = (): Opportunity => ({ ...D.OPPS[0]!, id: 'OPP-0099', type: 'investment', src: src(['SRL-001', 2]) });
  const table = (conv: number, n: number) => { const m = metrics(rep(n, {}), 20, PERF_CFG, src(['SRL-001', 2]))[0]!; return { metrics: [{ ...m, sample: { ...m.sample, converted: conv, hit: n }, enough: n >= PERF_CFG.minSample }], p0: 0.15 }; };
  it('[PM-07] the shrunk rate is (c + k p0) / (n + k): near the global rate for a small sample, near the rate of the rule for a large one; monotone; the history is 0 to 100', () => {
    const k = PERF_CFG.shrinkK; expect(perfShrink(0, 5, 0.2, k)).toBeCloseTo(2 / 15, 10); expect(perfShrink(0, 100, 0.2, k)).toBeCloseTo(2 / 110, 10); expect(perfShrink(50, 100, 0.2, k)).toBeCloseTo(52 / 110, 10);
    for (let n = 5; n <= 60; n += 5) for (let c = 0; c < n; c++) { expect(perfShrink(c + 1, n, 0.15, k)).toBeGreaterThan(perfShrink(c, n, 0.15, k)); }              // monotone in c
    expect(perfShrink(2, 10, 0.4, k)).toBeGreaterThan(perfShrink(2, 10, 0.1, k));                                                                                       // monotone in p0
    expect(Math.abs(perfShrink(10, 100, 0.5, k) - 0.1)).toBeLessThan(Math.abs(perfShrink(1, 10, 0.5, k) - 0.1));                                                       // the larger sample trusts the rule more
    for (const [c, n] of [[0, 5], [5, 5], [50, 50], [0, 1000]]) { const h = perfHistory(src(['SRL-001', 2]), table(c, n).metrics, 0.15)!; expect(h.hist).toBeGreaterThanOrEqual(0); expect(h.hist).toBeLessThanOrEqual(100); expect(h.p).toBeGreaterThanOrEqual(0); expect(h.p).toBeLessThanOrEqual(1); }
    expect(perfHistory(src(['SRL-001', 2]), table(0, 4).metrics, 0.15)).toBeNull(); expect(perfHistory(src(['SRL-009', 1]), table(2, 10).metrics, 0.15)).toBeNull();
    expect(perfGlobal([], TODAY)).toBe(PERF_CFG.prior);
  });
  it('[PM-07] only a run opportunity whose rule has an enough sample gets the history; the seed and every other case keep the old factor exactly', () => {
    const o = runOpp(), old = rxFor(o, env()), t = table(1, 10), withH = rxFor(o, env(t));
    withH.ranked.forEach((r, i) => {
      const was = (old.all.find((z) => z.key === r.key) as typeof r).F.outcome.v, h = perfHistory(o.src!, t.metrics, t.p0)!;
      expect(r.F.outcome.v, r.key).toBe(Math.max(0, Math.min(100, Math.round((was + h.hist) / 2)))); expect(r.F.outcome.hist).toEqual({ c: 1, n: 10 }); expect(i).toBeGreaterThanOrEqual(0);
    });
    expect(old.ranked.every((r) => r.F.outcome.hist === undefined)).toBe(true);
    for (const seed of D.OPPS) expect(JSON.stringify(rxFor(seed, env(t)))).toBe(JSON.stringify(rxFor(seed, env())));                                                       // seed opportunities: identical
    expect(JSON.stringify(rxFor(o, env(table(1, 4))))).toBe(JSON.stringify(old));                                                                                        // not enough sample: identical
    expect(JSON.stringify(rxFor(o, env({ metrics: [], p0: 0.15 })))).toBe(JSON.stringify(old)); expect(rxPerf(createHomeData())).toBeUndefined();
  });
  it('[PM-08] the reason of the factor says "Based on the history of the rule: X of Y converted" in English and Indonesian', () => {
    expect(dictionaries.en['rx.fr.oc.hist']).toMatch(/Based on the history of the rule: \{x\} of \{y\} converted/); expect(dictionaries.id['rx.fr.oc.hist']).toMatch(/Berdasar riwayat rule: \{x\} dari \{y\} converted/);
    expect(readFileSync('src/features/rx/RxPanel.tsx', 'utf8')).toContain("t('rx.fr.oc.hist')");
  });
});

describe('performance: the overlay, the demo outcomes and the store', () => {
  const D0 = () => createSeed(), rules = srSeed();
  const ctx = (D: ReturnType<typeof createSeed>, role: RunCtx['role'] = 'adm'): RunCtx => ({ rules, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, role, actor: 'Fikri Ramadhan', fx: () => false });
  /** a run made and confirmed, then n days later */
  function afterRun(days: number) {
    setToday(BASE_TODAY); const D = D0(); let r = runToday(emptyRunState(), ctx(D)); D.OPPS.push(...r.created);
    r = runConfirm(r.state, ctx(D), r.state.runs[0]!.held); D.OPPS.push(...r.created); let s = r.state;
    for (let i = 0; i < days; i++) s = runAdvance(s, ctx(D)).state;
    setToday(s.today); return { D, s };
  }
  it('[PM-10] the status, the owner and the activities and outcomes of a run opportunity are an overlay in the state: read from the records, written back to a fresh session, the seed untouched', () => {
    const { D, s } = afterRun(0), hd = createHomeData(); expect(runSync(D, s)).toBeNull();                                                                                       // nothing happened: no overlay
    const i = D.OPPS.findIndex((o) => o.src), o = D.OPPS[i]!; D.OPPS[i] = { ...o, status: 'in_progress', rm: 'Dewi Lestari' }; D.ACTS.push(mkAct(i)); D.OUTS.push(mkOut(i, 'interested'));
    const s2 = runSync(D, s)!; expect(s2).not.toBeNull(); expect(Object.keys(s2.ov)).toEqual([o.id]); expect(s2.ov[o.id]).toMatchObject({ status: 'in_progress', rm: 'Dewi Lestari' }); expect(s2.ov[o.id]!.acts).toHaveLength(1); expect(s2.ov[o.id]!.outs).toHaveLength(1);
    expect(runSync(D, s2)).toBeNull(); expect(JSON.stringify(runSync(D, s)!.ov)).toBe(JSON.stringify(s2.ov));                                                                // stable
    const fresh = createSeed(); runHydrate(fresh, JSON.parse(JSON.stringify(s2)) as RunState);
    const j = fresh.OPPS.findIndex((x) => x.id === o.id); expect(fresh.OPPS[j]).toMatchObject({ status: 'in_progress', rm: 'Dewi Lestari' }); expect(fresh.ACTS.filter((a) => a.oi === j)).toHaveLength(1); expect(fresh.OUTS.filter((x) => x.oi === j)).toHaveLength(1);
    expect(new Set(fresh.OUTS.map((x) => x.id)).size).toBe(fresh.OUTS.length); expect(new Set(fresh.ACTS.map((x) => x.id)).size).toBe(fresh.ACTS.length);
    expect(fresh.OPPS.slice(0, createSeed().OPPS.length).filter((x) => x.src)).toEqual([]); expect(hd.seed.OPPS.length).toBe(createSeed().OPPS.length);                                                                    // the seed opportunities carry nothing
    setToday(BASE_TODAY);
  });
  it('[PM-10] the state is schema 2: version 1 is upgraded, a damaged overlay is ignored and the rest kept, a newer or damaged value is ignored', () => {
    const v1 = { v: 1, today: '2026-10-05', runs: [], signals: [], opps: [], exp: [] }; expect(migrateRunState(v1).state).toMatchObject({ v: 3, ov: {}, flags: [], seen: {}, sim: [], th: null })   // P2b (2026-10-27): schema 3;
    const good = { status: 'in_progress', rm: 'A', acts: [], outs: [] }, mixed = migrateRunState({ ...v1, ov: { 'OPP-1': good, 'OPP-2': { status: 1 }, 'OPP-3': 'x' } });
    expect(mixed.recovered).toBe(true); expect(Object.keys(mixed.state.ov)).toEqual(['OPP-1']); expect(mixed.state.today).toBe('2026-10-05');
    expect(migrateRunState({ ...v1, ov: 'broken' })).toMatchObject({ recovered: true, state: { ov: {} } }); expect(migrateRunState({ ...v1, ov: [] }).recovered).toBe(true);
    expect(migrateRunState({ ...v1, flags: 'x' }).recovered).toBe(true); expect(migrateRunState({ ...v1, flags: [{ rule: 'SRL-A', ver: 1, note: 'n', crit: ['engaged'] }, { bad: 1 }] }).state.flags).toHaveLength(1);
    expect(migrateRunState({ v: 4, runs: [], signals: [], opps: [] }).recovered).toBe(true);   // P2b: 3 is the current schema, a newer one is ignored expect(migrateRunState('x')).toEqual({ state: emptyRunState(), recovered: true });
    window.localStorage.setItem('kora.react.rundaily', JSON.stringify({ ...v1, ov: 'broken' })); expect(loadRunState().recovered).toBe(true);
    const s = { ...emptyRunState(), sim: ['OPP-0020'], flags: [{ rule: 'SRL-A', ver: 1, by: 'A', at: TODAY, note: 'n', crit: ['engaged' as const] }] }; saveRunState(s); expect(loadRunState()).toEqual({ state: s, recovered: false });
  });
  it('[PM-11] Simulate outcomes: Administrator only, deterministic, only run opportunities that are 14 days old, idempotent, marked as a demo; the poor profile of SRL-002 gets flagged', () => {
    const young = afterRun(13); expect(runSimulate(young.s, ctx(young.D)).kind).toBe('nothing'); expect(runSimPlan(young.D.OPPS, [], young.s.today)).toEqual([]);
    const { D, s } = afterRun(14), plan = runSimPlan(D.OPPS, s.sim, s.today); expect(plan.length).toBeGreaterThan(0);
    expect(JSON.stringify(runSimPlan(D.OPPS, s.sim, s.today))).toBe(JSON.stringify(plan));                                                                                       // deterministic
    for (const role of ['rm', 'sup', 'mkt'] as const) expect(runSimulate(s, ctx(D, role)).kind, role).toBe('denied');
    const r = runSimulate(s, ctx(D))!; expect(r.kind).toBe('simulated'); expect(r.state.sim.length).toBe(plan.length); runApplySim(D, r.sim ?? []);
    expect(D.ACTS.filter((a) => a.notes === SIM_NOTE).length).toBeGreaterThan(0); expect(D.OUTS.every((o) => o.remarks === SIM_NOTE || o.id.length > 0)).toBe(true);
    D.OUTS.filter((o) => o.remarks === SIM_NOTE).forEach((o) => expect(D.ACTS.find((a) => a.id === o.aid)!.notes).toBe(SIM_NOTE));
    expect(runSimulate(r.state, ctx(D)).kind).toBe('nothing');                                                                                                                   // a second press changes nothing
    expect(runSimProfile('SRL-002')).toBe(0);
    const P = runPerf(D, r.state), v = P.views.find((x) => x.rule === 'SRL-002')!; expect(v.enough).toBe(true); expect(v.state).toBe('review'); expect(v.failing).toEqual(['engaged', 'converted']);
    expect(runSync(D, r.state)).not.toBeNull();                                                                                                                                   // the outcomes reach the overlay
  });
  it('[PM-12] nothing changes before a run opportunity has an outcome: no run, or runs without outcome, change no record and no score', () => {
    const hd = createHomeData(), seed = createSeed(); expect(hd.seed.OPPS).toEqual(seed.OPPS); expect(hd.seed.ACTS.map((a) => [a.id, a.oi, a.state])).toEqual(seed.ACTS.map((a) => [a.id, a.oi, a.state])); expect(hd.seed.OUTS.map((o) => o.id)).toEqual(seed.OUTS.map((o) => o.id)); expect(rxPerf(hd)).toBeUndefined();
    const { D, s } = afterRun(0), p = runPerf(D, s); expect(p.views.every((v) => v.state === 'insufficient')).toBe(true); expect(runPerfStep(s, p.metrics)).toEqual({ state: s, flagged: [] });
    expect(runSync(D, s)).toBeNull(); expect(s.ov).toEqual({}); expect(s.flags).toEqual([]);
  });
});

describe('performance: the scenarios', () => {
  it('[PM-13] five scenarios belong to the Monitoring screen with their effects', () => {
    expect(scenariosOf('rules-monitoring').map((s) => s[2]).filter((e) => e.startsWith('perf')).sort()).toEqual(['perfconflict', 'perfcorrupt', 'perfnoperm', 'perfnodata', 'perfsample'].sort());
    const a: PerfRow[] = []; expect(a).toEqual([]);
  });
});
