// Rule guards: the Outcome column and View outcome of My Tasks (AO-01, AO-02) and the freeze after an outcome (FZ-01 to FZ-08); owner decisions 2026-12-02. Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { ACH, ACOLS, actOutcome, alist, defaultActCols, emptyActFilters, initialActList } from '../../../src/domain/activities';
import { createSeed } from '../../../src/domain/data';
import type { OppType } from '../../../src/domain/data/types.ts';
import { FREEZE_DEFAULT, FREEZE_KEY, FREEZE_KEYS, FREEZE_MAX, cleanFreeze, emptyFreeze, freezeDaysOf, freezeDefault, freezeIn, freezeOf, freezeSetDefaults, freezeWindows, frozenOn, loadFreeze, saveFreeze } from '../../../src/domain/freeze/freeze.ts';
import { RUN_CFG, runDaily, srSeed, type RunInput } from '../../../src/domain/rules/index.ts';
import { srContent, srContentDiff } from '../../../src/domain/rules/model.ts';
import { srErr, srForm } from '../../../src/domain/rules/validate.ts';
import { srInit } from '../../../src/domain/rules/form.ts';
import { RXW_DEF } from '../../../src/domain/rx/weights.ts';
import { ROLES } from '../../../src/domain/roles/roles.ts';
import { RL_PAGES } from '../../../src/domain/roles/nav.ts';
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
    expect(html).toContain('Call after the holiday'); expect(html).toContain('Not a good time (busy)'); expect(html).toContain('Quiet until'); expect(html).not.toMatch(/<textarea|<input/);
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
  it('[FZ-02] the master default has the six outcomes with the agreed days; only an Administrator changes it, with whole days from 0 to 730; it has its own page in the menu Rules', () => {
    expect(FREEZE_DEFAULT).toEqual({ interested: 30, need_info: 30, follow_up: 30, no_response: 14, not_interested: 90, agreed: 60 }); expect([...FREEZE_KEYS]).toHaveLength(6);
    const s = emptyFreeze(); expect(freezeSetDefaults(s, 'rm', { not_interested: 120 }).kind).toBe('denied'); expect(freezeSetDefaults(s, 'sup', { not_interested: 120 }).kind).toBe('denied');
    expect(freezeSetDefaults(s, 'adm', { not_interested: FREEZE_MAX + 1 }).kind).toBe('invalid'); expect(freezeSetDefaults(s, 'adm', { not_interested: 1.5 }).kind).toBe('invalid'); expect(freezeSetDefaults(s, 'adm', { not_interested: -1 }).kind).toBe('invalid');
    const c = freezeSetDefaults(s, 'adm', { not_interested: 120 }); expect(c.ok).toBe(true); expect(freezeDefault(c.state, 'not_interested')).toBe(120); expect(freezeSetDefaults(c.state, 'adm', { not_interested: 120 }).kind).toBe('nothing');
    expect(freezeSetDefaults(c.state, 'adm', { not_interested: 90 }).state.def).toEqual({});
  });
  it('[FZ-03] a rule has its own days in its Guardrails (g.qp), they are part of its content and its comparison of changes, and a wrong number is refused', () => {
    const rule = srSeed()[0]!, a = srContent(rule), b = srContent({ ...rule, g: { ...rule.g, qp: { interested: 10, need_info: 10, follow_up: 10, no_response: 5, not_interested: 200, agreed: 20 } } });
    expect(b.g.qp?.not_interested).toBe(200); expect(srContentDiff(a, b, 'en').some((d) => d[0] === 'sr.f.qp')).toBe(true); expect(srContentDiff(a, a, 'en').some((d) => d[0] === 'sr.f.qp')).toBe(false);
    const S = srInit(rule.id, { rules: srSeed(), role: 'adm', actor: 'Admin', weights: RXW_DEF }); expect(S.qpOn).toBe(false); S.qpOn = true; S.qpv.not_interested = '999';
    expect(srErr(srForm(S as never), true, S.id, srSeed(), () => false).qp).toBe('fz.range'); S.qpv.not_interested = '200'; expect(srErr(srForm(S as never), true, S.id, srSeed(), () => false).qp).toBeUndefined(); expect(srForm(S as never).g.qp?.not_interested).toBe(200);
    const src = readFileSync('src/features/rules/RuleEditorView.tsx', 'utf8'); expect(src).toContain("t('sr.qp.use')"); expect(readFileSync('src/features/rules/RuleDetailView.tsx', 'utf8')).toContain("t('sr.f.qp')");
  });
  it('[FZ-04] the window of a customer and type ends with the outcome date plus the days: the own days of the rule that made the opportunity, else the master default (the longest of several rules); the later window wins; Converted uses Customer agreed', () => {
    const D = seed(), o = D.OPPS[0]!, s = emptyFreeze();
    const w = freezeWindows(s, D.OPPS, [{ oi: 0, key: 'converted', date: '2026-10-01' }, { oi: 0, key: 'no_response', date: '2026-10-01' }]); expect(w).toHaveLength(1); expect(w[0]!.key).toBe('agreed'); expect(w[0]!.until).toBe('2026-11-30');
    const made = { ...o, src: { run: 'R', date: '2026-09-01', F: {}, signals: [{ id: 'S1', rule: 'SRL-A', ver: 1, sev: 'high', name: 'A', why: '' }, { id: 'S2', rule: 'SRL-B', ver: 1, sev: 'high', name: 'B', why: '' }] } } as never;
    const qp = (id: string) => (id === 'SRL-A' ? { agreed: 10 } : id === 'SRL-B' ? { agreed: 20 } : undefined);
    expect(freezeDaysOf(s, made, 'agreed', qp)).toBe(20); expect(freezeDaysOf(s, made, 'interested', qp)).toBe(30); expect(freezeDaysOf(s, o, 'agreed', qp)).toBe(60);
    const opps = [made, ...D.OPPS.slice(1)]; expect(freezeWindows(s, opps, [{ oi: 0, key: 'converted', date: '2026-10-01' }], qp)[0]!.until).toBe('2026-10-21');
    expect(frozenOn(freezeIn(s, D.OPPS, [{ oi: 0, key: 'interested', date: '2026-10-01' }]), o.cid, o.type, '2026-10-31')).toBeTruthy(); expect(frozenOn(freezeIn(s, D.OPPS, [{ oi: 0, key: 'interested', date: '2026-10-01' }]), o.cid, o.type, '2026-11-01')).toBeNull();
  });
  it('[FZ-05] a run without freeze data is the run before: the same opportunities and the same counts', () => {
    const a = runDaily(input()), b = runDaily(input({ freeze: { wins: [] } }));
    expect(b.opportunities.map((o) => o.id)).toEqual(a.opportunities.map((o) => o.id)); expect(b.runSummary).toEqual(a.runSummary);
  });
  it('[FZ-06] nobody changes the days of one opportunity: the opportunity detail only shows the item, with a link to the rule that has own days; the rule goes through the approval of the rule', () => {
    const src = readFileSync('src/features/opportunities/FreezeParts.tsx', 'utf8'); expect(src).not.toMatch(/<Button|<Drawer|onClick/); expect(src).toContain("t('fz.byRule')"); expect(src).toContain("'#/rules/'");
    expect(readFileSync('src/features/rules/RuleEditorView.tsx', 'utf8')).toContain("t(resub ? 'sr.resubmit' : 'sr.submit')");   // the rule of an RM or a Branch Manager is sent for approval (RL-02), the days ride on it
  });
  it('[FZ-07] the master default is one JSON key; a damaged or newer one is ignored; it survives a reload', () => {
    expect(FREEZE_KEY).toBe('freeze'); expect(cleanFreeze('x')).toEqual(emptyFreeze()); expect(cleanFreeze({ v: 99, def: { interested: 1 } })).toEqual(emptyFreeze()); expect(cleanFreeze({ v: 1, def: { interested: -4, no_response: 7, zzz: 3 } }).def).toEqual({ no_response: 7 });
    const c = freezeSetDefaults(emptyFreeze(), 'adm', { no_response: 7 }); saveFreeze(c.state); expect(loadFreeze().def).toEqual({ no_response: 7 }); clearFreeze(); expect(loadFreeze()).toEqual(emptyFreeze());
  });
  it('[FZ-08] the line Quiet until is the outcome date plus the days of the opportunity, or nothing when the outcome has no quiet period', () => {
    const D = seed(), o = D.OPPS[0]!, s = emptyFreeze();
    expect(freezeOf(s, o, { key: 'not_interested', date: '2026-10-01' })).toEqual({ key: 'not_interested', days: 90, until: '2026-12-30' }); expect(freezeOf(s, o, { key: 'whatever', date: '2026-10-01' })).toBeNull();
    expect(dictionaries.en['vo.frozen']).toBe('Quiet until');
  });
  it('[FZ-09] the menu Rules has the item Quiet period for the Administrator only', () => {
    expect(ROLES.adm.nav).toContain('quiet'); expect(ROLES.rm.nav).not.toContain('quiet'); expect(ROLES.sup.nav).not.toContain('quiet'); expect(dictionaries.en['nav.quiet']).toBe('Quiet period'); expect(dictionaries.id['nav.quiet']).toBe('Masa tenang');
    expect(RL_PAGES).toContain('quiet');
  });
});
