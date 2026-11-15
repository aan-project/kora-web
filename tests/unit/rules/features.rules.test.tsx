// Rule guards: the derived features, the negation of a group (NOT) and the comparison of a field with a field (ids: docs/design-system/rules-register.md, section FT, P6b). Pure domain; the screens are in tests/e2e/rules/features.spec.ts.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { TODAY } from '../../../src/domain/data/dates';
import { ACT_FEATURES, ENT_FEATURES, actDemo, type EntKind } from '../../../src/domain/entities';
import { FEATURES, FT_CUSTOMER, featureById, ftData, ftValue, ftAppDemo, type FtCtx } from '../../../src/domain/features';
import { intDefault } from '../../../src/domain/integration/status';
import {
  SR_DERIVED, SR_FIELDS, SR_PRESETS, SR_SCHEMA, runDaily, srCatalog, srContentDiff, srContent, srDepth, srErr, srEval, srExprText, srFld, srFindings, srIsDerived, srLeaf, srMig, srNode, srNorm, srSeed, srWhy, srReady,
  srTreeOf, type SrData, type SrGroup, type SrLeaf, type SrRule,
} from '../../../src/domain/rules';
import { loadRules, saveRules } from '../../../src/domain/rules/store';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SrNodePop } from '../../../src/features/rules/RuleEditorView';
import { writeEntRaw } from '../../../src/domain/entities';

let U = 0;
const lf = (f: string, op: string, v: string, v2 = '', ref?: { f: string; k: string }): SrLeaf => ({ t: 'c', id: 'c' + ++U, f, op, v, v2, ...(ref ? { ref } : {}) });
const gp = (op: 'and' | 'or', ...kids: (SrLeaf | SrGroup)[]): SrGroup => ({ t: 'g', id: 'g' + ++U, op, kids });
const NOT = (g: SrGroup): SrGroup => ({ ...g, not: true });
const G = { cool: 30, stale: 2, cap: 10 };
const S0 = createSeed(), FT = ftData(S0.CUS, TODAY), D: SrData = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN }, DF: SrData = { ...D, FT };
const R = (tree: SrGroup, over: Record<string, unknown> = {}) => ({ type: 'investment', miss: 'ne', g: { ...G }, tree, ...over });
const form = (tree: SrGroup) => ({ name: 'x', type: 'investment', obj: 'o', tree, g: { ...G }, w: null, recs: null } as never);
const err = (tree: SrGroup, full = true) => srErr(form(tree), full, undefined, [], undefined, undefined);
beforeEach(() => { localStorage.clear(); });

describe('Derived features: the unified catalogue (FT-01)', () => {
  it('[FT-01] every feature of ENT_FEATURES and of ACT_FEATURES is listed exactly once, no id is used twice, and a basic feature is added only when no existing one does the same', () => {
    const ids = FEATURES.map((f) => f.id); expect(new Set(ids).size).toBe(ids.length);
    ENT_FEATURES.forEach((f) => expect(FEATURES.filter((x) => x.id === f.id && x.origin === 'ent').length, f.id).toBe(1));
    ACT_FEATURES.forEach((f) => expect(FEATURES.filter((x) => x.id === f.id && x.origin === 'act').length, f.id).toBe(1));
    expect(FEATURES.length).toBe(ENT_FEATURES.length + ACT_FEATURES.length + FEATURES.filter((f) => f.origin === 'base').length); expect(FEATURES.filter((f) => f.origin === 'base').map((f) => f.id)).toEqual([
      'txn_count_30d', 'txn_count_60d', 'txn_count_prev_60d', 'txn_count_change_pct_60d', 'invest_txn_count_30d', 'days_since_last_invest_purchase', 'cash_balance_min_30d', 'cash_balance_avg_30d', 'cash_balance_avg_45d', 'aum_change_pct_30d', 'aum_change_pct_90d', 'customer_equity_pct', 'customer_equity_pct_change_pts_90d']);
    // the basic features the owner listed that an existing feature already does are not added again: the 45-day minimum balance, the 90-day purchases, the failures of 7 days net
    ['cash_balance_min_45d', 'invest_txn_count_90d', 'failed_txn_count_7d_net'].forEach((id) => expect(FEATURES.find((f) => f.id === id)!.origin).toBe('act'));
  });
  it('[FT-01] every feature has an EN and an ID label, a type, a basic function, a window, a data need, a level, a source of P4 (or none) and a category; there is no formula and no parameter', () => {
    const src = new Set(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master']);
    FEATURES.forEach((f) => {
      expect(f.label.en.length, f.id).toBeGreaterThan(3); expect(f.label.id.length, f.id).toBeGreaterThan(3); expect(f.needs.length, f.id).toBeGreaterThan(3);
      expect(['num', 'pct', 'pts', 'days', 'count', 'bool', 'amount', 'ratio'], f.id).toContain(f.type); expect(['count', 'sum', 'avg', 'min', 'max', 'pct_change', 'pt_change', 'distinct_days', 'days_since', 'flag', 'ratio', 'value'], f.id).toContain(f.fn);
      expect(['customer', 'entity']).toContain(f.level); expect(f.source === null || src.has(f.source), f.id).toBe(true); expect(Object.keys(f).sort(), f.id).toEqual(['category', 'entity', 'fn', 'id', 'label', 'level', 'needs', 'origin', 'source', 'type', 'window']);
    });
    expect(FEATURES.filter((f) => f.fn === 'min' || f.fn === 'avg').map((f) => f.id)).toEqual(expect.arrayContaining(['cash_balance_min_45d', 'cash_balance_avg_30d']));   // a streak or a duration is a minimum or a maximum over a window
  });
  it('[FT-01] the catalogue references the functions that exist: a feature gives the value its own function gives (not a copy), and a basic feature is a pure function of the data', () => {
    const cus = S0.CUS, ctx = ftData(cus, TODAY), cid = 'CUS-0001';
    ACT_FEATURES.slice(0, 6).forEach((a) => { const own = a.compute(cid, { a: ctx.act, today: TODAY }); expect(ftValue(featureById(a.id)!, cid, ctx)).toEqual(own); });
    const c9 = ENT_FEATURES.find((f) => f.id === 'complaints_30d')!; expect(ftValue(featureById('complaints_30d')!, 'CUS-0009', ctx)).toEqual((c9.compute as unknown as (e: string, c: object) => unknown)('CUS-0009', { d: ctx.ent, today: TODAY }));
    const snap = JSON.stringify(ctx); expect(JSON.stringify(ftValue(featureById('txn_count_30d')!, cid, ctx))).toBe(JSON.stringify(ftValue(featureById('txn_count_30d')!, cid, ctx))); expect(JSON.stringify(ctx)).toBe(snap);
    expect(ftValue(featureById('days_behind_schedule')!, cid, ctx)).toEqual({ ok: false, why: 'invalid' });   // an entity-level feature has no customer value (FT-09)
  });
  it('[FT-01] the basic features: windows are exact, a gap in the history is not available, a real 0 is a value', () => {
    const base = (id: string, a = ftAppDemo(S0.CUS, TODAY), cid = 'CUS-0001') => ftValue(featureById(id)!, cid, { act: a, ent: FT.ent, today: TODAY });
    const val = (r: { ok: boolean; v?: unknown; why?: string }): unknown => (r.ok ? r.v : 'NA:' + r.why);
    const day = (ago: number): string => { const x = new Date(TODAY + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - ago); return x.toISOString().slice(0, 10); };
    const tx = (cid: string, ago: number, kind: 'payment' | 'investment_purchase', amount = 0.01) => ({ id: 'T' + ++U, cid, at: day(ago) + 'T10:00', kind, amount, status: 'settled' as const, channel: 'mobile' as const });
    const mk = (txns: ReturnType<typeof tx>[], from = 200, extra: object = {}) => ({ txns, balances: [], obligations: [], snaps: [], flows: [], maintenance: [], holdings: [], cover: [{ cid: 'X', txnFrom: from === null ? null : day(from), oblFrom: null, dueSync: false }], ...extra }) as never;
    const X = (id: string, a: never) => val(base(id, a, 'X'));
    expect([X('txn_count_30d', mk([tx('X', 29, 'payment'), tx('X', 30, 'payment')])), X('txn_count_60d', mk([tx('X', 59, 'payment'), tx('X', 60, 'payment')]))]).toEqual([1, 1]);   // the 30th day back is outside, the 60th too
    expect([X('txn_count_30d', mk([], 29)), X('txn_count_30d', mk([], 28)), X('txn_count_30d', mk([], null as never))]).toEqual([0, 'NA:history', 'NA:history']);
    const two = mk([tx('X', 100, 'payment'), tx('X', 90, 'payment'), tx('X', 10, 'payment')]);
    expect([X('txn_count_prev_60d', two), X('txn_count_60d', two), X('txn_count_change_pct_60d', two)]).toEqual([2, 1, -50]); expect(X('txn_count_change_pct_60d', mk([tx('X', 10, 'payment')]))).toBe('NA:zero'); expect(X('txn_count_change_pct_60d', mk([tx('X', 100, 'payment')], 118))).toBe('NA:history');
    expect([X('invest_txn_count_30d', mk([tx('X', 29, 'investment_purchase'), tx('X', 30, 'investment_purchase'), tx('X', 5, 'payment')])), X('days_since_last_invest_purchase', mk([tx('X', 40, 'investment_purchase'), tx('X', 12, 'investment_purchase')]))]).toEqual([1, 12]);
    expect([X('days_since_last_invest_purchase', mk([tx('X', 5, 'payment')])), X('days_since_last_invest_purchase', mk([], null as never)), X('days_since_last_invest_purchase', mk([tx('X', 0, 'investment_purchase')]))]).toEqual(['NA:none', 'NA:history', 0]);
    const bal = (n: number, f: (g: number) => number) => Array.from({ length: n }, (_, g) => ({ cid: 'X', date: day(g), cash: f(g) }));
    expect([X('cash_balance_min_30d', mk([], 200, { balances: bal(30, (g) => (g === 29 ? 0.05 : 0.1)) })), X('cash_balance_avg_30d', mk([], 200, { balances: bal(30, (g) => (g < 15 ? 0.1 : 0.2)) })), X('cash_balance_avg_45d', mk([], 200, { balances: bal(44, () => 0.1) }))]).toEqual([0.05, 0.15, 'NA:history']);
    const sn = (ago: number, eq: number, fi: number, cash: number) => ({ cid: 'X', date: day(ago), equity: eq, fixedIncome: fi, cash, other: 0 });
    const s = mk([], 200, { snaps: [sn(30, 0.4, 0.4, 0.2), sn(90, 0.25, 0.5, 0.25), sn(0, 0.5, 0.3, 0.2)] });
    expect([X('aum_change_pct_30d', s), X('aum_change_pct_90d', s), X('customer_equity_pct', s), X('customer_equity_pct_change_pts_90d', s)]).toEqual([0, 0, 50, 25]);
    expect([X('aum_change_pct_90d', mk([], 200, { snaps: [sn(0, 0.5, 0.3, 0.2)] })), X('aum_change_pct_30d', mk([], 200, { snaps: [sn(30, 0.4, 0.4, 0.2)] })), X('aum_change_pct_30d', mk([], 200, { snaps: [sn(30, 0, 0, 0), sn(0, 1, 0, 0)] })), X('customer_equity_pct', mk([], 200, { snaps: [sn(0, 0, 0, 0)] }))]).toEqual(['NA:history', 'NA:missing', 'NA:zero', 'NA:zero']);
  });
});

describe('Derived features: not available, never zero (FT-02)', () => {
  it('[FT-02] a customer whose history is shorter than the window has no value, so the rule "cannot be evaluated" with the cause history; the others are evaluated; with no data at all the cause is missing', () => {
    const tree = gp('and', lf('cash_balance_min_45d', 'gte', '0.1')), ev = srEval(R(tree) as never, DF);
    const short = S0.CUS.map((c, i) => [c.id, i]).filter(([, i]) => (i as number) % 5 === 4).map(([c]) => c as string);   // every fifth customer has 40 days of balances
    expect(short.length).toBeGreaterThan(0);
    ev.all.forEach((r) => { if (short.includes(r.c.id)) { expect([r.st, r.why], r.c.id).toEqual(['ne', 'history']); expect(r.F['cash_balance_min_45d']).toBeNull(); expect(r.F['~na:cash_balance_min_45d']).toBe('history'); } else expect(r.st, r.c.id).not.toBe('ne'); });
    expect([ev.neHist, ev.neMiss, ev.ne]).toEqual([short.length, short.length, short.length]); expect(ev.matched + ev.nomatch + ev.ne).toBe(S0.CUS.length);
    const none = srEval(R(tree) as never, D);   // the pack is off: no data for the features
    expect([none.ne, none.matched, none.nomatch, none.neHist]).toEqual([S0.CUS.length, 0, 0, undefined]); expect(none.all[0]!.why).toBe('missing'); expect(none.all[0]!.F['~na:cash_balance_min_45d']).toBe('missing');
  });
  it('[FT-02] a real zero is a value: no investment purchase in the covered window is 0, a "history" gap is not 0, and the rule option "missing = no match" does not turn a missing feature into a match under NOT', () => {
    const z = srEval(R(gp('and', lf('invest_txn_count_30d', 'eq', '0'))) as never, DF), one = z.all.find((r) => r.F['invest_txn_count_30d'] === 0), nul = z.all.find((r) => r.F['invest_txn_count_30d'] === null);
    expect(one?.st).toBe('match'); expect(nul === undefined || nul.st === 'ne').toBe(true);
    const nm = (tree: SrGroup) => srEval(R(tree, { miss: 'nm' }) as never, DF).all.find((r) => r.F['cash_balance_min_45d'] === null)!;
    expect(nm(gp('and', lf('cash_balance_min_45d', 'gte', '0.1'))).st).toBe('nomatch');   // "missing = no match" keeps its meaning
    expect(nm(gp('and', NOT(gp('and', lf('cash_balance_min_45d', 'gte', '0.1'))))).st).toBe('ne');   // but a NOT does not turn the missing value into a match (FT-04)
  });
  it('[FT-02] the feature of a source that is down or old follows the source (DI-03, DI-04): every customer is "cannot be evaluated", the field is not offered when the source is disconnected', () => {
    const I = intDefault(); I.src['Core Banking'] = { ...(I.src['Core Banking'] as object), conn: 'disconnected' } as never;
    const ev = srEval(R(gp('and', lf('cash_balance_min_45d', 'gte', '0.1'))) as never, { ...DF, INT: I }); expect([ev.matched, ev.nomatch, ev.ne, ev.srcs?.down]).toEqual([0, 0, S0.CUS.length, ['Core Banking']]);
    expect(srCatalog(I, undefined, true).some((f) => f[0] === 'cash_balance_min_45d')).toBe(false); expect(srCatalog(intDefault(), undefined, true).some((f) => f[0] === 'cash_balance_min_45d')).toBe(true);
    const fresh = srEval(R(gp('and', lf('cash_balance_min_45d', 'gte', '0.1'))) as never, { ...DF, INT: intDefault() }); expect(fresh.srcs).toBeUndefined();
  });
});

describe('Numbers in a condition on a feature (FT-03)', () => {
  it('[FT-03] a feature that measures a change (percent or points) may be compared with a negative number; a count, an amount or a canonical field may not; a range with a negative start is checked as a range', () => {
    const e = (c: SrLeaf) => Object.values(err(gp('and', c)).cond ?? {})[0] ?? '';
    expect([e(lf('invest_txn_change_pct_60d', 'lte', '-50')), e(lf('value_change_pct_30d_adj_equity', 'lte', '-30.5')), e(lf('customer_equity_pct_change_pts_90d', 'btw', '-5', '5'))]).toEqual(['', '', '']);
    expect([e(lf('txn_count_30d', 'lte', '-1')), e(lf('cash_balance_min_45d', 'gte', '-1')), e(lf('aum', 'gte', '-1')), e(lf('aum_drop_pct', 'gte', '-1'))]).toEqual(['sr.v.num', 'sr.v.num', 'sr.v.num', 'sr.v.num']);
    expect(e(lf('invest_txn_change_pct_60d', 'btw', '5', '-5'))).toBe('sr.v.rng'); expect(e(lf('invest_txn_change_pct_60d', 'lte', 'x'))).toBe('sr.v.num');
    expect(srLeaf(lf('invest_txn_change_pct_60d', 'lte', '-50'), { invest_txn_change_pct_60d: -50 }, null).st).toBe('pass'); expect(srLeaf(lf('invest_txn_change_pct_60d', 'lte', '-50'), { invest_txn_change_pct_60d: -49.9 }, null).st).toBe('fail');
  });
});

describe('Group negation, NOT (FT-04)', () => {
  const T = lf('aum', 'gte', '1'), Fl = lf('aum', 'gte', '999'), Na = lf('tenure_years', 'gte', '1');
  const F = { aum: 5, tenure_years: null } as Record<string, unknown>, st = (g: SrGroup, miss = 'ne') => srNode(g, F, miss, null).st;
  it('[FT-04] the truth table is three-valued: NOT(pass) = fail, NOT(fail) = pass, NOT(cannot be evaluated) = cannot be evaluated, for AND and OR groups', () => {
    expect([st(NOT(gp('and', T))), st(NOT(gp('and', Fl))), st(NOT(gp('and', Na))), st(NOT(gp('or', T, Fl))), st(NOT(gp('or', Fl, Fl))), st(NOT(gp('or', Fl, Na))), st(NOT(gp('and', T, Na))), st(NOT(gp('and', Fl, Na)))]).toEqual(['fail', 'pass', 'na', 'fail', 'pass', 'na', 'na', 'pass']);
    expect([st(gp('and', T)), st(gp('and', Fl)), st(gp('and', Na))]).toEqual(['pass', 'fail', 'na']);   // without the flag nothing changed
  });
  it('[FT-04] groups nest: NOT inside NOT, a negated group inside an AND, and the rule option for missing data does not reach into a negated group', () => {
    expect(st(NOT(gp('and', NOT(gp('and', T)))))).toBe('pass'); expect(st(gp('and', T, NOT(gp('or', Fl))))).toBe('pass'); expect(st(gp('and', T, NOT(gp('or', T))))).toBe('fail'); expect(st(gp('or', Fl, NOT(gp('and', Fl))))).toBe('pass');
    expect([st(gp('and', Na), 'nm'), st(NOT(gp('and', Na)), 'nm'), st(gp('and', T, NOT(gp('and', Na))), 'nm')]).toEqual(['fail', 'na', 'na']);   // nm: missing = no match, but never a match through NOT
  });
  it('[FT-04] a negated group adds no depth (the limits of 3 levels and 12 conditions stay) and a negated group with no condition is refused like every empty group', () => {
    const d3 = gp('and', lf('aum', 'gt', '1'), NOT(gp('or', lf('aum', 'gt', '2'), NOT(gp('and', lf('aum', 'gt', '3'), lf('aum', 'lt', '9')))))), d4 = gp('and', lf('aum', 'gt', '1'), gp('or', lf('aum', 'gt', '2'), gp('and', lf('aum', 'gt', '3'), NOT(gp('or', lf('aum', 'gt', '4'), lf('aum', 'gt', '5'))))));
    expect(srDepth(d3)).toBe(3); expect(err(d3).conds).toBeUndefined(); expect(srDepth(NOT(gp('and', lf('aum', 'gt', '1'))))).toBe(1); expect(err(d4).conds).toBe('sr.v.depth');
    const e = err(gp('and', lf('aum', 'gt', '1'), NOT(gp('and')))); expect(Object.keys(e.grp ?? {}).length).toBe(1); expect(err(gp('and', lf('aum', 'gt', '1'), gp('and'))).grp).toBeTruthy();
    expect(err(gp('and', ...Array.from({ length: 13 }, (_, i) => lf('aum', 'gt', String(i))))).conds).toBe('sr.v.maxc');
  });
  it('[FT-04] the normal form keeps a negated group apart from an equal group, the readable text says NOT, and the contradiction check skips a negated group', () => {
    const a = lf('aum', 'gt', '1'), b = lf('aum', 'lt', '9'), x = gp('and', a, gp('and', b)), y = gp('and', a, NOT(gp('and', b)));
    expect(srNorm(x)).toBe(srNorm(gp('and', a, b))); expect(srNorm(y)).not.toBe(srNorm(x)); expect(srNorm(y)).toContain('not('); expect(srNorm(NOT(gp('and', a)))).toBe('not(' + srNorm(a) + ')');
    expect(srExprText(y, 'en')).toContain('NOT ('); expect(srExprText(y, 'id')).toContain('NOT ('); expect(srExprText(x, 'en')).not.toContain('NOT');
    const ct = (g: SrGroup) => srFindings(form(g), undefined, null, { rules: [], d: D, fx: () => false, lang: 'en' }).items.some((i) => i.k === 'sr.fd.contra');
    expect([ct(gp('and', lf('aum', 'gt', '5'), lf('aum', 'lt', '1'))), ct(NOT(gp('and', lf('aum', 'gt', '5'), lf('aum', 'lt', '1'))))]).toEqual([true, false]);
  });
  it('[FT-04] srEval over the customers: NOT of a group equals the customers the group does not match, and a rule without a negation is exactly what it was', () => {
    const g = gp('and', lf('aum', 'gte', '3')), pos = srEval(R(g) as never, D), neg = srEval(R(NOT(g)) as never, D);
    expect(pos.matched + neg.matched).toBe(S0.CUS.length); pos.all.forEach((r, i) => expect(r.st === 'match', r.c.id).toBe(neg.all[i]!.st === 'nomatch'));
    expect(srContentDiff(srContent({ ...R(g), name: 'a', tree: g } as never), srContent({ ...R(NOT(g)), name: 'a', tree: NOT(g) } as never), 'en').map((x) => x[0])).toContain('sr.f.conds');
  });
});

describe('The node menu of a group (FT-04)', () => {
  const pop = (g: SrGroup) => renderToStaticMarkup(<PrefsProvider><SrNodePop S={{ tree: gp('and', lf('aum', 'gte', '1'), g) } as never} m={{ id: g.id, top: 0, left: 0 }} A={{ onMenuAct: () => undefined }} /></PrefsProvider>);
  it('[FT-04] the menu item of the negation appears only while the entity pack is active or the group is already negated; the item says what it does', () => {
    const g = gp('or', lf('aum', 'gte', '2')), n = NOT(gp('or', lf('aum', 'gte', '2')));
    expect(pop(g)).not.toContain('Negate group'); expect(pop(n)).toContain('Remove NOT');
    writeEntRaw({ v: 1, on: true }); expect(pop(g)).toContain('Negate group (NOT)'); expect(pop(n)).toContain('Remove NOT'); expect(pop(lf('aum', 'gte', '1') as never)).not.toContain('Negate group');   // a condition is not a group
  });
});

describe('Comparing a field with a field (FT-05)', () => {
  const C = (f: string, op: string, ref: string, k = '') => lf(f, op, '', '', { f: ref, k });
  const ev = (F: Record<string, unknown>, c: SrLeaf) => srLeaf(c, F, null);
  it('[FT-05] the multiplier scales the other side and the comparators are exact to the rupiah: aum >= 2 x cash balance, equal at the boundary, 0.1 x 3 is 0.3', () => {
    const F = { aum: 4, cash_balance: 2, last_cashin: 0.3 } as Record<string, unknown>;
    expect([ev(F, C('aum', 'gte', 'cash_balance', '2')).st, ev(F, C('aum', 'gt', 'cash_balance', '2')).st, ev(F, C('aum', 'lt', 'cash_balance', '2.5')).st, ev(F, C('aum', 'eq', 'cash_balance', '2')).st, ev(F, C('aum', 'lte', 'cash_balance')).st]).toEqual(['pass', 'fail', 'pass', 'pass', 'fail']);   // 4 >= 2 x 2, 4 > 4 no, 4 < 2.5 x 2, 4 = 2 x 2, 4 <= 2 no
    expect(ev({ ...F, cash_balance: 0.1 }, C('last_cashin', 'gte', 'cash_balance', '3')).st).toBe('pass'); expect(ev(F, C('aum', 'gte', 'cash_balance', '2'))).toMatchObject({ v: 4, rv: 2 });
  });
  it('[FT-05] a side with no value makes the condition "cannot be evaluated" with the cause of that side; an event field on the left that is empty still fails as an event', () => {
    expect(ev({ aum: 4, cash_balance: null }, C('aum', 'gte', 'cash_balance'))).toMatchObject({ st: 'na', why: 'missing', rv: null }); expect(ev({ aum: null, cash_balance: 1 }, C('aum', 'gte', 'cash_balance'))).toMatchObject({ st: 'na', why: 'missing' });
    expect(ev({ aum: 4, cash_balance_min_45d: null, '~na:cash_balance_min_45d': 'history' }, C('aum', 'gte', 'cash_balance_min_45d'))).toMatchObject({ st: 'na', why: 'history' }); expect(ev({ idle_days: null, last_cashin: 1 }, C('idle_days', 'gte', 'days_since_txn')).st).toBe('fail');
  });
  it('[FT-05] the validation refuses an unknown reference, a kind that does not match, a multiplier of 0 or below or not a number, the same field on both sides, a range, and a non-numeric field; and accepts a good one', () => {
    const e = (c: SrLeaf) => Object.values(err(gp('and', c)).cond ?? {})[0] ?? '';
    expect([e(C('aum', 'gte', 'cash_balance', '2')), e(C('aum', 'gte', 'cash_balance')), e(C('aum', 'gte', 'last_cashin', '0.5'))]).toEqual(['', '', '']);
    expect(e(C('aum', 'gte', 'nope'))).toBe('sr.v.ref'); expect(e(C('aum', 'gte', 'idle_days'))).toBe('sr.v.ref'); expect(e(C('aum', 'gte', 'tenure_years'))).toBe('sr.v.ref'); expect(e(C('aum', 'gte', 'risk'))).toBe('sr.v.ref');
    expect([e(C('aum', 'gte', 'cash_balance', '0')), e(C('aum', 'gte', 'cash_balance', '-2')), e(C('aum', 'gte', 'cash_balance', 'x'))]).toEqual(['sr.v.refk', 'sr.v.refk', 'sr.v.refk']);
    expect(e(C('aum', 'gte', 'aum'))).toBe('sr.v.refself'); expect(e(C('aum', 'btw', 'cash_balance'))).toBe('sr.v.refop'); expect(e(C('risk', 'is', 'aum'))).toBe('sr.v.ref'); expect(e(C('kyc_expired', 'is', 'aum'))).toBe('sr.v.ref');
    expect(e(lf('aum', 'gte', 'cash_balance'))).toBe('sr.v.num');   // a field name typed as the value is still not a reference
    expect(srLeaf(C('aum', 'gte', 'idle_days'), { aum: 1, idle_days: 1 }, null)).toMatchObject({ st: 'na', why: 'invalid' });   // the evaluator is the second line
  });
  it('[FT-05] a derived feature can be on either side, kinds are compared by what they measure, and two equal references in one group count as a duplicate', () => {
    const e = (c: SrLeaf) => Object.values(err(gp('and', c)).cond ?? {})[0] ?? '';
    expect([e(C('cash_balance', 'gte', 'cash_balance_min_45d')), e(C('cash_balance_avg_30d', 'lte', 'aum')), e(C('txn_count_30d', 'gte', 'txn_count_prev_60d', '0.5')), e(C('txn_count_30d', 'gte', 'cash_balance'))]).toEqual(['', '', '', 'sr.v.ref']);
    expect(err(gp('and', C('aum', 'gte', 'cash_balance', '2'), C('aum', 'gte', 'cash_balance', '2'))).conds).toBe('sr.v.cdup'); expect(err(gp('and', C('aum', 'gte', 'cash_balance', '2'), C('aum', 'gte', 'cash_balance', '3'))).conds).toBeUndefined();
    const r = srEval(R(gp('and', C('cash_balance', 'gte', 'cash_balance_min_45d'))) as never, DF); expect(r.all.some((x) => x.st === 'match')).toBe(true); expect(r.all.some((x) => x.st === 'ne' && x.why === 'history')).toBe(true);
    expect(srEval(R(gp('and', C('cash_balance', 'gte', 'cash_balance_min_45d'))) as never, D).ne).toBe(S0.CUS.length);   // the pack is off: no value on that side
  });
  it('[FT-05] the sources of both sides are read for the state of the sources, and the contradiction check ignores a reference', () => {
    const I = intDefault(); I.src['Core Banking'] = { ...(I.src['Core Banking'] as object), conn: 'disconnected' } as never;
    expect(srEval(R(gp('and', C('aum', 'gte', 'cash_balance', '2'))) as never, { ...D, INT: I }).srcs?.down).toEqual(['Core Banking']);
    expect(srReady(form(gp('and', C('aum', 'gte', 'cash_balance'))), D, () => false, 'en').fields.sort()).toEqual(['aum', 'cash_balance']);
  });
});

describe('Rule version, schema 3 and migration (FT-06)', () => {
  const old = (): SrRule => srSeed().find((r) => r.id === 'SRL-001')!;
  it('[FT-06] the stored schema is 6 (RL-04, 2026-10-30; it was 5 after P6c stage 2b, PE-14; 4 after PE-01 and 3 after P6b); a rule of an older version is migrated, stays valid and has exactly the result it had', () => {
    expect(SR_SCHEMA).toBe(6); localStorage.clear(); saveRules(srSeed()); expect(localStorage.getItem('kora.react.srschema')).toBe('6');   // on purpose, RL-04 (2026-10-30): 5 -> 6 (it was 4 -> 5 in P6c stage 2b)
    const raw = JSON.parse(JSON.stringify(srSeed())), before = srEval(raw[0], D);
    const mig = raw.map((x: unknown) => srMig(JSON.parse(JSON.stringify(x)))); const after = srEval(mig[0], D);
    expect(JSON.stringify(mig)).toBe(JSON.stringify(raw)); expect({ ...after, ms: 0 }).toEqual({ ...before, ms: 0 }); expect(JSON.stringify(mig).includes('"not"') || JSON.stringify(mig).includes('"ref"')).toBe(false);   // nothing is added to a rule that does not use them
    localStorage.setItem('kora.react.srules', JSON.stringify(raw)); localStorage.setItem('kora.react.srschema', '2'); const L = loadRules(); expect(L.recovered).toBe('');
    expect(JSON.stringify(L.rules.map((r) => r.tree))).toBe(JSON.stringify(raw.map((r: SrRule) => r.tree)));   // a rule stored under schema 2 loads as it is
  });
  it('[FT-06] the negation, the reference and the features survive the migration, a clone, a saved content and a stored copy; a malformed reference is dropped and a `not` that is not true is dropped', () => {
    const tree = gp('and', gp('or', lf('cash_balance_min_45d', 'gte', '0.1'), lf('aum', 'gte', '', '', { f: 'cash_balance', k: '2' })), NOT(gp('and', lf('aum', 'lt', '1'))));
    const r = { ...old(), id: 'SRL-X', name: 'Mine', tree, g: { ...G } } as SrRule, m = srMig(JSON.parse(JSON.stringify(r)));
    expect(JSON.stringify(m.tree)).toBe(JSON.stringify(tree)); expect(JSON.stringify(srContent(m).tree)).toBe(JSON.stringify(tree));
    const bad = JSON.parse(JSON.stringify(r)); bad.tree.kids[0].kids[1].ref = { f: 5 }; bad.tree.kids[1].not = 'yes'; const b = srMig(bad);
    expect([(b.tree.kids[0] as SrGroup).kids[1]!.t === 'c' && ((b.tree.kids[0] as SrGroup).kids[1] as SrLeaf).ref, (b.tree.kids[1] as SrGroup).not]).toEqual([undefined, undefined]);
    saveRules([m]); expect(JSON.stringify(loadRules().rules[0]!.tree)).toBe(JSON.stringify(tree));
  });
  it('[FT-06] a change of the negation, of the reference or of a feature changes the content of the version, so it is a difference of the Versions compare', () => {
    const base = gp('and', lf('aum', 'gte', '3')), withNot = NOT(base), ref = gp('and', lf('aum', 'gte', '', '', { f: 'cash_balance', k: '' })), ref2 = gp('and', lf('aum', 'gte', '', '', { f: 'cash_balance', k: '2' })), ftr = gp('and', lf('cash_balance_min_45d', 'gte', '0.1'));
    const diff = (a: SrGroup, b: SrGroup) => srContentDiff(srContent({ ...R(a), name: 'a', tree: a } as never), srContent({ ...R(b), name: 'a', tree: b } as never), 'en');
    [[base, withNot], [base, ref], [ref, ref2], [base, ftr]].forEach(([a, b]) => expect(diff(a as SrGroup, b as SrGroup).map((x) => x[0]), srExprText(b as SrGroup, 'en')).toContain('sr.f.conds'));
    expect(diff(base, gp('and', lf('aum', 'gte', '3'))).length).toBe(0); expect(srExprText(ref2, 'en')).toContain('2 × '); expect(srExprText(ref, 'id')).not.toContain('×');
  });
});

describe('Evidence (FT-07)', () => {
  it('[FT-07] the daily run keeps the value of every derived feature and of both sides of a field-to-field condition in the facts of the signal, and the text "Why?" can use a feature as a variable', () => {
    const open = S0.OPPS.map((o) => ({ ...o, status: 'completed' as const }));
    const rule = { ...srSeed().find((r) => r.id === 'SRL-001')!, id: 'SRL-FT', name: 'Features', status: 'active', type: 'investment', why: 'Lowest cash {cash_balance_min_45d}; AUM {aum}; first {txn_count_30d}.',
      tree: gp('and', lf('cash_balance_min_45d', 'gte', '0.1'), lf('aum', 'gte', '', '', { f: 'cash_balance', k: '' })) } as SrRule;
    const out = runDaily({ rules: [rule], d: { ...DF, OPPS: open }, date: TODAY, signals: [], confirm: ['SRL-FT'] }), o = out.opportunities[0]!;
    expect(out.signals.length).toBeGreaterThan(0); const F = o.src!.F; expect(F['cash_balance_min_45d']).not.toBeUndefined(); expect(typeof F['cash_balance_min_45d']).toBe('number'); expect(F['aum']).not.toBeUndefined(); expect(F['cash_balance']).not.toBeUndefined();
    expect(F['cash_balance_min_45d']).toBe((FT.act.balances.filter((b) => b.cid === o.cid).slice(-45).reduce((m, b) => Math.min(m, b.cash), 9)));
    const row = srEval(rule, { ...DF, OPPS: open }).all.find((r) => r.c.id === o.cid)!;
    expect(srWhy(rule, row.F, false, 'en')).toMatch(/Lowest cash Rp [\d,]+;/); expect(srWhy(rule, row.F, true, 'en')).toContain('•••');
  });
});

describe('Scope, the initial state (FT-08, FT-09)', () => {
  it('[FT-09] only the features of the customer level are fields: 38 of them; a feature of an entity (goal, portfolio, holding, instruction, policy, case) is not a field and a rule that names one has a condition error', () => {
    expect(SR_DERIVED.length).toBe(FT_CUSTOMER.length); expect(FT_CUSTOMER.length).toBe(38); expect(SR_FIELDS.length).toBe(13);
    const entity = FEATURES.filter((f) => f.level === 'entity').map((f) => f.id); expect(entity.length).toBe(FEATURES.length - 38);
    entity.forEach((id) => { expect(srFld(id), id).toBeUndefined(); expect(srIsDerived(id)).toBe(false); expect(Object.values(err(gp('and', lf(id, 'gte', '1'))).cond ?? {})[0], id).toBe('sr.v.sc.entfld'); });   // on purpose, P6c stage 2 (PE-04): the error now says that an entity field cannot be used in the customer conditions (was sr.v.cv)
    FT_CUSTOMER.forEach((f) => { expect(srIsDerived(f.id), f.id).toBe(true); expect(srFld(f.id)![1]).toBe(f.type === 'bool' ? 'bool' : 'num'); });
    expect(['goals', 'portfolios', 'holdings', 'instructions', 'policies', 'cases'] as EntKind[]).toContain('goals');
  });
  it('[FT-08] the initial state is identical: the 10 seed rules, 60 customers, 3 presets, 3 source states, srEval and the daily run, with the entity pack off and ON, equal the recorded result of before P6b', () => {
    const rules = srSeed(), before = JSON.parse(readFileSync('tests/fixtures/dq/seed-eval-before.json', 'utf8')) as Record<string, unknown>;
    for (const pack of [false, true]) {
      const out: Record<string, unknown> = {};
      for (const withInt of ['noint', 'int', 'intdown']) {
        const I = intDefault(); if (withInt === 'intdown') I.src['CRM'] = { ...(I.src['CRM'] as object), conn: 'disconnected', last: null } as never;
        const d: SrData = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN, ...(withInt === 'noint' ? {} : { INT: I }), ...(pack ? { FT: FT as FtCtx } : {}) };
        for (const pre of SR_PRESETS) for (const r of rules) { const ev = srEval(r, d, { preset: pre }); out[`${withInt}|${pre}|${r.id}`] = { m: ev.matched, n: ev.nomatch, ne: ev.ne, st: ev.neStale, mi: ev.neMiss, flood: ev.flood, srcs: ev.srcs ?? null, rows: ev.all.map((x) => [x.c.id, x.st, x.why, x.ex?.id ?? null, !!x.cool, !!x.def, x.age]) }; }
        for (const pre of SR_PRESETS) { const live = rules.map((r) => ({ ...r, status: r.status === 'active' || r.id === 'SRL-009' ? 'active' : r.status })); const o = runDaily({ rules: live as never, d, date: '2026-10-03', signals: [], preset: pre }); out[`${withInt}|run|${pre}`] = JSON.parse(JSON.stringify({ ...o, runSummary: o.runSummary })); }
      }
      expect(Object.keys(out).length).toBe(99); expect(JSON.parse(JSON.stringify(out)), 'pack ' + pack).toEqual(before);
    }
  });
  it('[FT-08] the new parts add nothing to a rule that does not use them: no `not`, no `ref`, the same facts, the same normal form and the same text', () => {
    const rules = srSeed(); expect(JSON.stringify(rules).includes('"not"')).toBe(false); expect(JSON.stringify(rules).includes('"ref"')).toBe(false);
    const ev = srEval(rules[0] as never, DF); expect(Object.keys(ev.all[0]!.F)).toEqual(Object.keys(srEval(rules[0] as never, D).all[0]!.F));   // a rule with no derived feature gets no derived fact, with or without the data
    expect(srTreeOf(rules[0]!)).toEqual(rules[0]!.tree); expect(srCatalog(undefined)).toBe(SR_FIELDS); expect(srCatalog(undefined, undefined, true).length).toBe(13 + 38);
    expect(actDemo(TODAY).txns.length).toBeGreaterThan(0);
  });
});
