// Rule guards: the thresholds of the performance of the rules (PM-15, PM-17, PM-18, PM-19, PM-21; owner decision 2026-10-27, P2b). Browser checks: tests/e2e/rules/performance.thresholds.spec.ts.
// A failing test is a broken rule: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data';
import type { Opportunity, Outcome, Activity } from '../../../src/domain/data/types.ts';
import { createHomeData, rxPerf } from '../../../src/domain/home/data.ts';
import { dictionaries } from '../../../src/i18n';
import {
  PERF_CFG, PERF_DEFAULTS, PERF_ERR_INT, PERF_ERR_ORDER, PERF_TH_ERR, PERF_TH_KEYS, PERF_TH_RANGE, clearRunState, emptyRunState, loadRunState, migrateRunState, perfCfgOf, perfIgnore, perfImpact, perfMetrics, perfRows, perfThEqual, perfThErrors, perfThParse,
  perfThValid, perfView, runIgnore, runPerf, runPerfStep, runReset, runThSig, runThresholdsApply, saveRunState, srSeed, type PerfDismissal, type PerfThKey, type PerfThresholds, type RunCtx, type RunState,
} from '../../../src/domain/rules';
import { BASE_TODAY, setToday } from '../../../src/domain/time.ts';

afterEach(() => { setToday(BASE_TODAY); clearRunState(); });
const TODAY = '2026-11-20';
const day = (n: number): string => new Date(Date.parse(TODAY + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const src = (rule = 'SRL-A', ver = 1) => ({ run: 'RUN-x', date: '2026-10-01', F: {}, signals: [{ id: 'SIG-' + rule, rule, ver, sev: 'medium' as const, name: rule, why: '' }] });
const opp = (id: string, age: number, status = 'new', s = src()): Opportunity => ({ id, cid: 'CUS-0001', type: 'inactivity', pri: 'medium', score: 50, status, created: day(-age), expiry: day(30), due: day(-age), product: 'Mutual Fund', a: 0, b: 40, ch: 'phone', rm: 'Andi Wijaya', src: s } as Opportunity);
type Spec = { age?: number; status?: string; act?: boolean; out?: string };
const rep = (n: number, x: Spec): Spec[] => Array.from({ length: n }, () => x);
function rows(specs: Spec[], rule = 'SRL-A') {
  const opps = specs.map((x, i) => opp('OPP-' + rule + i, x.age ?? 20, x.status ?? 'new', src(rule))), acts: Activity[] = [], outs: Outcome[] = [];
  specs.forEach((x, i) => { if (x.act) acts.push({ id: 'ACT-' + rule + i, oi: i, ch: 'phone', due: day(0), at: '10:00', state: 'done', rm: 'x', created: day(0), outcome: '', title: '', notes: '' }); if (x.out) outs.push({ id: 'OUT-' + rule + i, aid: 'ACT-' + rule + i, oi: i, key: x.out, remarks: '', nextFu: '', cs: 'pending', product: '', amt: 0, date: day(0) }); });
  return perfRows(opps, acts, outs);
}
const th = (over: Partial<PerfThresholds> = {}): PerfThresholds => ({ ...PERF_DEFAULTS, ...over });
const strs = (t: PerfThresholds): Record<PerfThKey, string> => Object.fromEntries(PERF_TH_KEYS.map((k) => [k, String(t[k])])) as Record<PerfThKey, string>;
const D = () => createSeed(), rules = srSeed();
const ctx = (role: RunCtx['role'] = 'adm', fx: (k: string) => boolean = () => false): RunCtx => { const d = D(); return { rules, d: { CUS: d.CUS, OPPS: d.OPPS, TXN: d.TXN }, role, actor: 'Fikri Ramadhan', fx }; };

describe('thresholds: the defaults and what they change', () => {
  it('[PM-15] the defaults are PERF_CFG exactly, so nothing changes while no value was changed; only the six values are settable', () => {
    expect(PERF_DEFAULTS).toEqual({ minSample: 5, matureDays: 14, windowDays: 30, engagedPct: 20, convertedPct: 5, dismissedPct: 50 });
    expect(perfCfgOf(null)).toBe(PERF_CFG); expect(perfCfgOf(PERF_DEFAULTS)).toEqual(PERF_CFG); expect(perfCfgOf(undefined)).toBe(PERF_CFG);
    const r = rows([...rep(5, { out: 'interested' }), ...rep(3, {})]);
    expect(JSON.stringify(perfMetrics(r, TODAY, perfCfgOf(null)))).toBe(JSON.stringify(perfMetrics(r, TODAY))); expect(JSON.stringify(perfMetrics(r, TODAY, perfCfgOf(PERF_DEFAULTS)))).toBe(JSON.stringify(perfMetrics(r, TODAY)));
    const c = perfCfgOf(th({ minSample: 8, matureDays: 7, windowDays: 60, engagedPct: 30, convertedPct: 10, dismissedPct: 40 }));
    expect([c.minSample, c.matureDays, c.windowDays, c.engagedMin, c.convertedMin, c.dismissedMax]).toEqual([8, 7, 60, 0.3, 0.1, 0.4]);
    expect([c.shrinkK, c.fullRate, c.prior]).toEqual([PERF_CFG.shrinkK, PERF_CFG.fullRate, PERF_CFG.prior]);   // the score formula is not settable
    expect(PERF_CFG).toEqual({ windowDays: 30, matureDays: 14, minSample: 5, engagedMin: 0.2, convertedMin: 0.05, dismissedMax: 0.5, shrinkK: 10, fullRate: 0.3, prior: 0.15 });
    expect(rxPerf(createHomeData())).toBeUndefined();
  });
  it('[PM-15] each value does what its name says on the metrics', () => {
    const base = rows([...rep(4, { out: 'interested' })]);                                                                  // 4 in the sample
    expect(perfMetrics(base, TODAY)[0]!.enough).toBe(false); expect(perfMetrics(base, TODAY, perfCfgOf(th({ minSample: 4 })))[0]!.enough).toBe(true);
    const young = rows(rep(5, { age: 10, out: 'interested' }));
    expect(perfMetrics(young, TODAY)[0]!.sample.hit).toBe(0); expect(perfMetrics(young, TODAY, perfCfgOf(th({ matureDays: 10 })))[0]!.sample.hit).toBe(5);
    const old = rows(rep(5, { age: 40, out: 'interested' }));
    expect(perfMetrics(old, TODAY)).toEqual([]); expect(perfMetrics(old, TODAY, perfCfgOf(th({ windowDays: 60 })))[0]!.sample.hit).toBe(5);
    const half = rows([...rep(5, { out: 'interested' }), ...rep(5, {})]);                                                   // engaged 50%, converted 0%
    expect(perfMetrics(half, TODAY)[0]!.failing).toEqual(['converted']); expect(perfMetrics(half, TODAY, perfCfgOf(th({ convertedPct: 0, engagedPct: 60 })))[0]!.failing).toEqual(['engaged']);
    expect(perfMetrics(rows([...rep(6, { status: 'dismissed' }), ...rep(2, { out: 'interested' }), { out: 'converted' }, {}]), TODAY, perfCfgOf(th({ dismissedPct: 70 })))[0]!.failing).toEqual([]);
  });
  it('[PM-15] only an Administrator (sig.publish) applies; a value equal to the defaults is stored as "no change"', () => {
    const s = emptyRunState(), c = ctx();
    for (const role of ['rm', 'sup', 'mkt'] as const) { const r = runThresholdsApply(s, ctx(role), th({ minSample: 8 }), runThSig(s), []); expect(r.kind, role).toBe('denied'); expect(r.state).toBe(s); }
    expect(runThresholdsApply(s, c, PERF_DEFAULTS, runThSig(s), []).kind).toBe('nothing');                                    // the same as now
    const a = runThresholdsApply(s, c, th({ minSample: 8 }), runThSig(s), []); expect(a.kind).toBe('thapplied'); expect(a.state.th).toEqual(th({ minSample: 8 }));
    const back = runThresholdsApply(a.state, c, null, runThSig(a.state), []); expect(back.kind).toBe('thapplied'); expect(back.state.th).toBeNull();
    const same = runThresholdsApply(a.state, c, th({ minSample: 8 }), runThSig(a.state), []); expect(same.kind).toBe('nothing');
    expect(runThresholdsApply(a.state, c, PERF_DEFAULTS, runThSig(a.state), []).state.th).toBeNull();                          // back to the defaults leaves nothing stored
  });
});

describe('thresholds: validation', () => {
  it('[PM-17] every value is checked at both ends of its range and in between; the message is per field', () => {
    for (const k of PERF_TH_KEYS) {
      const [lo, hi] = PERF_TH_RANGE[k], ok = (v: number) => perfThErrors({ ...strs(th()), [k]: String(v), ...(k === 'windowDays' ? {} : {}) }) as Record<string, string>;
      const base = (v: number) => perfThErrors({ ...strs(th({ matureDays: k === 'windowDays' ? 0 : 14 })), [k]: String(v) });
      expect(base(lo)[k], k + ' lo').toBeUndefined(); expect(base(hi)[k], k + ' hi').toBeUndefined(); expect(base(Math.round((lo + hi) / 2))[k], k + ' mid').toBeUndefined();
      expect(base(lo - 1)[k], k + ' below').toBe(PERF_TH_ERR[k]); expect(base(hi + 1)[k], k + ' above').toBe(PERF_TH_ERR[k]); expect(Object.keys(base(lo - 1))).toEqual([k]); void ok;
    }
    expect(PERF_TH_RANGE).toEqual({ minSample: [1, 100], matureDays: [0, 90], windowDays: [7, 180], engagedPct: [0, 100], convertedPct: [0, 100], dismissedPct: [0, 100] });
  });
  it('[PM-17] whole numbers only; the window is at least the minimum age; an error cannot be applied or stored', () => {
    for (const bad of ['5.5', 'abc', '', ' ', '1e2', '0x10', '5,0', '--1', '+']) expect(perfThErrors({ ...strs(th()), minSample: bad }).minSample, JSON.stringify(bad)).toBe(PERF_ERR_INT);
    expect(perfThErrors({ ...strs(th()), engagedPct: ' 25 ' })).toEqual({}); expect(perfThErrors({ ...strs(th()), engagedPct: '-1' }).engagedPct).toBe('pt.err.pct');
    expect(perfThErrors(strs(th({ matureDays: 20, windowDays: 10 })))).toEqual({ windowDays: PERF_ERR_ORDER }); expect(perfThErrors(strs(th({ matureDays: 20, windowDays: 20 })))).toEqual({});
    expect(perfThErrors(strs(th({ matureDays: 0, windowDays: 7 })))).toEqual({});
    const raw = strs(th({ minSample: 8 })); expect(perfThParse(raw)).toEqual(th({ minSample: 8 })); expect(perfThParse({ ...raw, minSample: '0' })).toBeNull(); expect(perfThParse({ ...raw, windowDays: '2' })).toBeNull();
    const s = emptyRunState(); expect(runThresholdsApply(s, ctx(), th({ minSample: 0 }), runThSig(s), []).kind).toBe('invalid'); expect(runThresholdsApply(s, ctx(), { ...th(), engagedPct: 5.5 }, runThSig(s), []).kind).toBe('invalid');
    expect(runThresholdsApply(s, ctx(), th({ matureDays: 30, windowDays: 10 }), runThSig(s), []).kind).toBe('invalid');
    for (const k of [...PERF_TH_KEYS.map((x) => PERF_TH_ERR[x]), PERF_ERR_INT, PERF_ERR_ORDER]) { expect(dictionaries.en[k], 'en ' + k).toBeTruthy(); expect(dictionaries.id[k], 'id ' + k).toBeTruthy(); }
  });
});

describe('thresholds: the effect on the flags', () => {
  it('[PM-18] the preview says which rule versions would be newly flagged and which flags would clear, and writes nothing', () => {
    const r = [...rows([...rep(5, { out: 'interested' }), ...rep(5, {})], 'SRL-A'), ...rows(rep(10, { status: 'dismissed' }), 'SRL-B')], from = perfCfgOf(null);
    const before = JSON.stringify([r, []]);
    expect(perfImpact(r, TODAY, [], from, from)).toEqual({ flagged: [], cleared: [] });                                           // nothing changes: nothing to say
    expect(perfImpact(r, TODAY, [], from, perfCfgOf(th({ convertedPct: 0 })))).toEqual({ flagged: [], cleared: ['SRL-A|1', 'SRL-B|1'].filter((k) => k !== 'SRL-B|1') });   // A: converted no longer fails; B still fails engaged and dismissed
    expect(perfImpact(r, TODAY, [], from, perfCfgOf(th({ engagedPct: 60 })))).toEqual({ flagged: [], cleared: [] });                // A was flagged already (converted)
    const lax = perfCfgOf(th({ engagedPct: 0, convertedPct: 0, dismissedPct: 100 }));
    expect(perfImpact(r, TODAY, [], from, lax)).toEqual({ flagged: [], cleared: ['SRL-A|1', 'SRL-B|1'] });
    const strict = perfCfgOf(th({ minSample: 1 })), healthy = rows([...rep(4, { out: 'interested' }), { out: 'converted' }], 'SRL-C'), h2 = [...healthy, ...rows(rep(4, { out: 'converted' }), 'SRL-D')];
    expect(perfImpact(h2, TODAY, [], from, perfCfgOf(th({ convertedPct: 100 })))).toEqual({ flagged: ['SRL-C|1', 'SRL-D|1'].filter((k) => k !== 'SRL-D|1'), cleared: [] });   // C: 1 of 5 converted is below 100%; D (4 of 4 is 100%, and its sample is 4: not judged)
    expect(perfImpact(h2, TODAY, [], from, strict).flagged).toEqual([]);                                                              // minSample 1 judges D too, and it is fine
    expect(JSON.stringify([r, []])).toBe(before);
  });
  it('[PM-18] an Ignore stays only while the failing criteria did not grow; a criterion that now passes leaves the decision; a version no longer judged is dropped', () => {
    const r = rows([...rep(2, { out: 'interested' }), ...rep(8, { status: 'dismissed' })]), from = perfCfgOf(null), m = perfMetrics(r, TODAY, from)[0]!;      // engaged 20% ok, converted 0 fails, dismissed 80% fails
    expect(m.failing).toEqual(['converted', 'dismissed']);
    const ig = perfIgnore([], m, m.sig, 'known', 'A', TODAY); expect(ig.ok).toBe(true); const d = (ig as { dismissals: PerfDismissal[] }).dismissals;
    expect(perfView(m, d).state).toBe('ignored');
    expect(perfImpact(r, TODAY, d, from, perfCfgOf(th({ engagedPct: 30 })))).toEqual({ flagged: ['SRL-A|1'], cleared: [] });          // engaged now fails too: the Ignore no longer covers it
    expect(perfImpact(r, TODAY, d, from, perfCfgOf(th({ dismissedPct: 90 })))).toEqual({ flagged: [], cleared: [] });                // dismissed passes, converted still fails and is covered: still ignored
    expect(perfImpact(r, TODAY, d, from, perfCfgOf(th({ convertedPct: 0, dismissedPct: 90 })))).toEqual({ flagged: [], cleared: [] });   // nothing fails any more: it was ignored, not flagged
    const s: RunState = { ...emptyRunState(), today: TODAY, flags: d, seen: { 'SRL-A|1': 'ignored' } }, cmd = runThresholdsApply(s, ctx(), th({ engagedPct: 30 }), runThSig(s), r);
    expect(cmd.kind).toBe('thapplied'); expect(cmd.impact).toEqual({ flagged: ['SRL-A|1'], cleared: [] }); expect(cmd.state.flags).toEqual(d); expect(cmd.state.seen['SRL-A|1']).toBe('review');   // the criterion stays in the decision; the state is review
    const cleared = runThresholdsApply(s, ctx(), th({ convertedPct: 0, dismissedPct: 90 }), runThSig(s), r); expect(cleared.state.flags).toEqual([]);                      // no criterion left: the decision is dropped
    expect(perfView(perfMetrics(r, TODAY, perfCfgOf(th({ minSample: 20 })))[0]!, d).state).toBe('insufficient');
  });
  it('[PM-18] Apply recomputes the flags: the rule versions that change state are in `impact` and in `seen`, so no second "flagged" is written', () => {
    const r = rows([...rep(5, { out: 'interested' }), ...rep(5, { out: 'converted' })]), s: RunState = { ...emptyRunState(), today: TODAY }, p0 = runPerfStep(s, perfMetrics(r, TODAY));
    expect(p0.flagged).toEqual([]);
    const cmd = runThresholdsApply(s, ctx(), th({ convertedPct: 60 }), runThSig(s), r);                                              // converted 50% is now below 60%
    expect(cmd.impact).toEqual({ flagged: ['SRL-A|1'], cleared: [] }); expect(cmd.state.seen['SRL-A|1']).toBe('review');
    expect(runPerfStep(cmd.state, perfMetrics(r, TODAY, perfCfgOf(cmd.state.th))).flagged).toEqual([]);                             // the step finds nothing new
    const back = runThresholdsApply(cmd.state, ctx(), null, runThSig(cmd.state), r); expect(back.impact).toEqual({ flagged: [], cleared: ['SRL-A|1'] }); expect(back.state.seen['SRL-A|1']).toBe('ok');
    const sd = D(), st = { ...emptyRunState(), th: th({ minSample: 3 }) }; expect(runPerf(sd, st).views.every((v) => v.state === 'insufficient')).toBe(true);
  });
});

describe('thresholds: the store', () => {
  it('[PM-19] schema 3: version 2 and older are read with no values (the defaults); valid values are kept; every kind of invalid value is ignored with `recovered`', () => {
    const v2 = { v: 2, today: '2026-10-05', runs: [], signals: [], opps: [], exp: [], ov: {}, flags: [], seen: {}, sim: [] };
    expect(migrateRunState(v2)).toEqual({ state: { ...v2, v: 3, th: null }, recovered: false });
    expect(migrateRunState({ ...v2, v: 1 }).state.v).toBe(3); expect(migrateRunState({ runs: [], signals: [], opps: [] }).state.th).toBeNull();
    expect(migrateRunState({ ...v2, v: 3, th: th({ minSample: 8 }) })).toEqual({ state: { ...v2, v: 3, th: th({ minSample: 8 }) }, recovered: false });
    for (const bad of [th({ minSample: 0 }), th({ matureDays: 91 }), th({ windowDays: 6 }), th({ engagedPct: 101 }), th({ convertedPct: -1 }), th({ dismissedPct: 50.5 }), th({ matureDays: 40, windowDays: 30 }), { minSample: 5 }, 'x', 7, [], { ...th(), minSample: '5' }]) {
      const m = migrateRunState({ ...v2, v: 3, th: bad }); expect(m.recovered, JSON.stringify(bad)).toBe(true); expect(m.state.th, JSON.stringify(bad)).toBeNull(); expect(m.state.today).toBe('2026-10-05');   // the rest is kept
    }
    expect(migrateRunState({ v: 4, runs: [], signals: [], opps: [] }).recovered).toBe(true); expect(perfThValid(th())).toBe(true); expect(perfThValid(null)).toBe(false);
  });
  it('[PM-19] the values are saved and read back, Reset demo data puts the defaults back, and PERF_CFG stays the source of the defaults', () => {
    const s: RunState = { ...emptyRunState(), th: th({ minSample: 7, windowDays: 90 }) }; expect(saveRunState(s)).toBe(true); expect(loadRunState()).toEqual({ state: s, recovered: false });
    window.localStorage.setItem('kora.react.rundaily', JSON.stringify({ ...s, th: { ...s.th, minSample: 0 } })); expect(loadRunState()).toMatchObject({ recovered: true, state: { th: null } });
    expect(runReset().state.th).toBeNull(); expect(emptyRunState().th).toBeNull();
    expect(PERF_DEFAULTS.minSample).toBe(PERF_CFG.minSample); expect(PERF_DEFAULTS.engagedPct / 100).toBe(PERF_CFG.engagedMin); expect(perfThEqual(null, PERF_DEFAULTS)).toBe(true);
    expect(rxPerf({ seed: D(), run: { ...emptyRunState(), opps: [opp('OPP-X', 20)] } })?.cfg).toBe(PERF_CFG);                          // the score reads the thresholds in force (here the defaults)
    expect(rxPerf({ seed: D(), run: { ...emptyRunState(), opps: [opp('OPP-X', 20)], th: th({ minSample: 3 }) } })?.cfg?.minSample).toBe(3);
  });
});

describe('thresholds: conflict and failure', () => {
  it('[PM-21] Apply is refused when the thresholds or the Ignore decisions changed since the drawer opened, and when a scenario forces it; a failed save changes nothing', () => {
    const s = emptyRunState(), sig = runThSig(s), c = ctx();
    expect(runThresholdsApply(s, c, th({ minSample: 8 }), sig, []).kind).toBe('thapplied');
    const moved = runThresholdsApply(s, c, th({ minSample: 8 }), sig, []).state; expect(runThSig(moved)).not.toBe(sig);
    const r2 = runThresholdsApply(moved, c, th({ minSample: 9 }), sig, []); expect(r2.kind).toBe('conflict'); expect(r2.state).toBe(moved);                      // someone else changed the values
    const ign: PerfDismissal = { rule: 'SRL-A', ver: 1, by: 'A', at: TODAY, note: 'n', crit: ['engaged'] }, flagged = { ...s, flags: [ign] };
    expect(runThSig(flagged)).not.toBe(sig); expect(runThresholdsApply(flagged, c, th({ minSample: 8 }), sig, []).kind).toBe('conflict');                       // an Ignore was made meanwhile
    expect(runThresholdsApply(s, ctx('adm', (k) => k === 'thconflict'), th({ minSample: 8 }), sig, []).kind).toBe('conflict');
    const f = runThresholdsApply(s, ctx('adm', (k) => k === 'thsavefail'), th({ minSample: 8 }), sig, []); expect(f.kind).toBe('failed'); expect(f.ok).toBe(false); expect(f.state).toBe(s); expect(f.state.th).toBeNull();
  });
  it('[PM-21] an Ignore is refused when the thresholds changed since its drawer opened: the signature of the metrics contains them', () => {
    const r = rows(rep(10, { status: 'dismissed' })), a = perfMetrics(r, TODAY)[0]!, b = perfMetrics(r, TODAY, perfCfgOf(th({ minSample: 6 })))[0]!, c = perfMetrics(r, TODAY, perfCfgOf(th({ minSample: 6 })))[0]!;
    expect(a.sig).not.toBe(b.sig); expect(b.sig).toBe(c.sig); expect(a.sig).toMatch(/\/5,14,30,20,5,50$/); expect(perfIgnore([], b, a.sig, 'n', 'A', TODAY)).toEqual({ ok: false, err: 'conflict' }); expect(perfIgnore([], b, b.sig, 'n', 'A', TODAY).ok).toBe(true);
    const s: RunState = { ...emptyRunState() }, run = runIgnore(s, ctx(), [b], 'SRL-A', 1, a.sig, 'n'); expect(run.kind).toBe('conflict');
  });
});
