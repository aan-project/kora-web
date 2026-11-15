// Rule guards: external signals, events from the systems the client already runs, merged with the Kora rules (XS-01 to XS-15; owner decision 2026-10-28, P5). Browser checks: tests/e2e/rules/external.spec.ts.
// A failing test is a broken rule: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data';
import type { Activity, Opportunity, Outcome } from '../../../src/domain/data/types.ts';
import {
  XS_DEFAULT_MAPS, XS_PERM, isXsKey, xsAge, xsDefault, xsDemoEvents, xsEvKey, xsMap, xsMapErr, xsMigrate, xsNormalize, xsOutbound, xsPast, xsPause, xsQueue, xsReceiveDemo, xsRetry, xsRunIn, xsScenarioEvent, xsSetPrio, xsSetStale,
  type ExtEvent, type ExtState, type XsRunIn,
} from '../../../src/domain/integration/external.ts';
import { getXs, resetXs, setXs, writeXsRaw, xsRecovered } from '../../../src/domain/integration/externalStore.ts';
import { intDefault, intFail, intRestore, type IntState } from '../../../src/domain/integration/status.ts';
import { roleHas } from '../../../src/domain/roles/access.ts';
import { PERF_CFG, clearRunState, emptyRunState, extImpact, perfMetrics, perfRows, rcFromSource, runConfirm, runDaily, runExternal, runPerf, runToday, srSeed, type RunCtx, type RunOut, type SrData } from '../../../src/domain/rules';
import { nk, noNum, oReason, oTitle } from '../../../src/domain/data/format.ts';
import { translate } from '../../../src/i18n';
import { fill } from '../../../src/i18n/fill.ts';
import { BASE_TODAY, setToday } from '../../../src/domain/time.ts';

afterEach(() => { setToday(BASE_TODAY); clearRunState(); resetXs(); });
const D = createSeed(), DATE = '2026-10-03', none = () => false;
const base = (INT?: IntState): SrData => ({ CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN, ...(INT ? { INT } : {}) });
const ev = (n: number, p: Partial<ExtEvent> = {}): ExtEvent => ({ id: 'XEV-' + n, source: 'CRM', ref: 'REF-' + n, cid: 'CUS-0005', code: 'CRM_CAMPAIGN_RESP', at: '2026-10-02', recv: DATE, summary: 'No reply to the offer', ...p });
const xin = (events: ExtEvent[], p: Partial<XsRunIn> = {}): XsRunIn => ({ events, maps: XS_DEFAULT_MAPS, prio: ['rule', 'external'], stale: 3, done: [], keys: [], ...p });
const run = (ext?: XsRunIn, p: Record<string, unknown> = {}, d: SrData = base()): RunOut => runDaily({ rules: srSeed(), d, date: DATE, signals: [], ...(ext ? { ext } : {}), ...p });
const SRL2 = { confirm: ['SRL-002'] };   // SRL-002 (inactivity) matches 12 of 19 customers: it is held until an Administrator confirms
const strip = (o: RunOut): string => JSON.stringify(o);
const deepFreeze = <T,>(x: T): T => { if (x && typeof x === 'object') { Object.values(x as object).forEach(deepFreeze); Object.freeze(x); } return x; };

describe('external signals: the event and the demo set', () => {
  it('[XS-01] the demo set is 12 events on three codes, from valid sources, with unique ids, that touch real demo customers (one customer is unknown on purpose)', () => {
    const E = xsDemoEvents(DATE), ids = new Set(D.CUS.map((c) => c.id));
    expect(E.length).toBe(12); expect(new Set(E.map((e) => e.id)).size).toBe(12);
    expect([...new Set(E.map((e) => e.code))].sort()).toEqual(['CRM_CAMPAIGN_RESP', 'WMS_AUM_DROP', 'WMS_MATURITY']);
    expect(E.every((e) => ['CRM', 'WMS'].includes(e.source) && e.recv === DATE && e.at <= e.recv)).toBe(true);
    expect(E.filter((e) => !ids.has(e.cid)).map((e) => e.cid)).toEqual(['CUS-0099']);
    expect(E.every((e) => xsNormalize(e).ok)).toBe(true);
    expect(JSON.stringify(xsDemoEvents(DATE))).toBe(JSON.stringify(E));   // deterministic
    expect(xsDemoEvents('2026-10-10')[0]!.at).toBe('2026-10-09');          // relative to the day it is received
  });
  it('[XS-01] Receive demo events: only with the permission, idempotent, and without it there is no external signal at all', () => {
    const st = xsDefault();
    expect(st.events).toEqual([]);
    const no = xsReceiveDemo(st, DATE, false); expect(no.kind).toBe('denied'); expect(no.state).toBe(st);
    const ok = xsReceiveDemo(st, DATE, true); expect(ok.ok).toBe(true); expect(ok.n).toBe(12); expect(ok.state.events.length).toBe(12); expect(st.events.length).toBe(0);
    const again = xsReceiveDemo(ok.state, DATE, true); expect(again.kind).toBe('nothing'); expect(again.state).toBe(ok.state);
    expect(roleHas('adm', XS_PERM)).toBe(true); expect(roleHas('rm', XS_PERM)).toBe(false);
  });
  it('[XS-01] a received event is validated and normalised: the code is read in capitals, text is trimmed, a bad field is named', () => {
    const good = { id: 'X1', source: 'WMS', ref: ' R-1 ', cid: 'CUS-0001', code: 'wms_maturity', at: '2026-10-01', recv: '2026-10-02', summary: ' ok ' };
    const r = xsNormalize(good); expect(r.ok && r.ev.code).toBe('WMS_MATURITY'); expect(r.ok && r.ev.ref).toBe('R-1'); expect(r.ok && r.ev.summary).toBe('ok');
    const bad = (p: object, err: string) => { const x = xsNormalize({ ...good, ...p }); expect(x.ok ? 'ok' : x.err, JSON.stringify(p)).toBe(err); };
    bad({ source: 'Oracle' }, 'source'); bad({ ref: '' }, 'ref'); bad({ cid: 'C-1' }, 'cid'); bad({ code: 'a b' }, 'code'); bad({ at: '2026-13-40' }, 'at'); bad({ recv: '2026-09-30' }, 'recv'); bad({ summary: '' }, 'summary'); bad({ id: '' }, 'id');
    expect(xsAge({ at: '2026-10-01' }, '2026-10-03')).toBe(2); expect(xsAge({ at: '2026-10-05' }, '2026-10-03')).toBe(0);
  });
});

describe('external signals: the mapping and the queue Unmapped', () => {
  it('[XS-02] a mapping is a code of a source -> a signal type, an opportunity type, a severity and active / inactive; anything outside the lists is refused', () => {
    const ok = { source: 'WMS', code: 'WMS_AUM_DROP', sigType: 'retention', oppType: 'retention', sev: 'high' };
    expect(xsMapErr(ok)).toBeNull();
    for (const [p, e] of [[{ source: 'X' }, 'source'], [{ code: 'low' }, 'code'], [{ code: 'A' }, 'code'], [{ sigType: 'zz' }, 'sigType'], [{ oppType: 'zz' }, 'oppType'], [{ sev: 'urgent' }, 'sev']] as const) expect(xsMapErr({ ...ok, ...p }), JSON.stringify(p)).toBe(e);
    const st = xsDefault(), save = (s: ExtState, p: object = {}, allowed = true) => xsMap(s, { ...ok, active: true, expect: 0, ...p }, allowed);
    expect(save(st, {}, false).kind).toBe('denied');
    const bad = save(st, { sigType: 'bogus' }); expect(bad.kind).toBe('invalid'); expect(bad.state).toBe(st);
    const a = save(st); expect(a.ok).toBe(true); expect(a.state.maps.find((m) => m.code === 'WMS_AUM_DROP')).toMatchObject({ key: 'EXT:WMS:WMS_AUM_DROP', ver: 1, active: true }); expect(st.maps.length).toBe(2);
    expect(save(a.state, { expect: 1 }).kind).toBe('nothing');                                    // the same values change nothing
    const b = save(a.state, { expect: 1, sev: 'low' }); expect(b.state.maps.find((m) => m.code === 'WMS_AUM_DROP')).toMatchObject({ sev: 'low', ver: 2 });
    expect(save(b.state, { expect: 1, sev: 'medium' }).kind).toBe('conflict');                     // the editor saw version 1, the mapping is at 2 now
    expect(save(a.state, { expect: 1, sev: 'low' }, true).kind).toBe('ok'); expect(xsMap(st, { ...ok, active: true, expect: 0 }, true, true).kind).toBe('conflict');   // a scenario forces it
  });
  it('[XS-02] an event with no active mapping is NOT processed: it waits in the queue with its reason, and the first run after the mapping takes it', () => {
    const e1 = ev(1, { source: 'WMS', code: 'WMS_AUM_DROP', cid: 'CUS-0004' }), e2 = ev(2), maps = [...XS_DEFAULT_MAPS];
    const q = xsQueue([e1, e2], maps, [], new Set()); expect(q.map((x) => [x.ev.id, x.why])).toEqual([['XEV-1', 'nomap']]);
    const r1 = run(xin([e1, e2], { maps }), SRL2); expect(r1.ext).toMatchObject({ unmapped: 1, processed: 1 }); expect(r1.signals.filter((s) => s.origin === 'external').map((s) => s.ref)).toEqual(['REF-2']);
    expect(r1.ext!.consumed.map((c) => c.id)).toEqual(['XEV-2']);   // the waiting event is not consumed
    const mapped = xsMap({ ...xsDefault(), events: [e1, e2] }, { source: 'WMS', code: 'WMS_AUM_DROP', sigType: 'retention', oppType: 'retention', sev: 'high', active: true, expect: 0 }, true).state;
    const done = xsPast(mapped.events, [{ ext: r1.ext }]);
    const r2 = run(xin(mapped.events, { maps: mapped.maps, ...done }), { confirm: [] });
    expect(r2.ext).toMatchObject({ unmapped: 0, processed: 1 });   // CUS-0004 has an active investment, not retention: the AUM drop creates its own opportunity
    expect(r2.opportunities.map((o) => [o.cid, o.type])).toEqual([['CUS-0004', 'retention']]);
  });
  it('[XS-02] a paused mapping (inactive) waits like no mapping, and says so; Pause only changes the mapping in Kora', () => {
    const st = xsDefault(), p = xsPause(st, 'EXT:CRM:CRM_CAMPAIGN_RESP', false, true);
    expect(p.ok).toBe(true); expect(p.state.maps.find((m) => m.code === 'CRM_CAMPAIGN_RESP')).toMatchObject({ active: false, ver: 2 });
    expect(xsPause(st, 'EXT:CRM:CRM_CAMPAIGN_RESP', true, true).kind).toBe('nothing'); expect(xsPause(st, 'EXT:CRM:CRM_CAMPAIGN_RESP', false, false).kind).toBe('denied'); expect(xsPause(st, 'EXT:X:Y', false, true).kind).toBe('invalid');
    const e = ev(1); expect(xsQueue([e], p.state.maps, [], new Set()).map((x) => x.why)).toEqual(['inactive']);
    const paused = run(xin([e], { maps: p.state.maps }), SRL2); expect(paused.ext).toMatchObject({ unmapped: 1, processed: 0 }); expect(paused.signals.some((s) => s.origin === 'external')).toBe(false);
  });
});

describe('external signals: merge, dedupe, cooldown, caps and the order of the evidence', () => {
  it('[XS-04] a rule signal and an external signal for the same customer and opportunity type are ONE opportunity whose evidence lists both', () => {
    const out = run(xin([ev(1)]), SRL2), o = out.opportunities.find((x) => x.cid === 'CUS-0005')!;   // SRL-002 (no transaction for 30 days) matches CUS-0005
    expect(out.opportunities.filter((x) => x.cid === 'CUS-0005').length).toBe(1);
    expect(o.src!.signals.map((g) => [g.origin ?? 'rule', g.rule])).toEqual([['rule', 'SRL-002'], ['external', 'EXT:CRM:CRM_CAMPAIGN_RESP']]);
    expect(out.ext).toMatchObject({ processed: 1, merged: 1 }); expect(out.runSummary.totals.opportunities).toBe(out.opportunities.length);
    const sig = out.signals.find((s) => s.origin === 'external')!; expect(sig).toMatchObject({ opp: o.id, source: 'CRM', ref: 'REF-1', rule: 'EXT:CRM:CRM_CAMPAIGN_RESP' });
    const ref = o.src!.signals[1]!; expect(ref).toMatchObject({ origin: 'external', source: 'CRM', ref: 'REF-1', code: 'CRM_CAMPAIGN_RESP', sigType: 'inactivity', why: 'No reply to the offer', sev: 'medium' }); expect(isXsKey(ref.rule)).toBe(true);
    expect(out.runSummary.rules.every((r) => !isXsKey(r.rule))).toBe(true);   // the table of the rules never lists a mapping
  });
  it('[XS-04] an opportunity made by an event alone shows the number its source reports (days, percent); when a rule also signals, the number of the rule wins', () => {
    const mat = ev(1, { source: 'WMS', code: 'WMS_MATURITY', cid: 'CUS-0010', ref: 'W-1', n: 9 }), drop = ev(2, { source: 'WMS', code: 'WMS_AUM_DROP', cid: 'CUS-0004', ref: 'W-2', n: 11 });
    const maps = [...XS_DEFAULT_MAPS, { ...XS_DEFAULT_MAPS[0]!, key: 'EXT:WMS:WMS_AUM_DROP', code: 'WMS_AUM_DROP', sigType: 'retention' as const, oppType: 'retention' as const, sev: 'high' as const }];
    const out = run(xin([mat, drop], { maps })), by = (cid: string) => out.opportunities.find((o) => o.cid === cid)!;
    expect([by('CUS-0010').type, by('CUS-0010').b, by('CUS-0010').src!.F]).toEqual(['maturity', 9, { maturity_days: 9 }]); expect([by('CUS-0004').type, by('CUS-0004').b, by('CUS-0004').src!.F]).toEqual(['retention', 11, { aum_drop_pct: 11 }]);
    const merged = run(xin([ev(3, { n: 5 })]), SRL2).opportunities.find((o) => o.cid === 'CUS-0005')!; expect(merged.b).toBe(63); expect(merged.src!.F.days_since_txn).toBe(63);   // SRL-002 says 63 days, the event says 5
    expect(xsNormalize({ id: 'X', source: 'WMS', ref: 'R', cid: 'CUS-0001', code: 'A_B', at: '2026-10-01', recv: '2026-10-01', summary: 's', n: -1 })).toEqual({ ok: false, err: 'n' }); expect(xsNormalize({ id: 'X', source: 'WMS', ref: 'R', cid: 'CUS-0001', code: 'A_B', at: '2026-10-01', recv: '2026-10-01', summary: 's', n: 1.5 }).ok).toBe(false);
  });
  it('[XS-04] an event with the same source and reference is processed once: in one run, and across runs; the repeat is counted', () => {
    const a = ev(1, { cid: 'CUS-0013' }), b = ev(2, { cid: 'CUS-0013', ref: a.ref });   // a repeated delivery of the same reference
    const r1 = run(xin([a, b])); expect(r1.ext).toMatchObject({ processed: 1, dedupe: 1 }); expect(r1.opportunities.length).toBe(1); expect(r1.signals.filter((s) => s.origin === 'external').length).toBe(1);
    expect(r1.ext!.consumed.map((c) => [c.id, c.why]).sort()).toEqual([['XEV-1', 'created'], ['XEV-2', 'dupe']]);
    const c = ev(3, { cid: 'CUS-0013', ref: a.ref }), ev2 = [a, b, c], past = xsPast(ev2, [{ ext: r1.ext }]);
    const r2 = run(xin(ev2, past)); expect(r2.ext).toMatchObject({ processed: 0, dedupe: 1 }); expect(r2.opportunities.length).toBe(0);   // the third delivery, in a later run
    const r3 = run(xin(ev2, xsPast(ev2, [{ ext: r1.ext }, { ext: r2.ext }]))); expect(r3.ext).toMatchObject({ processed: 0, dedupe: 0 });   // and nothing is counted twice
  });
  it('[XS-04] skip-if-active and the cooldown apply to an external signal like to a rule; at exactly the cooldown it is allowed again', () => {
    const active = run(xin([ev(1, { cid: 'CUS-0003' })]), SRL2);   // CUS-0003 already has an active inactivity opportunity
    expect(active.ext).toMatchObject({ skipped: 1, processed: 0 }); expect(active.ext!.consumed[0]!.why).toBe('active'); expect(active.opportunities.some((o) => o.cid === 'CUS-0003')).toBe(false);
    const old = (days: number) => [{ id: 'SIG-x', rule: 'EXT:CRM:CRM_CAMPAIGN_RESP', ver: 1, run: 'RUN-x', cid: 'CUS-0013', type: 'inactivity' as const, sev: 'medium' as const, date: new Date(Date.parse(DATE) - days * 864e5).toISOString().slice(0, 10), opp: 'OPP-9999' }];
    const cool = run(xin([ev(1, { cid: 'CUS-0013' })]), { signals: old(29) }); expect(cool.ext!.consumed[0]!.why).toBe('cooldown'); expect(cool.opportunities.length).toBe(0);
    const ok = run(xin([ev(1, { cid: 'CUS-0013' })]), { signals: old(30) }); expect(ok.opportunities.length).toBe(1);
    const other = run(xin([ev(1, { cid: 'CUS-0013' })]), { signals: [{ ...old(1)[0]!, rule: 'EXT:WMS:WMS_MATURITY' }] }); expect(other.opportunities.length).toBe(1);   // the cooldown is per mapping
  });
  it('[XS-04] the cap per RM per day applies; an event the cap defers is not consumed and comes again', () => {
    const E = [ev(1, { cid: 'CUS-0013' }), ev(2, { cid: 'CUS-0014' })];   // both customers of Dewi Lestari
    const out = run(xin(E), { config: { cap: 1 } }); expect(out.opportunities.length).toBe(1); expect(out.deferred.length).toBe(1); expect(out.ext).toMatchObject({ processed: 1, deferred: 1 });
    expect(out.ext!.consumed.map((c) => c.id)).toEqual([E.find((e) => e.cid === out.opportunities[0]!.cid)!.id]);
    const again = run(xin(E, xsPast(E, [{ ext: out.ext }])), { config: { cap: 1 } }); expect(again.opportunities.length).toBe(1);   // the next run takes the other one
  });
  it('[XS-05] the source priority orders the evidence and the main Why, the severity is the highest of all, and a list that is not both sources is refused', () => {
    const e = ev(1, { source: 'WMS', code: 'WMS_AUM_DROP', cid: 'CUS-0005' }), maps = [...XS_DEFAULT_MAPS, { ...XS_DEFAULT_MAPS[0]!, key: 'EXT:WMS:WMS_AUM_DROP', code: 'WMS_AUM_DROP', sigType: 'inactivity' as const, oppType: 'inactivity' as const, sev: 'high' as const }];
    const first = run(xin([e], { maps }), SRL2).opportunities.find((o) => o.cid === 'CUS-0005')!, ext1 = run(xin([e], { maps, prio: ['external', 'rule'] }), SRL2).opportunities.find((o) => o.cid === 'CUS-0005')!;
    expect(first.src!.signals.map((g) => g.origin ?? 'rule')).toEqual(['rule', 'external']); expect(ext1.src!.signals.map((g) => g.origin ?? 'rule')).toEqual(['external', 'rule']);
    expect(first.pri).toBe('high'); expect(ext1.pri).toBe('high');   // SRL-002 is medium, the mapping is high: the highest wins in both orders
    expect(ext1.src!.signals[0]!.why).toBe('No reply to the offer');   // the first item is the main Why
    const st = xsDefault(); expect(xsSetPrio(st, ['rule'], true).kind).toBe('invalid'); expect(xsSetPrio(st, ['rule', 'rule'], true).kind).toBe('invalid'); expect(xsSetPrio(st, ['x', 'y'], true).kind).toBe('invalid'); expect(xsSetPrio(st, ['external', 'rule'], false).kind).toBe('denied');
    expect(xsSetPrio(st, ['rule', 'external'], true).kind).toBe('nothing'); expect(xsSetPrio(st, ['external', 'rule'], true).state.prio).toEqual(['external', 'rule']); expect(st.prio).toEqual(['rule', 'external']);
  });
});

describe('external signals: freshness, unknown customers and the health of the source', () => {
  it('[XS-06] an event older than N days is ignored and counted as stale (exactly N days old is fresh); it is consumed and does not come back', () => {
    const fresh = ev(1, { at: '2026-09-30' }), stale = ev(2, { at: '2026-09-29', cid: 'CUS-0013', ref: 'R-2' });   // 3 days and 4 days old on 03 Oct, N = 3
    expect(xsAge(fresh, DATE)).toBe(3);
    const out = run(xin([fresh, stale])); expect(out.ext).toMatchObject({ processed: 1, stale: 1 }); expect(out.ext!.consumed.map((c) => [c.id, c.why]).sort()).toEqual([['XEV-1', 'created'], ['XEV-2', 'stale']]);
    const E = [fresh, stale]; expect(run(xin(E, xsPast(E, [{ ext: out.ext }]))).ext).toMatchObject({ processed: 0, stale: 0 });
    expect(run(xin([stale], { stale: 4 })).ext).toMatchObject({ processed: 1, stale: 0 });   // the limit is a setting
  });
  it('[XS-06] the freshness setting is a whole number 1 to 30, only an Administrator changes it, anything else is refused', () => {
    const st = xsDefault(); expect(st.stale).toBe(3);
    for (const v of [1, 30, '7', ' 12 ']) expect(xsSetStale(st, v, true).kind).toBe('ok');
    for (const v of [0, 31, -1, 2.5, 'abc', '', '1.5', null, undefined, NaN]) { const c = xsSetStale(st, v, true); expect(c.kind, String(v)).toBe('invalid'); expect(c.state).toBe(st); }
    expect(xsSetStale(st, 3, true).kind).toBe('nothing'); expect(xsSetStale(st, 5, false).kind).toBe('denied'); expect(xsSetStale(st, '9', true).state.stale).toBe(9);
  });
  it('[XS-06] an event of a customer Kora does not know is rejected, counted, consumed, and creates nothing', () => {
    const out = run(xin([ev(1, { cid: 'CUS-0099' })])); expect(out.ext).toMatchObject({ unknown: 1, processed: 0 }); expect(out.ext!.consumed[0]!.why).toBe('unknown'); expect(out.opportunities.length).toBe(0);
    expect(xsScenarioEvent('unknown', DATE).cid).toBe('CUS-0098'); expect(run(xin([xsScenarioEvent('unknown', DATE)])).ext!.unknown).toBe(1);
  });
  it('[XS-07] a source that is disconnected or in error is not processed: its events wait, the impact is listed, and the next run after it is connected takes them', () => {
    const E = [ev(1), ev(2, { source: 'WMS', code: 'WMS_MATURITY', cid: 'CUS-0010', ref: 'W-1' })], off = intFail(intDefault(), 'CRM', true).state;
    const out = run(xin(E), {}, base(off)); expect(out.ext).toMatchObject({ down: 1, processed: 1 }); expect(out.opportunities.map((o) => o.cid)).toEqual(['CUS-0010']);
    expect(out.int!.impact.filter((i) => i.ext)).toEqual([{ rule: 'EXT:CRM', ver: 0, name: 'CRM', source: 'CRM', cause: 'down', customers: 1, ext: true }]);
    expect(xsQueue(E, XS_DEFAULT_MAPS, [], new Set(['CRM'])).map((x) => [x.ev.id, x.why])).toEqual([['XEV-1', 'down']]);
    expect(extImpact(base(off), DATE, xin(E))).toEqual(out.int!.impact.filter((i) => i.ext));
    const err = { ...off, src: { ...off.src, CRM: { ...off.src.CRM!, conn: 'error' as const } } }; expect(run(xin(E), {}, base(err)).ext!.down).toBe(1);   // an error is not processed either
    const back = intRestore(off, 'CRM', true).state, r2 = run(xin(E, xsPast(E, [{ ext: out.ext }])), {}, base(back)); expect(r2.ext).toMatchObject({ down: 0, processed: 1 });
    expect(extImpact(base(), DATE, xin(E))).toEqual([]); expect(extImpact(base(off), DATE, undefined)).toEqual([]);
  });
});

describe('external signals: suitability, performance, outbound, the source system and the initial state', () => {
  it('[XS-08] an opportunity with an external signal still goes through the recommendation score, and carries no rule candidates (the old behaviour decides)', () => {
    const seen: string[] = [], out = run(xin([ev(1, { cid: 'CUS-0013' })]), { score: (o: Opportunity) => { seen.push(o.cid + ':' + o.type); return 55; } });
    expect(seen).toEqual(['CUS-0013:inactivity']); expect(out.opportunities[0]!.score).toBe(55);
    const g = out.opportunities[0]!.src!.signals[0]!; expect('rc' in g).toBe(false);
    expect(rcFromSource({ o: out.opportunities[0]!, amtBase: {} as never }, []))   // no signal carries a block: null = the old rxCands per opportunity type
      .toBeNull();
  });
  it('[XS-09] the performance is also computed per external mapping with the same funnel, minimum sample and flag, and the rule metrics never include it', () => {
    const src = (key: string) => ({ run: 'RUN-x', date: '2026-10-01', F: {}, signals: [{ id: 'S-' + key, rule: key, ver: 1, sev: 'medium' as const, name: key, why: '', origin: 'external' as const, source: 'CRM', ref: 'R' }] });
    const opps: Opportunity[] = Array.from({ length: 6 }, (_, i) => ({ id: 'OPP-' + (200 + i), cid: 'CUS-0001', type: 'inactivity', pri: 'medium', score: 50, status: 'new', created: '2026-10-10', expiry: '2026-12-01', due: '2026-10-10', product: 'p', a: 0, b: 0, ch: 'phone', rm: 'x', src: src('EXT:CRM:CRM_CAMPAIGN_RESP') }));
    const m = perfMetrics(perfRows(opps, [], []), '2026-10-30', PERF_CFG)[0]!;
    expect(m.rule).toBe('EXT:CRM:CRM_CAMPAIGN_RESP'); expect(m.sample.hit).toBe(6); expect(m.enough).toBe(true); expect(m.failing).toEqual(['engaged', 'converted']);   // the same flag as a rule that nobody answers
    const seed = { ...D, OPPS: [...D.OPPS, ...opps] }, p = runPerf(seed, { ...emptyRunState(), today: '2026-10-30' });
    expect(p.views.some((v) => isXsKey(v.rule))).toBe(false); expect(p.metrics.some((v) => isXsKey(v.rule))).toBe(false); expect(p.ext.map((v) => [v.rule, v.state])).toEqual([['EXT:CRM:CRM_CAMPAIGN_RESP', 'review']]);
    expect(runPerf(D, emptyRunState()).ext).toEqual([]);
  });
  it('[XS-10] every Action and Outcome of an opportunity with an external signal produces one message to its source; a repeat produces none; a failure never touches the Action or the Outcome', () => {
    const out = run(xin([ev(1, { cid: 'CUS-0013' })])), o = out.opportunities[0]!;
    const opps = [o], acts: Activity[] = [{ id: 'ACT-1', oi: 0 } as Activity], outs: Outcome[] = [{ id: 'OUT-1', oi: 0 } as Outcome];
    deepFreeze(acts); deepFreeze(outs);
    const st0 = xsDefault(), st1 = xsOutbound(st0, { opps, acts, outs }, DATE);
    expect(st1.out.map((m) => [m.kind, m.rec, m.source, m.ref, m.status, m.tries])).toEqual([['action', 'ACT-1', 'CRM', 'REF-1', 'sent', 1], ['outcome', 'OUT-1', 'CRM', 'REF-1', 'sent', 1]]);
    expect(xsOutbound(st1, { opps, acts, outs }, DATE)).toBe(st1);   // nothing new: the same state back
    expect(xsOutbound(st0, { opps: [{ ...o, src: { ...o.src!, signals: o.src!.signals.map((g) => ({ ...g, origin: undefined })) } }], acts, outs }, DATE)).toBe(st0);   // a rule-only opportunity sends nothing
    const failed = xsOutbound(st0, { opps, acts, outs }, DATE, true); expect(failed.out.map((m) => m.status)).toEqual(['failed', 'failed']);
    expect(acts[0]!.id).toBe('ACT-1'); expect(outs[0]!.id).toBe('OUT-1');   // the records are frozen: a write would have thrown
  });
  it('[XS-10] Retry: only a failed message, only an Administrator; it becomes retried, or fails again and counts the attempt', () => {
    const o = run(xin([ev(1, { cid: 'CUS-0013' })])).opportunities[0]!, f = xsOutbound(xsDefault(), { opps: [o], acts: [{ id: 'ACT-1', oi: 0 }], outs: [] }, DATE, true);
    const id = f.out[0]!.id;
    expect(xsRetry(f, id, false).kind).toBe('denied'); expect(xsRetry(f, 'MSG-999', true).kind).toBe('invalid');
    const again = xsRetry(f, id, true, true); expect(again.state.out[0]).toMatchObject({ status: 'failed', tries: 2 });
    const ok = xsRetry(again.state, id, true); expect(ok.ok).toBe(true); expect(ok.state.out[0]).toMatchObject({ status: 'retried', tries: 3 });
    expect(xsRetry(ok.state, id, true).kind).toBe('nothing'); expect(f.out[0]!.tries).toBe(1);
  });
  it('[XS-11] Kora never changes the events or the data of the source: a run and every command leave the received events as they were', () => {
    const E = deepFreeze(xsDemoEvents(DATE)), before = JSON.stringify(E), st = deepFreeze({ ...xsDefault(), events: E });
    const out = run(xin(E as ExtEvent[]), SRL2); expect(out.opportunities.length).toBeGreaterThan(0); expect(JSON.stringify(E)).toBe(before);
    xsMap(st, { source: 'WMS', code: 'WMS_AUM_DROP', sigType: 'retention', oppType: 'retention', sev: 'high', active: true, expect: 0 }, true); xsPause(st, 'EXT:WMS:WMS_MATURITY', false, true); xsSetPrio(st, ['external', 'rule'], true); xsSetStale(st, 9, true);
    expect(xsMap(st, { source: 'WMS', code: 'WMS_AUM_DROP', sigType: 'retention', oppType: 'retention', sev: 'high', active: true, expect: 0 }, true).state.events).toBe(st.events);
    expect(JSON.stringify(E)).toBe(before);
    expect(run(xin(E as ExtEvent[]), SRL2)).toEqual(out);   // deterministic
  });
  it('[XS-12] without received events the run is exactly as before: the same output, no new key, with or without the mappings and the state of the sources', () => {
    const plain = run(undefined, SRL2), empty = run(xin([]), SRL2), withInt = run(xin([]), SRL2, base(intDefault()));
    expect(strip(empty)).toBe(strip(plain)); expect('ext' in plain).toBe(false); expect('ext' in empty).toBe(false);
    expect(JSON.stringify({ ...withInt, int: undefined })).toBe(JSON.stringify({ ...run(undefined, SRL2, base(intDefault())), int: undefined })); expect('ext' in withInt).toBe(false);
    const first = run(undefined), held = first.held.map((h) => h.rule); expect(held).toEqual(['SRL-002']); expect(first.opportunities.length).toBe(0);
    for (const o of run(undefined, SRL2).opportunities) expect(o.src!.signals.every((g) => g.origin === undefined && g.source === undefined && g.ref === undefined)).toBe(true);
    expect(xsRunIn(xsDefault(), []).events).toEqual([]);
  });
  it('[XS-12] the run record keeps the external summary only when there were events; Confirm and Process now complete the run of the same date', () => {
    const c = (xs: ExtState): RunCtx => ({ rules: srSeed(), d: base(), role: 'adm', actor: 'T', fx: none, xs }), withEv = { ...xsDefault(), events: [ev(1)] };
    const r0 = runToday(emptyRunState(), c(xsDefault())); expect('ext' in r0.state.runs[0]!).toBe(false);
    const r1 = runToday(emptyRunState(), c(withEv)); expect(r1.state.runs[0]!.ext).toMatchObject({ processed: 1 }); expect(r1.created.length).toBe(1);   // CUS-0005: SRL-002 is held, so the event makes the opportunity alone
    const s2 = runToday(emptyRunState(), c(xsDefault())).state, late = { ...xsDefault(), events: [ev(1), ev(2, { cid: 'CUS-0010', ref: 'R2' })] };   // CUS-0005 is matched by SRL-002, CUS-0010 is not
    const proc = runExternal(s2, c(late)); expect(proc.ok).toBe(true); expect(proc.created.length).toBe(2); expect(proc.state.runs[0]!.ext).toMatchObject({ processed: 2 }); expect(proc.state.runs[0]!.totals.opportunities).toBe(2);
    expect(runExternal(proc.state, c(late)).kind).toBe('nothing');   // nothing is left
    const sr = runToday(emptyRunState(), c(xsDefault())).state, conf = runConfirm(sr, c(late), ['SRL-002']);   // Confirm merges the waiting events into the opportunities of the rule
    const merged = conf.created.find((o) => o.cid === 'CUS-0005')!; expect(merged.src!.signals.map((g) => g.origin ?? 'rule')).toEqual(['rule', 'external']); expect(conf.state.runs[0]!.ext).toMatchObject({ processed: 2, merged: 1 });
    expect(runExternal(emptyRunState(), c(late)).kind).toBe('nothing');   // no run on this date yet
    expect(runExternal(s2, { ...c(late), role: 'rm' }).kind).toBe('denied');
  });
});

describe('external signals: the store', () => {
  it('[XS-13] the state has a schema version; a saved value is read back identically; Reset demo data clears it', () => {
    expect(getXs()).toEqual(xsDefault());
    const st: ExtState = { ...xsReceiveDemo(xsDefault(), DATE, true).state, stale: 7, prio: ['external', 'rule'] };
    expect(setXs(st)).toBe(true); expect(getXs()).toEqual(st); expect(getXs().v).toBe(1); expect(xsRecovered()).toBe(false);
    resetXs(); expect(getXs()).toEqual(xsDefault()); expect(localStorage.getItem('kora.react.external')).toBeNull();
  });
  it('[XS-13] a value that is not valid is thrown away as a whole, the defaults apply and a message is due (recovered)', () => {
    const good = xsReceiveDemo(xsDefault(), DATE, true).state;
    expect(xsMigrate(null)).toEqual({ state: xsDefault(), recovered: false }); expect(xsMigrate(JSON.parse(JSON.stringify(good)))).toEqual({ state: good, recovered: false });
    const bad: unknown[] = ['text', 7, [], { v: 2 }, { ...good, v: 99 }, { ...good, events: 'x' }, { ...good, stale: 99 }, { ...good, prio: ['rule'] }, { ...good, prio: ['rule', 'rule'] },
      { ...good, events: [...good.events, good.events[0]] }, { ...good, events: [{ ...good.events[0], source: 'Oracle' }] }, { ...good, maps: [{ ...good.maps[0], sev: 'urgent' }] }, { ...good, maps: [{ ...good.maps[0], key: 'wrong' }] },
      { ...good, out: [{ id: 'M' }] }, { ...good, out: [{ id: 'M', source: 'CRM', ref: 'R', opp: 'OPP-1', kind: 'action', rec: 'A', at: '2026-10-03', status: 'lost', tries: 1 }] }];
    for (const b of bad) { const m = xsMigrate(b); expect(m.recovered, JSON.stringify(b)).toBe(true); expect(m.state).toEqual(xsDefault()); }
    writeXsRaw({ v: 99, events: 'broken' }); expect(xsRecovered()).toBe(true); expect(getXs()).toEqual(xsDefault());
    localStorage.setItem('kora.react.external', '{not json'); expect(xsRecovered()).toBe(true); expect(getXs()).toEqual(xsDefault());
  });
  it('[XS-13] the waiting list and the scenario events follow the model: the four scenario events are valid and their kinds behave', () => {
    for (const k of ['nomap', 'dup', 'stale', 'unknown'] as const) expect(xsNormalize(xsScenarioEvent(k, DATE)).ok, k).toBe(true);
    const demo = xsDemoEvents(DATE); expect(xsEvKey(xsScenarioEvent('dup', DATE))).toBe(xsEvKey(demo[0]!));
    expect(xsQueue([xsScenarioEvent('nomap', DATE)], XS_DEFAULT_MAPS, [], new Set())[0]!.why).toBe('nomap');
    expect(run(xin([xsScenarioEvent('stale', DATE)])).ext!.stale).toBe(1);
    const pair = [demo[0]!, xsScenarioEvent('dup', DATE)]; expect(run(xin(pair)).ext).toMatchObject({ processed: 1, dedupe: 1 });
  });
});

describe('external signals: no number, no invented number', () => {
  const mapsAll = [...XS_DEFAULT_MAPS, { ...XS_DEFAULT_MAPS[0]!, key: 'EXT:WMS:WMS_AUM_DROP', code: 'WMS_AUM_DROP', sigType: 'retention' as const, oppType: 'retention' as const, sev: 'high' as const }];
  const made = (p: Partial<ExtEvent>) => run(xin([ev(1, { source: 'WMS', code: 'WMS_MATURITY', cid: 'CUS-0010', ref: 'W-1', ...p })], { maps: mapsAll })).opportunities[0]!;
  it('[XS-16] an opportunity from an event without `n` uses neutral texts in English and Indonesian: no "0 days", no "0%", no date; with `n` the number shows', () => {
    const o = made({}), o9 = made({ n: 9 }); expect(o.b).toBe(0); expect(noNum(o)).toBe(true); expect(noNum(o9)).toBe(false);
    for (const lang of ['en', 'id'] as const) {
      const txt = [oTitle(o, lang), oReason(o, lang), fill(translate(lang, nk(o, 'ev.maturity.1')), { p: 'x', a: 'y', b: 0 }), fill(translate(lang, nk(o, 'rx.x.maturity')), { n: 'N', p: 'x', a: 'y', b: 0, d: 'D' })].join(' | ');
      expect(txt, lang).not.toMatch(/\{[a-z]\}|\b0 (days|hari)\b|\b0%/); expect(txt, lang).not.toMatch(/ (days|hari)\b/);   // the amount (Rp 0,1 M) is real; a number of days or a percent is not
    }
    expect(oTitle(o, 'en')).toContain('approaching maturity'); expect(oTitle(o9, 'en')).toContain('matures in 9 days'); expect(oTitle(o9, 'id')).toContain('9 hari');
    const drop = run(xin([ev(2, { source: 'WMS', code: 'WMS_AUM_DROP', cid: 'CUS-0004', ref: 'W-2' })], { maps: mapsAll })).opportunities[0]!;
    expect(oTitle(drop, 'en')).toBe('Portfolio is down'); expect(oReason(drop, 'id')).not.toMatch(/\d/);
  });
  it('[XS-16] every neutral text exists in both languages with the same placeholders; a seed opportunity, a rule opportunity and a merge with a rule are never switched', () => {
    const base = ['ttl.inactivity', 'ttl.maturity', 'ttl.retention', 'rsn.inactivity', 'rsn.investment', 'rsn.maturity', 'rsn.retention', 'ev.inactivity.1', 'ev.investment.2', 'ev.maturity.1', 'ev.retention.1', 'rx.x.inactivity', 'rx.x.investment', 'rx.x.maturity', 'rx.x.retention', 'rx.d.inactivity', 'rx.d.investment', 'rx.d.maturity', 'rx.d.retention', 'rx.w.inactivity', 'rx.w.investment', 'rx.w.maturity'];
    for (const k of base) { const en = translate('en', k + '.nn'), id = translate('id', k + '.nn'); expect(en, k).not.toBe(k + '.nn'); expect(id, k).not.toBe(k + '.nn'); expect(en, k).not.toMatch(/\{[bd]\}/); expect(id, k).not.toMatch(/\{[bd]\}/); expect([...en.matchAll(/\{(\w)\}/g)].map((m) => m[1]).sort(), k).toEqual([...id.matchAll(/\{(\w)\}/g)].map((m) => m[1]).sort()); expect(translate('en', k)).toBeTruthy(); }
    for (const o of D.OPPS) { expect(noNum(o), o.id).toBe(false); expect(nk(o, 'ttl.' + o.type)).toBe('ttl.' + o.type); }
    const rule = run(undefined, SRL2).opportunities; expect(rule.some(noNum)).toBe(false);
    const merged = run(xin([ev(1, { n: undefined })]), SRL2).opportunities.find((o) => o.cid === 'CUS-0005')!; expect(noNum(merged)).toBe(false); expect(oTitle(merged, 'en')).toContain('63 days');
  });
  it('[XS-16] the demo events of WMS maturity, WMS AUM drop and the CRM campaign carry a sensible `n`, and an event with a number that is not valid is refused', () => {
    const E = xsDemoEvents(DATE); expect(E.every((e) => Number.isInteger(e.n) && e.n! > 0)).toBe(true);
    expect(E.filter((e) => e.code === 'WMS_MATURITY').every((e) => e.n! <= 30 && new RegExp('in ' + e.n + ' days').test(e.summary))).toBe(true);
    expect(E.filter((e) => e.code === 'WMS_AUM_DROP').every((e) => new RegExp(e.n + '%').test(e.summary))).toBe(true);
    const out = run(xin(E.filter((e) => ['XEV-007', 'XEV-010'].includes(e.id)), { maps: mapsAll })); expect(out.opportunities.every((o) => !noNum(o) && o.b > 0)).toBe(true);
    expect(xsNormalize({ ...E[0]!, n: -1 }).ok).toBe(false);
  });
});
