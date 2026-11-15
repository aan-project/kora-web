// STRESS TEST, engine capability inventory: CHARACTERIZATION tests of the real code (no new behaviour). Each test is the evidence for one row of section A of docs/signal-rules-stress-report.md.
// Tag: [STRESS-CAP-xx]. Not register rules: if one fails, the engine changed; review the report before touching the test.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dAdd } from '../../../../src/domain/data/dates';
import { xsFactKey } from '../../../../src/domain/integration/external';
import type { Customer, Opportunity } from '../../../../src/domain/data/types';
import { entFld } from '../../../../src/domain/features';
import { SR_DEPTH, SR_DERIVED, SR_FIELDS, SR_MAXC, SR_OPS, runDaily, srErr, srEval, srFld, srLeaf, srMig, srNode, type SrGroup, type SrLeaf, type SrRule } from '../../../../src/domain/rules';
import { SCENARIOS } from '../../../fixtures/stress/scenarios';
import { GUARD, ruleDoc } from './harness';

let U = 0;
const lf = (f: string, op: string, v: string, v2 = ''): SrLeaf => ({ t: 'c', id: 'c' + ++U, f, op, v, v2 });
const gp = (op: 'and' | 'or', ...kids: (SrLeaf | SrGroup)[]): SrGroup => ({ t: 'g', id: 'g' + ++U, op, kids });
const form = (tree: SrGroup) => ({ name: 'x', type: 'investment', obj: 'o', tree, g: { ...GUARD }, w: null, recs: null } as never);
const err = (tree: SrGroup) => srErr(form(tree), true, undefined, [], undefined, undefined);

describe('engine capabilities: conditions, operators, groups', () => {
  it('[STRESS-CAP-01] numeric comparison against a CONSTANT: gt gte lt lte eq btw with inclusive boundaries (Supported)', () => {
    const F = { aum: 5 }, t = (op: string, v: string, v2?: string) => srLeaf(lf('aum', op, v, v2), F, null).st;
    expect([t('gt', '5'), t('gte', '5'), t('lt', '5'), t('lte', '5'), t('eq', '5'), t('btw', '5', '5'), t('btw', '6', '9')]).toEqual(['fail', 'pass', 'fail', 'pass', 'pass', 'pass', 'fail']);
    expect(SR_OPS.num).toEqual(['gt', 'gte', 'lt', 'lte', 'eq', 'btw']);
  });
  it('[STRESS-CAP-02] AND / OR with three-valued logic (pass / fail / cannot be evaluated): a false decides AND, a true decides OR, otherwise unknown stays unknown (Supported)', () => {
    const F = { aum: 5, tenure_years: null }, T = lf('aum', 'gte', '1'), X = lf('aum', 'gte', '9'), N = lf('tenure_years', 'gte', '1');
    const st = (g: SrGroup) => srNode(g, F, 'ne', null).st;
    expect([st(gp('and', T, X, N)), st(gp('and', T, N)), st(gp('or', X, N)), st(gp('or', T, N)), st(gp('or', X, X))]).toEqual(['fail', 'na', 'na', 'pass', 'fail']);
  });
  it('[STRESS-CAP-03] nesting is allowed up to depth 3 and 12 conditions per rule; beyond that the editor validation refuses (Partially supported: hard limits)', () => {
    expect([SR_DEPTH, SR_MAXC]).toEqual([3, 12]);
    const d3 = gp('and', lf('aum', 'gt', '1'), gp('or', lf('aum', 'gt', '2'), gp('and', lf('aum', 'gt', '3'), lf('aum', 'gt', '4')))), d4 = gp('and', lf('aum', 'gt', '1'), gp('or', lf('aum', 'gt', '2'), gp('and', lf('aum', 'gt', '3'), gp('or', lf('aum', 'gt', '4'), lf('aum', 'gt', '5')))));
    expect(err(d3).conds).toBeUndefined(); expect(err(d4).conds).toBe('sr.v.depth');
    expect(err(gp('and', ...Array.from({ length: 13 }, (_, i) => lf('aum', 'gt', String(i))))).conds).toBe('sr.v.maxc');
  });
  it('[STRESS-CAP-04] a GROUP can be negated since P6b (flag `not`, three-valued; before: Unsupported: NOT); there is still no negation OPERATOR on a numeric/date/bool condition: "is not" exists for enums only', () => {
    expect(SR_OPS.enum).toContain('isnot'); (['num', 'date', 'bool'] as const).forEach((ty) => expect(SR_OPS[ty].some((o) => /not|ne/.test(o)), ty).toBe(false));
    // P6a, rule DQ-03 (changed ON PURPOSE; before: a made-up operator behaved as "=" and passed when equal): the evaluator now says "cannot be evaluated, cause op" and the editor validation still refuses it.
    expect(srLeaf(lf('aum', 'not', '5'), { aum: 5 }, null)).toMatchObject({ st: 'na', why: 'op' }); expect(srLeaf(lf('aum', 'not', '5'), { aum: 6 }, null)).toMatchObject({ st: 'na', why: 'op' });
    expect(err(gp('and', lf('aum', 'not', '5'))).cond).toBeTruthy();
    // P6b, rule FT-04 (changed ON PURPOSE; old behaviour: groups were and/or only, no way to write NOT): a negated group is NOT(pass) = fail, NOT(fail) = pass, NOT(cannot be evaluated) = cannot be evaluated
    const neg = (g: SrGroup): SrGroup => ({ ...g, not: true }), F = { aum: 5, tenure_years: null } as Record<string, unknown>, st = (g: SrGroup) => srNode(g, F, 'ne', null).st;
    expect([st(neg(gp('and', lf('aum', 'gte', '1')))), st(neg(gp('and', lf('aum', 'gte', '99')))), st(neg(gp('and', lf('tenure_years', 'gte', '1'))))]).toEqual(['fail', 'pass', 'na']);
  });
  it('[STRESS-CAP-05] the VALUE of a condition is still a constant: another field name typed as the value is invalid and a negative threshold of a canonical field is refused; since P6b a condition may instead REFER to another field times a multiplier (before: field-vs-field and per-customer thresholds were Unsupported)', () => {
    expect(srLeaf(lf('cash_balance', 'gte', 'aum'), { cash_balance: 1, aum: 5 }, null)).toMatchObject({ st: 'na', why: 'invalid' });
    expect(Object.values(err(gp('and', lf('cash_balance', 'gte', 'aum'))).cond ?? {})).toEqual(['sr.v.num']);
    expect(Object.values(err(gp('and', lf('cash_balance', 'gte', '-1'))).cond ?? {})).toEqual(['sr.v.num']);
    expect(Object.values(err(gp('and', lf('cash_balance', 'gte', '0.5'))).cond ?? {})).toEqual([]);
    // P6b, rule FT-05 (changed ON PURPOSE): the reference is a separate property, so the old assertions above still hold; a reference with a multiplier is valid and evaluated
    const ref = (f: string, k: string): SrLeaf => ({ ...lf('aum', 'gte', ''), ref: { f, k } });
    expect(Object.values(err(gp('and', ref('cash_balance', '2'))).cond ?? {})).toEqual([]); expect(srLeaf(ref('cash_balance', '2'), { aum: 4, cash_balance: 2 }, null)).toMatchObject({ st: 'pass', v: 4, rv: 2 });
    expect(srLeaf(ref('cash_balance', '2'), { aum: 3, cash_balance: 2 }, null).st).toBe('fail'); expect(Object.values(err(gp('and', ref('aum', '1'))).cond ?? {})).toEqual(['sr.v.refself']);
  });
  it('[STRESS-CAP-06] dates: only an absolute ISO date as the value (no "today + N", no relative window); only one date field exists (Partially supported)', () => {
    expect(SR_FIELDS.filter((f) => f[1] === 'date').map((f) => f[0])).toEqual(['kyc_valid_until']);
    expect(Object.values(err(gp('and', lf('kyc_valid_until', 'lte', 'TODAY+30'))).cond ?? {})).toEqual(['sr.v.dt']);
    expect(Object.values(err(gp('and', lf('kyc_valid_until', 'lte', '2026-11-02'))).cond ?? {})).toEqual([]);
  });
  it('[STRESS-CAP-07] the 13 canonical fields are unchanged (point-in-time, per customer); since P6b the editor also has 38 derived features of the customer level (windows, counts, changes, minimums), and the features of an entity (goal, portfolio, policy, case, instruction, holding) are not customer fields; since P6c stage 2 (rule PE-04) they are conditions of the scope or of a relation block of a rule (before P6b: no history, aggregate, window or count at all: Unsupported)', () => {
    expect(SR_FIELDS.map((f) => f[0])).toEqual(['cash_balance', 'idle_days', 'last_cashin', 'days_since_txn', 'days_since_contact', 'aum', 'maturity_days', 'aum_drop_pct', 'tenure_years', 'risk', 'segment', 'kyc_expired', 'kyc_valid_until']);
    expect(SR_FIELDS.map((f) => f[0]).join(' ')).not.toMatch(/count|sum|avg|rate|goal|policy|complain|benchmark|portfolio|fail|window|prev/);   // still true of the 13 fields
    // P6b, rule FT-09 (changed ON PURPOSE; old behaviour: nothing windowed or aggregated could be a field): the derived features of the customer level are fields, those of an entity are not
    expect(SR_DERIVED.length).toBe(38); expect(SR_DERIVED.map((f) => f[0])).toEqual(expect.arrayContaining(['cash_balance_min_45d', 'txn_count_30d', 'complaints_30d', 'failed_txn_count_7d_net', 'value_change_pct_30d_adj_total']));
    expect(srFld('days_behind_schedule')).toBeUndefined(); expect(srFld('sla_breached')).toBeUndefined(); expect(srFld('equity_pct')).toBeUndefined();   // goal, case and portfolio features
    // P6c stage 2, rule PE-04 (changed ON PURPOSE; old behaviour: nothing of an entity could be written as a condition at all): they are accepted as the conditions of a scope or a block, and still refused as customer conditions
    expect(entFld('goals', 'days_behind_schedule')).toBeDefined(); expect(entFld('cases', 'sla_breached')).toBeDefined(); expect(entFld('portfolios', 'equity_pct')).toBeDefined();
    const sc = { kind: 'goals', tree: gp('and', lf('days_behind_schedule', 'gte', '60')) }; expect(srErr({ ...(form(gp('and', lf('aum', 'gte', '0'))) as object), scope: sc } as never, true, undefined, [], undefined, undefined).ent).toBeUndefined();
    expect(Object.values(err(gp('and', lf('days_behind_schedule', 'gte', '60'))).cond ?? {})).toEqual(['sr.v.sc.entfld']);
  });
});

describe('engine capabilities: missing data, staleness, dedupe, cooldown, cap, determinism', () => {
  const cus = (i: number, rm = 'RM A'): Customer => ({ id: 'CUS-S' + (100 + i), name: 'S' + i, seg: 'Affluent', risk: 'Moderate', aum: 3, ten: 5, rm, last: dAdd(-10), st: 'new', age: 40, status: 'active', since: dAdd(-900) });
  const opp = (i: number, type: string, status: string, created: number, b = 0): Opportunity => ({ id: 'OPP-S' + (100 + i), cid: 'CUS-S' + (100 + i), type: type as never, pri: 'medium', score: 5, status: status as never, created: dAdd(created), expiry: dAdd(created + 30), due: dAdd(created + 5), product: 'Fixed Income', a: 0, b, ch: 'phone', rm: 'RM A' });
  const R = (tree: SrGroup, type = 'maturity', over: Record<string, unknown> = {}) => ({ type, miss: 'ne', g: { ...GUARD }, tree, ...over });
  it('[STRESS-CAP-08] missing data is never zero: an event field with no value FAILS ("did not happen"); a state field with no value is "cannot be evaluated"; a rule can opt into "treat missing as no-match" (Supported, with a semantic to know)', () => {
    expect(srLeaf(lf('maturity_days', 'btw', '0', '14'), { maturity_days: null }, null)).toMatchObject({ st: 'fail', why: 'event' });
    expect(srLeaf(lf('aum', 'gt', '1'), { aum: null }, null)).toMatchObject({ st: 'na', why: 'missing' });
    expect(srNode(gp('and', lf('aum', 'gt', '1')), { aum: null }, 'nm', null)).toMatchObject({ st: 'fail' });
    const d = { CUS: [cus(0)], OPPS: [opp(0, 'campaign', 'completed', -200)], TXN: [] };
    expect(srEval(R(gp('and', lf('days_since_txn', 'gte', '30'))) as never, d).ne).toBe(1);   // no transaction at all: unknown, not "0 days"
    expect(srEval(R(gp('and', lf('aum', 'gt', '1'))) as never, d, { preset: 'missing' }).ne).toBe(1);   // the data preset "missing" blanks the first field of the rule
  });
  it('[STRESS-CAP-09] data older than the rule limit makes the customer "cannot be evaluated: stale" (Supported; per customer, not per field)', () => {
    const d = { CUS: [cus(0)], OPPS: [opp(0, 'campaign', 'completed', -200)], TXN: [] }, ev = srEval(R(gp('and', lf('aum', 'gt', '1'))) as never, d, { preset: 'stale' });
    expect([ev.ne, ev.neStale, ev.all[0]?.why]).toEqual([1, 1, 'stale']);
  });
  it('[STRESS-CAP-10] dedupe against an ACTIVE opportunity of the same type, cooldown against a recent opportunity of the same type, and a per-RM cap: a match is kept as a row but suppressed (Supported; by type, not by "equivalent signal")', () => {
    const tree = gp('and', lf('aum', 'gt', '1')), mk = (os: Opportunity[], n = 1) => ({ CUS: Array.from({ length: n }, (_, i) => cus(i)), OPPS: os, TXN: [] });
    const ev = (os: Opportunity[], n = 1, g = {}) => srEval(R(tree, 'maturity', { g: { ...GUARD, ...g } }) as never, mk(os, n)).all;
    expect(ev([opp(0, 'maturity', 'in_progress', -3)])[0]).toMatchObject({ st: 'match' });
    expect(ev([opp(0, 'maturity', 'in_progress', -3)])[0]!.ex).toBeTruthy();
    expect(ev([opp(0, 'maturity', 'completed', -3)])[0]!.cool).toBe(true);
    expect(ev([opp(0, 'maturity', 'completed', -40)])[0]!.cool).toBe(false);
    expect(ev([opp(0, 'investment', 'completed', -3)])[0]!.cool).toBe(false);   // another type does not count
    const capped = ev([opp(0, 'campaign', 'completed', -200), opp(1, 'campaign', 'completed', -200)], 2, { cap: 1 });
    expect(capped.map((r) => !!r.def)).toEqual([false, true]);
  });
  it('[STRESS-CAP-11] the daily run applies the cooldown from the signals of earlier runs: the same rule and customer within `cool` days is skipped (Supported; the key of a rule scoped to an entity has the instance as a third part, rule PE-07)', () => {
    const rule = { ...ruleDoc(SCENARIOS.find((s) => s.id === 'SR-06')!, dAdd(0)), status: 'active', id: 'STRESS-RUN' } as SrRule;
    const d = { CUS: [cus(0)], OPPS: [opp(0, 'maturity', 'completed', -200, 10)], TXN: [] };
    const r1 = runDaily({ rules: [rule], d, date: dAdd(0), signals: [] });
    expect([r1.signals.length, r1.opportunities.length]).toEqual([1, 1]);
    const r2 = runDaily({ rules: [rule], d, date: dAdd(5), signals: r1.signals });
    expect([r2.signals.length, r2.skippedCooldown.length]).toEqual([0, 1]);
    expect(runDaily({ rules: [rule], d, date: dAdd(0), signals: [] })).toEqual(r1);   // deterministic: same input, same output
  });
  it('[STRESS-CAP-12] the evaluator is pure and repeatable (same data, same result apart from the measured time) (Supported)', () => {
    const d = { CUS: [cus(0), cus(1)], OPPS: [opp(0, 'maturity', 'completed', -200, 9), opp(1, 'campaign', 'completed', -200)], TXN: [] }, tree = gp('and', lf('maturity_days', 'btw', '0', '14'));
    const a = srEval(R(tree) as never, d), b = srEval(R(tree) as never, d);
    expect({ ...a, ms: 0 }).toEqual({ ...b, ms: 0 });
  });
});

describe('engine capabilities: scope, import, exported configurations', () => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
  it('[STRESS-CAP-13] the only way to bring a computed or event-based fact from a client system into Kora today is the external signal: one event code -> one signal, with at most ONE number (`n`) (Partially supported; evidence for "derived features")', () => {
    expect(['maturity', 'retention', 'inactivity', 'investment', 'campaign'].map((t) => xsFactKey(t as never))).toEqual(['maturity_days', 'aum_drop_pct', 'days_since_txn', 'idle_days', null]);
  });
  it('[STRESS-CAP-14] there is no import path for rules in the app (no file input, no FileReader, no JSON.parse of an uploaded rule); rules come from the seed or the editor (Unsupported: import)', () => {
    const src = walk('src').filter((p) => /\.(ts|tsx)$/.test(p)).filter((p) => /rules|features\/rules/.test(p)).map((p) => readFileSync(p, 'utf8')).join('\n');
    expect(src).not.toMatch(/FileReader|type=["']file["']|showOpenFilePicker/);
  });
  it('[STRESS-CAP-15] the 15 exported configurations are drafts in the stored rule shape, marked stress-test; the 6 representable ones are accepted by the migration and pass the full publish validation; the 9 blocked ones are empty placeholders that the validation refuses (empty group, no condition): filter them out with stress.blocked before any manual import', () => {
    const docs = SCENARIOS.map((s) => ruleDoc(s, '2026-10-03'));
    expect(docs.length).toBe(15);
    docs.forEach((r) => { expect(r.status).toBe('draft'); expect(r.tags).toContain('stress-test'); expect(() => srMig(JSON.parse(JSON.stringify(r)))).not.toThrow(); });
    const blocked = (r: SrRule): boolean => (r as unknown as { stress: { blocked: boolean } }).stress.blocked, ok = docs.filter((r) => !blocked(r)), bad = docs.filter(blocked);
    expect([ok.length, bad.length]).toEqual([6, 9]);
    ok.forEach((r) => expect(Object.keys(srErr(r as never, true, r.id, [], undefined, undefined)), r.id).toEqual([]));
    bad.forEach((r) => { expect(Object.keys(srErr(r as never, false, r.id, [], undefined, undefined)), r.id + ' draft').toEqual(['grp']); expect(srErr(r as never, true, r.id, [], undefined, undefined).conds, r.id).toBe('sr.v.noc'); });
  });
  it('[STRESS-CAP-16] tests/fixtures/stress/rules.json equals what the harness builds (regenerate with STRESS_WRITE=1 npx vitest run tests/unit/rules/stress/capabilities.stress.test.ts)', async () => {
    const fs = await import('node:fs'), docs = SCENARIOS.map((s) => ruleDoc(s, '2026-10-03')), json = JSON.stringify(docs, null, 2) + '\n';
    if (process.env.STRESS_WRITE === '1') fs.writeFileSync('tests/fixtures/stress/rules.json', json);
    expect(fs.readFileSync('tests/fixtures/stress/rules.json', 'utf8')).toBe(json);
  });
});
