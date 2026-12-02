// Rule guards: the Outcome column and View outcome of My Tasks (AO-01, AO-02) and the freeze after an outcome (FZ-01 to FZ-08); owner decisions 2026-12-02. Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { ACH, ACOLS, actOutcome, alist, defaultActCols, emptyActFilters, initialActList } from '../../../src/domain/activities';
import { createSeed } from '../../../src/domain/data';
import type { OppType } from '../../../src/domain/data/types.ts';
import { FREEZE_DEFAULT, FREEZE_KEY, FREEZE_KEYS, FREEZE_MAX, cleanFreeze, emptyFreeze, freezeDaysOf, freezeDecide, freezeDefault, freezeIn, freezeOf, freezeRequest, freezeSetDefaults, freezeSetOpp, freezeWindows, frozenOn, loadFreeze, saveFreeze } from '../../../src/domain/freeze/freeze.ts';
import { RUN_CFG, runDaily, srSeed, type RunInput } from '../../../src/domain/rules/index.ts';
import { clearFreeze } from '../../../src/domain/freeze/freeze.ts';
import { BASE_TODAY, setToday } from '../../../src/domain/time.ts';
import { OutcomeViewDrawer } from '../../../src/features/activities/ActFlowDrawers';
import { dictionaries } from '../../../src/i18n';

afterEach(() => { setToday(BASE_TODAY); clearFreeze(); });
const seed = () => createSeed();
const allLive = () => srSeed().map((r) => ({ ...r, status: 'active' as const, from: '', to: '' }));
const input = (over: Partial<RunInput> = {}): RunInput => { const D = seed(); return { rules: allLive(), d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN }, date: BASE_TODAY, signals: [], ...over }; };

describe('the Outcome column and View outcome [AO-01] [AO-02]', () => {
  it('[AO-01] the column Outcome is after Status, on by default, and its header is the word Outcome', () => {
    expect([...ACOLS].slice(0, 4)).toEqual(['cust', 'opp', 'status', 'out']); expect(defaultActCols().out).toBe(true); expect(ACH.out).toBe('out.outcome'); expect(dictionaries.en['out.outcome']).toBe('Outcome');
  });
  it('[AO-01] a Completed task has its outcome, any other task has none; the filter Outcome keeps only the rows with that outcome', () => {
    const D = seed(), done = D.ACTS.find((a) => a.state === 'done' && D.OUTS.some((o) => o.aid === a.id)), open = D.ACTS.find((a) => a.state !== 'done');
    expect(done && open).toBeTruthy();
    const key = D.OUTS.find((o) => o.aid === done!.id)!.key;
    expect(actOutcome(done!, D.OUTS)).toBe(key); expect(actOutcome(open!, D.OUTS)).toBe('');
    const env = { opps: D.OPPS, customers: D.CUS, lang: 'en' as const, outs: D.OUTS }, st = { ...initialActList(), tab: 'all' as const, f: { ...emptyActFilters(), out: key } };
    const rows = alist(D.ACTS, st, env); expect(rows.length).toBeGreaterThan(0); expect(rows.every((a) => actOutcome(a, D.OUTS) === key)).toBe(true);
  });
  it('[AO-01] the row of the list writes the outcome as a badge, a dash when there is none, and the data-order puts the rows without an outcome last', () => {
    const src = readFileSync('src/features/activities/ActListView.tsx', 'utf8');
    for (const x of ['<OutBadge k={actOutcome(a, env.outs)}', "<span className=\"mut\">—</span>", ": '~'"]) expect(src, x).toContain(x);
    expect(readFileSync('src/features/activities/ActDrawers.tsx', 'utf8')).toContain("fs('out'");
  });
  it('[AO-02] a Completed row has View outcome in place of Complete; the drawer is read only and shows the recorded answers', () => {
    const src = readFileSync('src/features/activities/ActListView.tsx', 'utf8');
    expect(src).toContain("done ? <Button label={t('act.viewOut')}"); expect(src).toContain('X.onViewOutcome(a.id)');
    const D = seed(), out = D.OUTS.find((o) => D.ACTS.find((a) => a.id === o.aid)?.state === 'done')!, A = D.ACTS.find((a) => a.id === out.aid)!, o = D.OPPS[A.oi]!, cu = D.CUS.find((c) => c.id === o.cid)!;
    const html = renderToStaticMarkup(<PrefsProvider><OutcomeViewDrawer A={A} o={o} customer={cu} out={{ ...out, why: 'busy', remarks: 'Call after the holiday' }} opps={D.OPPS} catalog={[]} freeze={{ days: 30, until: '2026-12-31' }} onClose={() => undefined} /></PrefsProvider>);
    expect(html).toContain('Call after the holiday'); expect(html).toContain('Not a good time (busy)'); expect(html).toContain('Frozen until'); expect(html).not.toMatch(/<textarea|<input/);
    expect(html).toContain('View opportunity');
  });
});

describe('the freeze after an outcome [FZ-01] to [FZ-08]', () => {
  const firstMade = () => { const base = runDaily(input()); const o = base.opportunities[0]!; return { base, cid: o.cid, type: o.type as OppType }; };
  it('[FZ-01] a customer inside the freeze of an outcome is not given a new opportunity of that type; it is written as skipped by freeze; after the last day it is made again', () => {
    const { base, cid, type } = firstMade(); expect(base.opportunities.length).toBeGreaterThan(0);
    const win = { cid, type, opp: 'OPP-X', key: 'interested' as const, until: BASE_TODAY };
    const cut = runDaily(input({ freeze: { wins: [win] } }));
    expect(cut.opportunities.some((o) => o.cid === cid && o.type === type)).toBe(false);
    expect(cut.skippedCooldown.some((s) => s.cid === cid && s.type === type && s.frozen?.key === 'interested')).toBe(true);
    const over = runDaily(input({ freeze: { wins: [{ ...win, until: '2000-01-01' }] } }));
    expect(over.opportunities.some((o) => o.cid === cid && o.type === type)).toBe(true);
    expect(RUN_CFG).toBeTruthy();
  });
  it('[FZ-02] the master default has the six outcomes with the agreed days; only an Administrator changes it, with whole days from 0 to 730', () => {
    expect(FREEZE_DEFAULT).toEqual({ interested: 30, need_info: 30, follow_up: 30, no_response: 14, not_interested: 90, agreed: 60 }); expect([...FREEZE_KEYS]).toHaveLength(6);
    const s = emptyFreeze(); expect(freezeSetDefaults(s, 'rm', { not_interested: 120 }).kind).toBe('denied'); expect(freezeSetDefaults(s, 'sup', { not_interested: 120 }).kind).toBe('denied');
    expect(freezeSetDefaults(s, 'adm', { not_interested: FREEZE_MAX + 1 }).kind).toBe('invalid'); expect(freezeSetDefaults(s, 'adm', { not_interested: 1.5 }).kind).toBe('invalid'); expect(freezeSetDefaults(s, 'adm', { not_interested: -1 }).kind).toBe('invalid');
    const c = freezeSetDefaults(s, 'adm', { not_interested: 120 }); expect(c.ok).toBe(true); expect(freezeDefault(c.state, 'not_interested')).toBe(120); expect(freezeSetDefaults(c.state, 'adm', { not_interested: 120 }).kind).toBe('nothing');
    expect(freezeSetDefaults(c.state, 'adm', { not_interested: 90 }).state.def).toEqual({});
  });
  it('[FZ-03] an Administrator sets the days of one opportunity; a number equal to the master default clears it; the master default does not change', () => {
    const s = emptyFreeze(), c = freezeSetOpp(s, 'adm', 'OPP-0001', { interested: 10 });
    expect(c.ok).toBe(true); expect(freezeDaysOf(c.state, 'OPP-0001', 'interested')).toBe(10); expect(freezeDaysOf(c.state, 'OPP-0002', 'interested')).toBe(30); expect(freezeDefault(c.state, 'interested')).toBe(30);
    expect(freezeSetOpp(c.state, 'adm', 'OPP-0001', { interested: 30 }).state.opp).toEqual({}); expect(freezeSetOpp(s, 'rm', 'OPP-0001', { interested: 10 }).kind).toBe('denied');
  });
  it('[FZ-04] the window of a customer and type ends with the outcome date plus the days of its opportunity; the later of two wins; Converted uses Customer agreed', () => {
    const D = seed(), o = D.OPPS[0]!, j = D.OPPS.findIndex((x, i) => i > 0 && x.cid === o.cid && x.type === o.type), s = emptyFreeze();
    const w = freezeWindows(s, D.OPPS, [{ oi: 0, key: 'converted', date: '2026-10-01' }, { oi: 0, key: 'no_response', date: '2026-10-01' }]); expect(w).toHaveLength(1); expect(w[0]!.key).toBe('agreed'); expect(w[0]!.until).toBe('2026-11-30');
    const own = freezeSetOpp(s, 'adm', o.id, { agreed: 10 }).state; expect(freezeWindows(own, D.OPPS, [{ oi: 0, key: 'converted', date: '2026-10-01' }])[0]!.until).toBe('2026-10-11');
    if (j > 0) { const two = freezeWindows(s, D.OPPS, [{ oi: 0, key: 'no_response', date: '2026-10-01' }, { oi: j, key: 'not_interested', date: '2026-10-01' }]); expect(two).toHaveLength(1); expect(two[0]!.key).toBe('not_interested'); }
    expect(frozenOn(freezeIn(s, D.OPPS, [{ oi: 0, key: 'interested', date: '2026-10-01' }]), o.cid, o.type, '2026-10-31')).toBeTruthy(); expect(frozenOn(freezeIn(s, D.OPPS, [{ oi: 0, key: 'interested', date: '2026-10-01' }]), o.cid, o.type, '2026-11-01')).toBeNull();
  });
  it('[FZ-05] a run without freeze data is the run before: the same opportunities and the same counts', () => {
    const a = runDaily(input()), b = runDaily(input({ freeze: { wins: [] } }));
    expect(b.opportunities.map((o) => o.id)).toEqual(a.opportunities.map((o) => o.id)); expect(b.runSummary).toEqual(a.runSummary);
  });
  it('[FZ-06] an RM or a Branch Manager asks with a reason, nothing changes until an Administrator approves, a request is decided once, an Administrator cannot ask', () => {
    const s = emptyFreeze(); expect(freezeRequest(s, 'rm', 'Andi', 'OPP-0001', { interested: 5 }, '  ').kind).toBe('invalid'); expect(freezeRequest(s, 'adm', 'Admin', 'OPP-0001', { interested: 5 }, 'why').kind).toBe('denied');
    expect(freezeRequest(s, 'rm', 'Andi', 'OPP-0001', { interested: 30 }, 'same').kind).toBe('nothing');
    const r = freezeRequest(s, 'sup', 'Budi', 'OPP-0001', { interested: 5 }, 'The customer asked to be left alone'); expect(r.kind).toBe('requested'); expect(freezeDaysOf(r.state, 'OPP-0001', 'interested')).toBe(30);
    expect(freezeDecide(r.state, 'rm', r.req!.id, true, 'Andi').kind).toBe('denied');
    const rej = freezeDecide(r.state, 'adm', r.req!.id, false, 'Admin'); expect(rej.kind).toBe('rejected'); expect(freezeDaysOf(rej.state, 'OPP-0001', 'interested')).toBe(30);
    const ok = freezeDecide(r.state, 'adm', r.req!.id, true, 'Admin'); expect(ok.kind).toBe('approved'); expect(freezeDaysOf(ok.state, 'OPP-0001', 'interested')).toBe(5); expect(freezeDecide(ok.state, 'adm', r.req!.id, true, 'Admin').kind).toBe('nothing');
    const src = readFileSync('src/features/admin/FreezeAdmin.tsx', 'utf8'); expect(src).toContain("t('fz.reqT')"); expect(readFileSync('src/features/admin/RulesCfgPage.tsx', 'utf8')).toContain('<FreezeAdmin />');
  });
  it('[FZ-07] the state is one JSON key; a damaged or newer one is ignored; it survives a reload', () => {
    expect(FREEZE_KEY).toBe('freeze'); expect(cleanFreeze('x')).toEqual(emptyFreeze()); expect(cleanFreeze({ v: 99, def: { interested: 1 } })).toEqual(emptyFreeze()); expect(cleanFreeze({ v: 1, def: { interested: -4, no_response: 7, zzz: 3 }, opp: { 'OPP-1': { interested: 2.5 } }, reqs: [{ nope: 1 }] }).def).toEqual({ no_response: 7 });
    const c = freezeSetDefaults(emptyFreeze(), 'adm', { no_response: 7 }); saveFreeze(c.state); expect(loadFreeze().def).toEqual({ no_response: 7 }); clearFreeze(); expect(loadFreeze()).toEqual(emptyFreeze());
  });
  it('[FZ-08] the line Frozen until is the outcome date plus the days of the opportunity, or nothing when the outcome has no freeze', () => {
    const D = seed(), o = D.OPPS[0]!, s = emptyFreeze();
    expect(freezeOf(s, o, { key: 'not_interested', date: '2026-10-01' })).toEqual({ key: 'not_interested', days: 90, until: '2026-12-30' }); expect(freezeOf(s, o, { key: 'whatever', date: '2026-10-01' })).toBeNull();
  });
});
