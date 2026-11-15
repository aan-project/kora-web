// Rule guards: the daily run that connects Rules to Opportunity (RN-01 to RN-13; owner decision 2026-10-27). Browser checks: tests/e2e/rules/dailyrun.spec.ts. A failing test is a broken rule: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data';
import { diff } from '../../../src/domain/data/dates.ts';
import type { Opportunity } from '../../../src/domain/data/types.ts';
import { createHomeData, loadHomeData } from '../../../src/domain/home/data.ts';
import { RUN_CFG, clearRunState, emptyRunState, loadRunState, migrateRunState, runAdvance, runCan, runConfirm, runDaily, runHydrate, runReset, runToday, saveRunState, srSeed, srWhy, type RunCtx, type RunInput, type RunState, type SrRule } from '../../../src/domain/rules';
import { BASE_TODAY, TODAY, setToday } from '../../../src/domain/time.ts';
import { readFileSync } from 'node:fs';
import { dictionaries } from '../../../src/i18n';
import { scenariosOf } from '../../../src/scenarios/model';

afterEach(() => { setToday(BASE_TODAY); clearRunState(); });
const data = () => { const D = createSeed(); return { D, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN } }; };
const none = () => false;
const ctx = (D: ReturnType<typeof createSeed>, rules: readonly SrRule[], role: RunCtx['role'] = 'adm', fx: (k: string) => boolean = none, extra: Partial<RunCtx> = {}): RunCtx => ({ rules, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, role, actor: 'Fikri Ramadhan', fx, ...extra });
const input = (over: Partial<RunInput> = {}): RunInput => ({ rules: srSeed(), d: data().d, date: BASE_TODAY, signals: [], ...over });
/** every rule live, so the matrix covers all ten */
const allLive = (): SrRule[] => srSeed().map((r) => ({ ...r, status: 'active', from: '', to: '' }));
const ids = (a: readonly { id: string }[]) => a.map((x) => x.id);
/** the demo run in two steps: the first run holds the flooded rule, the confirmation lets it through */
function fullRun(D: ReturnType<typeof createSeed>, rules: readonly SrRule[], s: RunState = emptyRunState()): RunState {
  let r = runToday(s, ctx(D, rules)); D.OPPS.push(...r.created);
  if (r.state.runs.at(-1)?.held.length) { r = runConfirm(r.state, ctx(D, rules), r.state.runs.at(-1)!.held); D.OPPS.push(...r.created); }
  return r.state;
}

describe('the daily run: what it evaluates and what it makes', () => {
  it('[RN-01] only live rules run, at their published version; a working copy, a draft, a paused rule and a rule outside its dates never run', () => {
    const rules = srSeed(), out = runDaily(input({ rules }));
    expect(out.runSummary.rules.map((r) => r.rule)).toEqual(['SRL-001', 'SRL-002', 'SRL-003', 'SRL-004']);
    out.runSummary.rules.forEach((r) => expect(r.ver, r.rule).toBe(rules.find((x) => x.id === r.rule)!.ver));
    const w = srSeed(); w.find((r) => r.id === 'SRL-002')!.rev = { ...(w.find((r) => r.id === 'SRL-002') as SrRule), tree: { t: 'g', id: 'gx', op: 'and', kids: [] }, name: 'copy' } as never;
    expect(JSON.stringify(runDaily(input({ rules: w })))).toBe(JSON.stringify(runDaily(input({ rules: srSeed() }))));
    const lim = srSeed(); lim.find((r) => r.id === 'SRL-001')!.to = '2026-10-02'; lim.find((r) => r.id === 'SRL-003')!.from = '2026-10-04';
    expect(runDaily(input({ rules: lim })).runSummary.rules.map((r) => r.rule)).toEqual(['SRL-002', 'SRL-004']);
    const { D } = data(), s = fullRun(D, srSeed());
    s.signals.forEach((g) => { expect(g.ver).toBe(srSeed().find((r) => r.id === g.rule)!.ver); expect(g.rule).toMatch(/^SRL-/); });
  });

  it('[RN-02] one matching rule is one signal; one opportunity per customer and type merges the signals, takes the highest severity, lists them as evidence and fills "Why?" with real values', () => {
    const { D } = data(), rules = srSeed(), two = { ...(rules.find((r) => r.id === 'SRL-002') as SrRule), id: 'SRL-902', name: 'Second inactivity rule', sev: 'high' } as SrRule;
    const all = [...rules, two], r = runToday(emptyRunState(), ctx(D, all));
    const rc = runConfirm(r.state, ctx(D, all), ['SRL-002', 'SRL-902']);
    const opps = rc.created, byKey = new Set(opps.map((o) => o.cid + '|' + o.type));
    expect(opps.length).toBeGreaterThan(0); expect(byKey.size).toBe(opps.length);                       // one opportunity per (customer, type)
    expect(rc.state.signals.length).toBe(opps.length * 2);                                              // both rules matched the same customers: two signals each
    opps.forEach((o) => {
      expect(o.pri).toBe('high'); expect(o.src!.signals.map((s) => s.rule).sort()).toEqual(['SRL-002', 'SRL-902']);
      const sig = rc.state.signals.filter((s) => s.opp === o.id); expect(sig.length).toBe(2); sig.forEach((s) => expect(s.sev).toBeDefined());
      const why = srWhy({ why: o.src!.signals[0]!.why }, o.src!.F, false, 'en'); expect(why).not.toMatch(/[{}]/); expect(why).toMatch(/\d/);
    });
    expect(emptyRunState().signals.length).toBe(0);
  });

  it('[RN-03] the owner is the RM of the customer; an active opportunity of the same type is skipped; the cooldown is per customer and rule (30 days, the rule value wins)', () => {
    const { D } = data(), rules = srSeed(), s = fullRun(D, rules), rm = new Map(D.CUS.map((c) => [c.id, c.rm]));
    D.OPPS.filter((o) => o.src).forEach((o) => expect(o.rm).toBe(rm.get(o.cid)));
    const seed = createSeed(), activeOf = (c: string, t: string) => seed.OPPS.some((o) => o.cid === c && o.type === t && ['new', 'assigned', 'in_progress'].includes(o.status));
    s.signals.forEach((g) => expect(activeOf(g.cid, g.type), g.id).toBe(false));
    const one = srSeed().filter((r) => r.id === 'SRL-001'), base = runDaily(input({ rules: one, d: { ...data().d, OPPS: data().d.OPPS.filter((o) => o.type !== 'investment') } }));
    expect(base.signals.length).toBeGreaterThan(0);
    const hist = (days: number) => base.signals.map((g) => ({ ...g, id: g.id + days, date: new Date(Date.parse(BASE_TODAY) - days * 864e5).toISOString().slice(0, 10) }));
    const same = (extra: Partial<RunInput>) => runDaily(input({ rules: one, d: { ...data().d, OPPS: data().d.OPPS.filter((o) => o.type !== 'investment') }, ...extra }));
    expect(same({ signals: hist(10) }).signals.length).toBe(0); expect(same({ signals: hist(10) }).skippedCooldown.length).toBe(base.signals.length);
    expect(same({ signals: hist(30) }).signals.length).toBe(base.signals.length);                         // 30 days ago: the cooldown is over
    const short = srSeed().filter((r) => r.id === 'SRL-001'); short[0]!.g = { ...short[0]!.g, cool: 5 };
    expect(same({ rules: short, signals: hist(10) }).signals.length).toBe(base.signals.length);           // the rule says 5 days
    expect(RUN_CFG.cool).toBe(30);
  });

  it('[RN-04] at most the cap of new opportunities per RM per day, best score first; the rest are deferred with their rules and picked up by the next run', () => {
    const { D } = data(), rules = srSeed(), s0 = runToday(emptyRunState(), ctx(D, rules)), cfg = { cap: 2 };
    const r = runConfirm(s0.state, ctx(D, rules, 'adm', none, { config: cfg }), ['SRL-002']);
    const per = new Map<string, number>(); r.created.forEach((o) => per.set(o.rm, (per.get(o.rm) ?? 0) + 1));
    [...per.values()].forEach((n) => expect(n).toBeLessThanOrEqual(2));
    const def = r.out!.deferred; expect(def.length).toBeGreaterThan(0);
    def.forEach((x) => { expect(x.rules).toContain('SRL-002'); const kept = r.created.filter((o) => o.rm === x.rm).map((o) => o.score); kept.forEach((k) => expect(k).toBeGreaterThanOrEqual(x.score)); });
    expect(r.state.runs[0]!.deferred.length).toBe(def.length); expect(r.state.runs[0]!.totals.deferred).toBe(def.length);
    // the deferred customers are neither signalled nor lost: a run of the next day makes them, up to the cap
    D.OPPS.push(...r.created);
    const adv = runAdvance(r.state, ctx(D, rules)), t2 = runToday(adv.state, ctx(D, rules, 'adm', none, { config: { cap: 2 } })), c2 = runConfirm(t2.state, ctx(D, rules, 'adm', none, { config: { cap: 2 } }), ['SRL-002']);
    const got = new Set(c2.created.map((o) => o.cid)); expect(def.some((x) => got.has(x.cid))).toBe(true);
    const first = new Set(r.created.map((o) => o.cid)); c2.created.forEach((o) => expect(first.has(o.cid)).toBe(false));
  });

  it('[RN-05] a customer a rule cannot evaluate makes no signal; the run log counts them per rule with the cause', () => {
    const stale = (k: string) => k === 'srstale', out = runDaily(input({ rules: allLive(), fx: stale, confirm: srSeed().map((r) => r.id) }));
    const { D } = data(), staleIds = new Set(D.CUS.filter((_, i) => i % 2 === 0).map((c) => c.id));
    expect(out.notEvaluable.length).toBeGreaterThan(0);
    out.notEvaluable.forEach((n) => { expect(n.stale).toBeGreaterThan(0); expect(n.missing).toBe(0); });
    out.signals.forEach((g) => expect(staleIds.has(g.cid), g.id).toBe(false));
    const miss = runDaily(input({ rules: allLive(), preset: 'missing', confirm: srSeed().map((r) => r.id) }));
    expect(miss.notEvaluable.every((n) => n.missing > 0 && n.stale === 0)).toBe(true);
    const tot = out.runSummary.totals.notEvaluable; expect(tot).toBe(out.notEvaluable.reduce((n, x) => n + x.stale + x.missing, 0));
  });

  it('[RN-06] a rule that matches more than 10% of the customers evaluated (and at least 5) is held until an administrator confirms; the others are not', () => {
    const { D } = data(), rules = srSeed(), r = runToday(emptyRunState(), ctx(D, rules));
    expect(r.kind).toBe('held'); expect(r.out!.held.map((h) => h.rule)).toEqual(['SRL-002']);
    expect(r.out!.held[0]!.pct).toBeGreaterThan(10); expect(r.out!.held[0]!.hits).toBeGreaterThanOrEqual(5);
    expect(r.state.signals.some((g) => g.rule === 'SRL-002')).toBe(false); expect(r.created.length).toBe(0);
    const c = runConfirm(r.state, ctx(D, rules), ['SRL-002']); expect(c.state.signals.some((g) => g.rule === 'SRL-002')).toBe(true); expect(c.state.runs[0]!.held).toEqual([]);
    const flood = runToday(emptyRunState(), ctx(createSeed(), rules, 'adm', (k) => k === 'runflood'));
    expect(flood.out!.held.length).toBeGreaterThan(0);
  });

  it('[RN-07] the same date runs once: a second run creates nothing and changes nothing; a confirmation completes only the held rule', () => {
    const { D } = data(), rules = srSeed(), a = runToday(emptyRunState(), ctx(D, rules)), before = JSON.stringify(a.state);
    const b = runToday(a.state, ctx(D, rules)); expect(b.kind).toBe('duplicate'); expect(b.ok).toBe(false); expect(JSON.stringify(b.state)).toBe(before); expect(b.created).toEqual([]);
    const before2 = a.state.runs[0]!.rules.filter((r) => r.rule !== 'SRL-002');
    const c = runConfirm(a.state, ctx(D, rules), ['SRL-002']);
    expect(c.state.runs).toHaveLength(1); expect(c.state.runs[0]!.rules.filter((r) => r.rule !== 'SRL-002')).toEqual(before2);
    D.OPPS.push(...c.created); const again = runConfirm(c.state, ctx(D, rules), ['SRL-002']); expect(again.kind).toBe('nothing'); expect(JSON.stringify(again.state)).toBe(JSON.stringify(c.state));
    expect(new Set(ids(c.state.opps)).size).toBe(c.state.opps.length); expect(new Set(c.state.signals.map((g) => g.id)).size).toBe(c.state.signals.length);
  });

  it('[RN-08] a run that fails midway stores nothing, and the demo clock is back where it was even when the run throws', () => {
    const { D } = data(), rules = srSeed(), s = emptyRunState(), r = runToday(s, ctx(D, rules, 'adm', (k) => k === 'runfail'));
    expect(r.kind).toBe('failed'); expect(r.ok).toBe(false); expect(r.state).toBe(s); expect(r.created).toEqual([]); expect(s.runs).toEqual([]);
    expect(() => runDaily(input({ date: '2026-12-01', score: () => { throw new Error('boom'); }, confirm: ['SRL-002'] }))).toThrow('boom');
    expect(TODAY).toBe(BASE_TODAY);
    saveRunState(s); expect(loadRunState().state).toEqual(s);
  });

  it('[RN-09] the seed stays the baseline: the first state is identical, run opportunities carry their source, and Reset puts the seed, the expired and the date back', () => {
    const seed = createSeed(), hd = createHomeData(); expect(hd.seed.OPPS).toEqual(seed.OPPS); expect(hd.run).toEqual(emptyRunState());
    expect(loadHomeData().seed.OPPS.map((o) => o.id)).toEqual(seed.OPPS.map((o) => o.id)); expect(TODAY).toBe(BASE_TODAY);
    const { D } = data(), rules = srSeed(), s = fullRun(D, rules);
    expect(s.opps.length).toBeGreaterThan(0);
    s.opps.forEach((o) => { expect(o.src!.run).toBe('RUN-' + BASE_TODAY); expect(o.src!.signals.length).toBeGreaterThan(0); o.src!.signals.forEach((g) => { expect(g.rule).toMatch(/^SRL-/); expect(g.ver).toBeGreaterThan(0); }); });
    D.OPPS.slice(0, createSeed().OPPS.length).forEach((o, i) => expect(o).toEqual(createSeed().OPPS[i]));   // the seed records are untouched
    let a: ReturnType<typeof runAdvance> = { ...runAdvance(s, ctx(D, rules)) }; for (let i = 0; i < 5; i++) { a = runAdvance(a.state, ctx(D, rules)); }
    expect(a.state.exp.length).toBeGreaterThan(0); const was = new Map(a.state.exp.map((e) => [e.id, e.was]));
    const fresh = createSeed(); runHydrate(fresh, a.state); fresh.OPPS.filter((o) => was.has(o.id) && !o.src).forEach((o) => expect(o.status).toBe('expired'));
    expect(fresh.OPPS.length).toBe(createSeed().OPPS.length + s.opps.length);
    const back = runReset(); expect(back.kind).toBe('reset'); expect(back.state).toEqual(emptyRunState()); expect(back.state.today).toBe(BASE_TODAY);
    expect([...was.values()].every((w) => ['new', 'assigned', 'in_progress'].includes(w))).toBe(true);        // what Reset restores was active
  });

  it('[RN-10] the state is one json with a schema version: version 1 is read, an older shape is upgraded, a newer or damaged value is ignored', () => {
    expect(migrateRunState(null)).toEqual({ state: emptyRunState(), recovered: false });
    const ok = { v: 1, today: '2026-10-05', runs: [], signals: [], opps: [], exp: [] }; expect(migrateRunState(ok)).toEqual({ state: { ...ok, v: 3, ov: {}, flags: [], seen: {}, sim: [], th: null }, recovered: false });   // P2 and P2b (2026-10-27): schema 3; version 1 is read and upgraded
    const old = migrateRunState({ runs: [], signals: [], opps: [] }); expect(old.recovered).toBe(false); expect(old.state.v).toBe(3); expect(old.state.exp).toEqual([]); expect(old.state.today).toBe(BASE_TODAY);
    for (const bad of [{ v: 99, runs: [], signals: [], opps: [] }, 'x', 7, { runs: 1 }, { v: 1, runs: [], signals: [], opps: [], today: 'yesterday' }]) expect(migrateRunState(bad), JSON.stringify(bad)).toEqual({ state: emptyRunState(), recovered: true });
    window.localStorage.setItem('kora.react.rundaily', '{not json'); expect(loadRunState()).toEqual({ state: emptyRunState(), recovered: true });
    const s = { ...emptyRunState(), today: '2026-10-09' }; expect(saveRunState(s)).toBe(true); expect(window.localStorage.getItem('kora.react.rundaily')).toBe(JSON.stringify(s)); expect(loadRunState().state).toEqual(s);
    expect(Object.keys(window.localStorage).filter((k) => k.includes('rundaily'))).toEqual(['kora.react.rundaily']);
  });

  it('[RN-11] only the Administrator (sig.publish) can run, advance, confirm or reset; every other role is refused and nothing changes; a scenario can revoke the permission', () => {
    const { D } = data(), rules = srSeed(), s = emptyRunState();
    expect((['rm', 'sup', 'mkt', 'adm'] as const).filter((r) => runCan(r))).toEqual(['adm']);
    for (const role of ['rm', 'sup', 'mkt'] as const) {
      for (const r of [runToday(s, ctx(D, rules, role)), runAdvance(s, ctx(D, rules, role)), runConfirm(s, ctx(D, rules, role), ['SRL-002'])]) { expect(r.kind, role).toBe('denied'); expect(r.denied).toBe('sig.publish'); expect(r.state).toBe(s); expect(r.created).toEqual([]); }
    }
    expect(runToday(s, ctx(D, rules, 'adm', (k) => k === 'runnoperm')).kind).toBe('denied');
    expect(runToday(s, ctx(D, rules, 'adm')).kind).not.toBe('denied');
  });

  it('[RN-12] the demo date is 2026-10-03 until Advance moves it; the clock is live for the whole app, expiry follows it, and the cooldown counts days across runs', () => {
    expect(BASE_TODAY).toBe('2026-10-03'); expect(emptyRunState().today).toBe('2026-10-03'); expect(diff('2026-10-03')).toBe(0);
    setToday('2026-10-07'); expect(diff('2026-10-03')).toBe(-4); setToday(BASE_TODAY);
    const { D } = data(), rules = srSeed(); let s = fullRun(D, rules);
    const a1 = runAdvance(s, ctx(D, rules)); expect(a1.state.today).toBe('2026-10-04'); expect(a1.kind).toBe('advanced'); s = a1.state;
    for (let i = 0; i < 3; i++) s = runAdvance(s, ctx(D, rules)).state;
    expect(s.today).toBe('2026-10-07'); expect(s.exp.length).toBeGreaterThan(0);                                // an opportunity with expiry 2026-10-06 or earlier expired
    s.exp.forEach((e) => { expect(D.OPPS.find((o) => o.id === e.id)!.expiry < s.today).toBe(true); });
    // the cooldown: the signals of day 0 still block day 29, and are over on day 30 (the opportunities they made have been dealt with)
    const first = s.signals.length; expect(first).toBeGreaterThan(0);
    const dealt = D.OPPS.map((o) => (o.src ? { ...o, status: 'completed' as Opportunity['status'] } : o));
    const at = (d: string) => runDaily({ rules, d: { CUS: D.CUS, OPPS: dealt, TXN: D.TXN }, date: d, signals: s.signals, confirm: ['SRL-002'] });
    const again = (o: ReturnType<typeof at>) => o.signals.filter((g) => s.signals.some((x) => x.rule === g.rule && x.cid === g.cid));
    expect(at('2026-11-01').skippedCooldown.length).toBeGreaterThan(0); expect(again(at('2026-11-01'))).toEqual([]);   // day 29: the same customer and rule are still in cooldown
    expect(again(at('2026-11-02')).length).toBeGreaterThan(0);                                                           // day 30: the cooldown is over
    expect(TODAY).toBe(BASE_TODAY);
  });

  it('[RN-13] the run is pure and deterministic: the same input twice gives the same output, the input is never changed, and the clock is not read', () => {
    const { D } = data(), rules = srSeed(), sig: never[] = [], inp = (): RunInput => ({ rules, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, date: BASE_TODAY, signals: sig, confirm: ['SRL-002'] });
    const before = JSON.stringify([rules, D.CUS, D.OPPS, D.TXN, sig]), a = JSON.stringify(runDaily(inp())), b = JSON.stringify(runDaily(inp()));
    expect(a).toBe(b); expect(JSON.stringify([rules, D.CUS, D.OPPS, D.TXN, sig])).toBe(before);
    const later = JSON.stringify(runDaily({ ...inp(), date: '2026-10-10' })); expect(later).not.toBe(a); expect(JSON.stringify(runDaily({ ...inp(), date: '2026-10-10' }))).toBe(later);
    expect(TODAY).toBe(BASE_TODAY);
  });

  it('[RN-13] every rule on every preset: signals only for matches, one opportunity per (customer, type), the owner is the RM, and nothing is made for a customer that cannot be evaluated', () => {
    for (const preset of ['live', 'stale', 'missing'] as const) {
      const { D } = data(), rules = allLive(), out = runDaily({ rules, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, date: BASE_TODAY, signals: [], preset, confirm: rules.map((r) => r.id) });
      expect(out.runSummary.rules).toHaveLength(10);
      const cus = new Map(D.CUS.map((c) => [c.id, c])), keys = out.opportunities.map((o) => o.cid + '|' + o.type); expect(new Set(keys).size).toBe(keys.length);
      out.opportunities.forEach((o) => { expect(o.rm).toBe(cus.get(o.cid)!.rm); expect(o.status).toBe('new'); expect(o.created).toBe(BASE_TODAY); expect(o.id).toMatch(/^OPP-\d{4}$/); expect(o.score).toBeGreaterThanOrEqual(1); expect(o.score).toBeLessThanOrEqual(99); });
      expect(new Set(ids(out.opportunities)).size).toBe(out.opportunities.length);
      out.signals.forEach((g) => { expect(out.opportunities.some((o) => o.id === g.opp && o.cid === g.cid)).toBe(true); });
      out.runSummary.rules.forEach((r) => { expect(r.hits).toBeGreaterThanOrEqual(r.created); expect(r.hits + 0).toBe(r.hits); expect(r.evaluated + r.stale + r.missing).toBe(createSeed().CUS.length); });
    }
  });
});

describe('the daily run: the negative scenarios', () => {
  it('[RN-14] five scenarios belong to the Monitoring screen, with their effects', () => {
    // P2 and P2b (2026-10-27): the five performance scenarios (PM-13) and the three threshold scenarios (PM-22) share the screen, so the exact list is the thirteen effects, and the five of the daily run are all in it
    expect(scenariosOf('rules-monitoring').map((s) => s[2]).sort()).toEqual(['perfconflict', 'perfcorrupt', 'perfnoperm', 'perfnodata', 'perfsample', 'rundup', 'runfail', 'runflood', 'runnoperm', 'runstale', 'thconflict', 'thinvalid', 'thsavefail'].sort());   // P2b (2026-10-27): the three threshold scenarios (PM-22) share the screen too
    expect(scenariosOf('rules').some((s) => s[2].startsWith('run'))).toBe(false);
  });
});

describe('the daily run: the note of the Signal rules page', () => {
  it('[RN-15] the page note says Run today makes real Signals and Opportunities and View result only previews; the old sentence is kept in the dictionaries but not shown', () => {
    for (const lang of ['en', 'id'] as const) {
      const d = dictionaries[lang] as Record<string, string>, t = d['sr.protoT2']!;
      expect(t, lang).toMatch(/Run today/); expect(t, lang).toMatch(/View result/); expect(t, lang).not.toMatch(/do not create opportunities|tidak membuat peluang/);
      expect(d['sr.protoT'], lang + ' old key kept').toBeTruthy();
    }
    expect(dictionaries.en['sr.protoT2' as keyof typeof dictionaries.en]).toMatch(/creates real Signals and Opportunities in this app/); expect(dictionaries.en['sr.protoT2' as keyof typeof dictionaries.en]).toMatch(/only a simulated preview and creates nothing/);
    expect(dictionaries.id['sr.protoT2' as keyof typeof dictionaries.id]).toMatch(/sungguhan di aplikasi ini/); expect(dictionaries.id['sr.protoT2' as keyof typeof dictionaries.id]).toMatch(/hanya pratinjau simulasi dan tidak membuat apa pun/);
    const view = readFileSync('src/features/rules/RulesListView.tsx', 'utf8'); expect(view).toContain("t('sr.protoT2')"); expect(view).not.toContain("t('sr.protoT')");
  });
});
