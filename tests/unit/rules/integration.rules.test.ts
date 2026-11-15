// Rule guards: Data & Integration, the state of the source systems that decides what the Signal rules can evaluate (DI-01 to DI-09; owner decision 2026-10-27, P4). Browser checks: tests/e2e/rules/integration.spec.ts.
// A failing test is a broken rule: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data';
import { dAdd } from '../../../src/domain/data/dates.ts';
import { intMapping } from '../../../src/domain/integration/mapping.ts';
import { INT_PERM, INT_SOURCES, intAge, intData, intDefault, intFail, intHealthy, intLoad, intMigrate, intRestore, intRows, intSetThr, intView, type IntState } from '../../../src/domain/integration/status.ts';
import { getInt, intRecovered, resetInt, setInt, writeIntRaw } from '../../../src/domain/integration/store.ts';
import { roleHas } from '../../../src/domain/roles/access.ts';
import { SR_FIELDS, clearRunState, emptyRunState, impactOf, runDaily, runImpact, runToday, srCatalog, srEval, srReady, srSeed, type RunCtx, type SrData, type SrRule } from '../../../src/domain/rules';
import { translate } from '../../../src/i18n';
import { BASE_TODAY, setToday } from '../../../src/domain/time.ts';

afterEach(() => { setToday(BASE_TODAY); clearRunState(); resetInt(); });
const D = createSeed(), base = (): SrData => ({ CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }), withInt = (st: IntState = intDefault()): SrData => ({ ...base(), INT: st });
const off = (name: string, st: IntState = intDefault()): IntState => intFail(st, name, true).state;
const rule = (id: string): SrRule => srSeed().find((r) => r.id === id) as SrRule;
const strip = (e: object): string => JSON.stringify({ ...e, ms: 0 });
const none = () => false;
const ctx = (d: SrData, fx: (k: string) => boolean = none): RunCtx => ({ rules: srSeed(), d, role: 'adm', actor: 'Test', fx });

describe('Data & Integration: the model and the derived status', () => {
  it('[DI-01] the five sources are the ones the rules always had, in the same order', () => {
    expect([...INT_SOURCES]).toEqual(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master']);
    expect(Object.keys(intDefault().src)).toEqual([...INT_SOURCES]);
  });
  it('[DI-01] fresh / stale / missing: exactly at the threshold is still fresh, one day over is stale, disconnected or never loaded is missing', () => {
    const s = { conn: 'connected' as const, last: '2026-10-01', thr: 2 };
    expect(intData('CRM', s, '2026-10-03')).toBe('fresh');   // age 2 = threshold
    expect(intData('CRM', s, '2026-10-04')).toBe('stale');   // age 3
    expect(intData('CRM', { ...s, conn: 'disconnected' }, '2026-10-01')).toBe('missing');
    expect(intData('CRM', { ...s, last: null }, '2026-10-01')).toBe('missing');
    expect(intData('CRM', { ...s, conn: 'error' }, '2026-10-03')).toBe('fresh');   // an error keeps the old data and is judged by its age
    expect(intData('CRM', { ...s, conn: 'error' }, '2026-10-09')).toBe('stale');
    expect(intAge('CRM', '2026-10-05', '2026-10-01')).toBe(0);   // never negative
    expect(intData('CRM', { ...s, thr: 1 }, '2026-10-02')).toBe('fresh'); expect(intData('CRM', { ...s, thr: 1 }, '2026-10-03')).toBe('stale');
  });
  it('[DI-01] the freshness threshold is a whole number from 1 to 30, set per source', () => {
    const st = intDefault();
    for (const v of [1, 2, 30, '7', ' 12 ']) expect(intSetThr(st, 'CRM', v, true).kind === 'ok' || Number(v) === 2).toBe(true);
    for (const v of [0, 31, -1, 2.5, 'abc', '', '1.5', null, undefined, NaN]) { const c = intSetThr(st, 'CRM', v, true); expect(c.kind, String(v)).toBe('invalid'); expect(c.state).toBe(st); }
    const c = intSetThr(st, 'CRM', '9', true); expect(c.state.src.CRM!.thr).toBe(9); expect(c.state.src.WMS!.thr).toBe(2); expect(st.src.CRM!.thr).toBe(2);   // per source, the input is not touched
  });
});

describe('Data & Integration: the initial state changes nothing', () => {
  it('[DI-02] all five connected with the data age of the old constants (1, 1, 1, 2, 1) and the default threshold of 2', () => {
    const v = intView(intDefault(), BASE_TODAY);
    expect(INT_SOURCES.map((n) => v[n]!.age)).toEqual([1, 1, 1, 2, 1]);
    expect(INT_SOURCES.every((n) => v[n]!.conn === 'connected' && v[n]!.data === 'fresh' && v[n]!.thr === 2)).toBe(true);
    expect(intHealthy(intDefault(), BASE_TODAY)).toBe(true);
    expect(v['Core Banking']!.last).toBe(dAdd(-1));   // the "last sync" the readiness drawers always showed
  });
  it('[DI-02] srEval of the 10 seed rules x 3 previews is identical with and without the state of the sources, and no key is added', () => {
    for (const r of srSeed()) for (const preset of ['live', 'stale', 'missing'] as const) {
      const a = srEval(r, base(), { preset }), b = srEval(r, withInt(), { preset });
      expect(strip(b), r.id + preset).toBe(strip(a)); expect('srcs' in b, r.id + preset).toBe(false);
    }
  });
  it('[DI-02] the readiness of a rule (srReady) and the field catalogue are the same too', () => {
    for (const r of srSeed()) for (const lang of ['en', 'id'] as const) expect(JSON.stringify(srReady(r as never, withInt(), none, lang)), r.id + lang).toBe(JSON.stringify(srReady(r as never, base(), none, lang)));
    expect(srCatalog(intDefault())).toBe(SR_FIELDS); expect(srCatalog(undefined)).toBe(SR_FIELDS);
  });
  it('[DI-02] the daily run gives the same records with the state as without it, only the snapshot is added', () => {
    const mk = (d: SrData) => runDaily({ rules: srSeed(), d, date: BASE_TODAY, signals: [] });
    const a = mk(base()), b = mk(withInt()), { int, ...rest } = b;
    expect(JSON.stringify(rest)).toBe(JSON.stringify(a)); expect('int' in a).toBe(false);
    expect(int!.impact).toEqual([]); expect(int!.sources.map((x) => x.name)).toEqual([...INT_SOURCES]);
  });
});

describe('Data & Integration: what the rules can evaluate', () => {
  it('[DI-03] a disconnected source: its fields leave the catalogue, the rule that reads it cannot be evaluated (cause: source not available), the others are untouched', () => {
    const st = off('Core Banking'), cat = srCatalog(st).map((f) => f[0]);
    for (const f of ['cash_balance', 'idle_days', 'last_cashin']) expect(cat).not.toContain(f);
    expect(cat).toContain('aum'); expect(cat.length).toBe(SR_FIELDS.length - 3);
    const ev = srEval(rule('SRL-001'), withInt(st), {});
    expect(ev.srcs).toEqual({ down: ['Core Banking'], stale: [] }); expect(ev.ne).toBe(D.CUS.length); expect(ev.matched).toBe(0); expect(ev.neMiss).toBe(D.CUS.length);
    expect(ev.all.every((x) => x.st === 'ne' && x.why === 'missing')).toBe(true);
    expect(strip(srEval(rule('SRL-002'), withInt(st), {}))).toBe(strip(srEval(rule('SRL-002'), base(), {})));   // Transaction System is fine
  });
  it('[DI-03] the readiness of the rule says the source is down; Restore brings everything back', () => {
    const st = off('Core Banking'), rd = srReady(rule('SRL-001') as never, withInt(st), none, 'en');
    expect(rd.st).toBe('blocked'); expect(rd.msgs.some((m) => m.k === 'sr.rd.down' && m.v.s === 'Core Banking')).toBe(true); expect(rd.srcs[0]!.down).toBe(true);
    const back = intRestore(st, 'Core Banking', true).state;
    expect(strip(srEval(rule('SRL-001'), withInt(back), {}))).toBe(strip(srEval(rule('SRL-001'), base(), {})));
    expect(srCatalog(back)).toBe(SR_FIELDS);
  });
  it('[DI-03] the previews live / stale / missing stay overrides: they read the state and never write it', () => {
    setInt(off('WMS')); const before = localStorage.getItem('kora.react.integration');
    for (const preset of ['live', 'stale', 'missing'] as const) srEval(rule('SRL-003'), withInt(getInt()), { preset });
    expect(localStorage.getItem('kora.react.integration')).toBe(before);
  });
  it('[DI-04] data older than the limit of the rule: every customer is stale (cause: stale data); at the limit it is evaluated normally', () => {
    setToday(dAdd(1));   // one day on: WMS is 3 days old, Core Banking 2
    const st = intDefault(), r = rule('SRL-003'), ev = srEval(r, withInt(st), {});   // limit 2
    expect(ev.srcs).toEqual({ down: [], stale: ['WMS'] }); expect(ev.neStale).toBe(D.CUS.length); expect(ev.matched).toBe(0);
    expect(srEval({ ...r, g: { ...r.g, stale: 3 } }, withInt(st), {}).srcs).toBeUndefined();   // 3 days old, limit 3: evaluated
    expect(srEval(rule('SRL-001'), withInt(st), {}).srcs).toBeUndefined();   // Core Banking is 2 days old, limit 2
    expect(srEval(rule('SRL-001'), withInt(st), {}).neStale).toBe(0);
  });
  it('[DI-04] a rule with a limit of 1 day is stale on a source that is 2 days old from the start (WMS); the readiness drawer already warned about it', () => {
    const r = { ...rule('SRL-003'), g: { cool: 30, stale: 1, cap: 10 } };
    expect(srEval(r, withInt(), {}).srcs).toEqual({ down: [], stale: ['WMS'] });
    expect(srReady(r as never, withInt(), none, 'en').msgs.some((m) => m.k === 'sr.rd.old')).toBe(true);
  });
  it('[DI-04] Load now makes the data young again', () => {
    setToday(dAdd(3));
    const st = intLoad(intDefault(), 'WMS', dAdd(3), true).state;
    expect(intView(st, dAdd(3)).WMS!.age).toBe(1); expect(srEval(rule('SRL-003'), withInt(st), {}).srcs).toBeUndefined();
  });
});

describe('Data & Integration: the daily run', () => {
  it('[DI-05] a missing source does not block the run: only the rules that read it are skipped and counted, with the source and the cause', () => {
    const d = withInt(off('Core Banking')), out = runDaily({ rules: srSeed(), d, date: BASE_TODAY, signals: [] });
    const r1 = out.runSummary.rules.find((r) => r.rule === 'SRL-001')!;
    expect(r1.evaluated).toBe(0); expect(r1.hits).toBe(0); expect(r1.missing).toBe(D.CUS.length);
    expect(out.int!.impact).toEqual([{ rule: 'SRL-001', ver: 2, name: 'Idle cash > 30 days', source: 'Core Banking', cause: 'down', customers: D.CUS.length }]);
    expect(out.runSummary.rules.map((r) => r.rule)).toEqual(['SRL-001', 'SRL-002', 'SRL-003', 'SRL-004']); expect(out.runSummary.rules.filter((r) => r.rule !== 'SRL-001').some((r) => r.hits > 0)).toBe(true);   // the others still make signals
    expect(out.int!.sources.find((s) => s.name === 'Core Banking')!.data).toBe('missing'); expect(out.int!.at).toBe(BASE_TODAY);
    const run = runToday(emptyRunState(), ctx(d)); expect(['ran', 'held']).toContain(run.kind);
  });
  it('[DI-05] the run keeps the snapshot of the sources and the impact in its record', () => {
    const d = withInt(off('WMS')), run = runToday(emptyRunState(), ctx(d)), rec = run.state.runs[0]!;
    expect(rec.int!.sources.map((s) => s.conn)).toEqual(['connected', 'connected', 'connected', 'disconnected', 'connected']);
    expect(rec.int!.impact.map((i) => i.rule).sort()).toEqual(['SRL-003', 'SRL-004']);
  });
  it('[DI-05] a run that fails midway stores nothing and does not touch the state of the sources', () => {
    setInt(off('CRM')); const before = localStorage.getItem('kora.react.integration'), s0 = emptyRunState();
    const r = runToday(s0, ctx(withInt(getInt()), (k) => k === 'runfail'));
    expect(r.kind).toBe('failed'); expect(r.state).toBe(s0); expect(r.created).toEqual([]); expect(localStorage.getItem('kora.react.integration')).toBe(before);
  });
  it('[DI-05] runImpact lists the live rules that a source hurts; nothing while the sources are fine or without a state', () => {
    expect(runImpact(srSeed(), withInt(), BASE_TODAY)).toEqual([]); expect(runImpact(srSeed(), base(), BASE_TODAY)).toEqual([]);
    const imp = runImpact(srSeed(), withInt(off('WMS')), BASE_TODAY);
    expect(imp.map((i) => i.rule + i.source + i.cause)).toEqual(['SRL-003WMSdown', 'SRL-004WMSdown']);
    expect(impactOf({ id: 'X', ver: 1, name: 'x' }, { srcs: undefined, ne: 0, neStale: 0 })).toEqual([]);
  });
});

describe('Data & Integration: the controls', () => {
  it('[DI-06] only a role with the permission of the run can change a source', () => {
    expect(INT_PERM).toBe('sig.publish');
    expect(roleHas('adm', INT_PERM)).toBe(true); for (const r of ['rm', 'sup', 'mkt'] as const) expect(roleHas(r, INT_PERM), r).toBe(false);
    const st = intDefault();
    for (const c of [intLoad(st, 'CRM', BASE_TODAY, false), intFail(st, 'CRM', false), intRestore(st, 'CRM', false), intSetThr(st, 'CRM', 5, false)]) { expect(c.kind).toBe('denied'); expect(c.state).toBe(st); }
  });
  it('[DI-06] Load now, Simulate failure and Restore: the commands and what they change', () => {
    let st = intDefault();
    const l = intLoad(st, 'CRM', dAdd(5), true); expect(l.state.src.CRM!.last).toBe(dAdd(5)); expect(l.state.src.CRM!.conn).toBe('connected'); expect(st.src.CRM!.last).toBe(dAdd(-1));
    const f = intFail(st, 'CRM', true); expect(f.state.src.CRM!.conn).toBe('disconnected'); expect(f.state.src.CRM!.last).toBe(st.src.CRM!.last); expect(intFail(f.state, 'CRM', true).kind).toBe('nothing');
    expect(intLoad(f.state, 'CRM', BASE_TODAY, true).kind).toBe('down');   // Restore first
    st = intRestore(f.state, 'CRM', true).state; expect(st.src.CRM!.conn).toBe('connected'); expect(st.src.CRM!.last).toBe(dAdd(-1)); expect(intRestore(st, 'CRM', true).kind).toBe('nothing');
    expect(intLoad(st, 'Nope', BASE_TODAY, true).kind).toBe('unknown');
  });
  it('[DI-06] a partial load: the source goes to error and keeps its old date and data', () => {
    const c = intLoad(intDefault(), 'WMS', dAdd(4), true, true);
    expect(c.kind).toBe('partial'); expect(c.state.src.WMS!.conn).toBe('error'); expect(c.state.src.WMS!.last).toBe(dAdd(-1));
    expect(intView(c.state, dAdd(4)).WMS!.data).toBe('stale');
  });
});

describe('Data & Integration: the page and the monitoring', () => {
  it('[DI-07] the mapping lists every canonical field with its source field, source and status; a field without a mapping is shown as not mapped', () => {
    const m = intMapping(off('CRM'), BASE_TODAY);
    expect(m.length).toBe(SR_FIELDS.length); expect(m.find((x) => x.field === 'cash_balance')).toEqual({ field: 'cash_balance', sf: 'CBS.CASH_BAL', source: 'Core Banking', data: 'fresh', unmapped: false });
    expect(m.find((x) => x.field === 'days_since_contact')!.data).toBe('missing');
    expect(intMapping(intDefault(), BASE_TODAY, new Set(['aum'])).find((x) => x.field === 'aum')).toMatchObject({ unmapped: true, sf: '' });
  });
  it('[DI-07] the page and the card have texts in English and Indonesian', () => {
    for (const lang of ['en', 'id'] as const) for (const k of ['di.t', 'di.note', 'di.map.t', 'di.mon.t', 'di.mon.link', 'di.a.load', 'di.a.fail', 'di.a.restore', 'di.thr.err', 'di.d.fresh', 'di.d.stale', 'di.d.missing', 'di.c.error', 'lg.a.srintload']) expect(translate(lang, k), lang + k).not.toBe(k);
  });
});

describe('Data & Integration: the store', () => {
  it('[DI-08] a saved state is read back identically; Reset brings the initial state back', () => {
    const st = intSetThr(off('WMS'), 'CRM', 7, true).state; expect(setInt(st)).toBe(true);
    expect(getInt()).toEqual(st); expect(JSON.parse(localStorage.getItem('kora.react.integration')!).v).toBe(1);
    resetInt(); expect(getInt()).toEqual(intDefault()); expect(localStorage.getItem('kora.react.integration')).toBeNull();
  });
  it('[DI-08] a damaged or invalid stored value is thrown away and the defaults apply', () => {
    const ok = intDefault();
    const bad: unknown[] = [[], 'x', { v: 2, src: ok.src }, { v: 1 }, { v: 1, src: [] }, { v: 1, src: { ...ok.src, CRM: { conn: 'weird', last: null, thr: 2 } } }, { v: 1, src: { ...ok.src, CRM: { conn: 'connected', last: '03/10/2026', thr: 2 } } },
      { v: 1, src: { ...ok.src, CRM: { conn: 'connected', last: null, thr: 0 } } }, { v: 1, src: { ...ok.src, CRM: { conn: 'connected', last: null, thr: 31 } } }, { v: 1, src: { ...ok.src, CRM: { conn: 'connected', last: null, thr: 2.5 } } }, { v: 1, src: { ...ok.src, WMS: undefined } }];
    for (const b of bad) { const m = intMigrate(b); expect(m.recovered, JSON.stringify(b)).toBe(true); expect(m.state).toEqual(ok); }
    expect(intMigrate(null)).toEqual({ state: ok, recovered: false }); expect(intMigrate(ok)).toEqual({ state: ok, recovered: false });
    localStorage.setItem('kora.react.integration', '{not json'); expect(getInt()).toEqual(ok); expect(intRecovered()).toBe(true);
    writeIntRaw({ v: 99, src: 'broken' }); expect(intRecovered()).toBe(true); setInt(ok); expect(intRecovered()).toBe(false);
  });
  it('[DI-08] the data age follows the live demo date: a day on, and the sources age by themselves', () => {
    const st = intDefault();
    expect(intRows(st, BASE_TODAY).map((r) => r.data)).toEqual(['fresh', 'fresh', 'fresh', 'fresh', 'fresh']);
    expect(intRows(st, dAdd(1)).map((r) => r.data)).toEqual(['fresh', 'fresh', 'fresh', 'stale', 'fresh']);   // WMS is 3 days old
    expect(intRows(st, dAdd(2)).map((r) => r.data)).toEqual(['stale', 'stale', 'stale', 'stale', 'stale']);
  });
  it('[DI-08] the same input gives the same answer, and nothing is changed in place', () => {
    const st = intDefault(), snap = JSON.stringify(st);
    const a = JSON.stringify(intRows(st, dAdd(1))), b = JSON.stringify(intRows(st, dAdd(1)));
    expect(a).toBe(b); intFail(st, 'CRM', true); intLoad(st, 'CRM', BASE_TODAY, true); intSetThr(st, 'CRM', 4, true); expect(JSON.stringify(st)).toBe(snap);
    expect(strip(srEval(rule('SRL-001'), withInt(off('Core Banking')), {}))).toBe(strip(srEval(rule('SRL-001'), withInt(off('Core Banking')), {})));
  });
});
