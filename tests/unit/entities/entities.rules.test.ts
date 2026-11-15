// Rule guards: goal and insurance entities, the foundation of P6c stage 1 (ids: docs/design-system/rules-register.md, section EN). Pure domain; no screen, no evaluator change.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { TODAY } from '../../../src/domain/data/dates';
import { setToday } from '../../../src/domain/time';
import { intDefault, type IntState } from '../../../src/domain/integration/status';
import { getInt, resetInt, setInt } from '../../../src/domain/integration/store';
import { roleHas } from '../../../src/domain/roles/access';
import { SR_FIELDS, SR_PRESETS, runDaily, srEval, srSeed } from '../../../src/domain/rules';
import {
  ENT_DEMO_CUSTOMERS, ENT_DEMO_CUSTOMERS_R, ENT_DEMO_TAGS, ENT_FEATURES, ENT_KEY, ENT_PERM, ENT_SCHEMA, ENT_SOURCE, L, applyEntPack, entDemo, entFeaturesOf, entMigrate, entPackRecovered, entSetPack, getEntPack, makeEntityRepo, resetEntPack,
  writeEntRaw, holdingGoal, instructionHolding, policyCases, portfolioBenchmark, portfolioGoal,
  type EntData, type EntKind, type EntSource, type Goal, type HoldingX, type InsurancePolicy, type Portfolio, type RecurringInstruction, type Res, type ServiceCase,
} from '../../../src/domain/entities';
import type { LogArgs } from '../../../src/domain/log/store';

const T0 = '2026-10-03', D = createSeed(), demo = (cus = [...ENT_DEMO_CUSTOMERS, ...ENT_DEMO_CUSTOMERS_R].map((id) => ({ id })), today = T0) => entDemo(cus, today);
const off = (days: number, d = T0): string => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + days); return x.toISOString().slice(0, 10); };
const val = (r: { ok: boolean; v?: unknown; why?: string }): unknown => (r.ok ? r.v : 'NA:' + r.why);
const feat = (kind: EntKind, e: unknown, d: Partial<EntData> = {}, extra: { today?: string; cash?: Res<number> } = {}) => Object.fromEntries(Object.entries(entFeaturesOf(kind, e, { d: { ...demo(), ...d }, today: extra.today ?? T0, ...extra })).map(([k, v]) => [k, val(v)]));
const goal = (o: Partial<Goal> = {}): Goal => ({ id: 'GL-9', cid: 'CUS-0001', name: 'x', kind: 'other', targetAmount: 1, targetDate: off(500), startDate: off(-500), status: 'active', fundedAmount: 0.5, ...o });
const pf = (o: Partial<Portfolio> = {}): Portfolio => ({ id: 'PF-9', cid: 'CUS-0001', goalLink: L.none, benchmarkLink: L.id('BM-0001'), value: 1, ret30: 0, ret90: 1, risk: 3, alloc: { equity: 50, fixedIncome: 30, cash: 10, other: 10 }, snaps: [], policyLimitEquityPct: 60, cashReserveMinimum: null, riskProfileValidUntil: null, ...o });
const hx = (o: Partial<HoldingX> = {}): HoldingX => ({ id: 'HX-9', cid: 'CUS-0001', productCode: 'TD', goalLink: L.id('GL-0001'), maturityDate: off(10), maturityAmount: 0.4, instruction: 'none', assetClass: 'deposit', return30dPct: null, ...o });
const ri = (o: Partial<RecurringInstruction> = {}): RecurringInstruction => ({ id: 'RI-9', cid: 'CUS-0001', productCode: 'MF', holdingLink: L.none, installment: 1, schedule: { freq: 'monthly', day: 5 }, status: 'active', history: [], ...o });
const pl = (o: Partial<InsurancePolicy> = {}): InsurancePolicy => ({ id: 'PL-9', cid: 'CUS-0001', kind: 'life', type: 'life', status: 'active', startDate: off(-300), endDate: off(20), renewal: 'none', replacementPolicyId: null, caseSync: true, ...o });
const sc = (o: Partial<ServiceCase> = {}): ServiceCase => ({ id: 'SC-9', cid: 'CUS-0001', policyLink: L.none, type: 'complaint', channel: 'phone', category: 'billing', status: 'open', opened: off(-5), resolved: null, slaDays: 5, ...o });
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

beforeEach(() => { localStorage.clear(); });
afterEach(() => { setToday('2026-10-03'); vi.restoreAllMocks(); });

describe('Entities: where the records come from, and what they hold (EN-01)', () => {
  it('[EN-01] the records come only from the adapter the repository is given; Kora has no function that creates, edits or deletes one', () => {
    const mine: EntData = { ...demo(), goals: [goal({ id: 'GL-7777' })] }, src: EntSource = { name: 'client', load: () => mine };
    const r = makeEntityRepo({ on: true, cus: D.CUS, src });
    expect((r.goals('CUS-0001') as { v: Goal[] }).v.map((g) => g.id)).toEqual(['GL-7777']);
    expect(Object.keys(r).filter((k) => /^(create|edit|update|delete|remove|add|save|put|post)/i.test(k))).toEqual([]);
    const names = Object.keys(jsExports()); expect(names.filter((k) => /^(create|edit|update|delete|remove|save)(Goal|Portfolio|Policy|Case|Holding|Instruction|Benchmark)/i.test(k))).toEqual([]);
  });
  it('[EN-01] no personal data and no medical or claim detail: only synthetic ids, status, dates and amounts', () => {
    const all = JSON.stringify(demo()), keys = new Set<string>(); JSON.parse(all, function (k, v) { keys.add(k); return v; });
    expect([...keys].filter((k) => /nik|ktp|phone|mobile|email|address|alamat|ssn|passport|medical|diagnos|illness|disease|claimAmount|claimDetail|beneficiar|doctor|hospital/i.test(k))).toEqual([]);
    expect(all).not.toMatch(/@|\b\d{10,}\b|\+62|https?:/);   // no email, long number, phone prefix or url
    const kinds: Record<string, string[]> = { goals: ['id', 'cid', 'name', 'kind', 'targetAmount', 'targetDate', 'startDate', 'status', 'fundedAmount'], policies: ['id', 'cid', 'kind', 'type', 'status', 'startDate', 'endDate', 'renewal', 'replacementPolicyId', 'caseSync'],   // EN-09 (P6c stage 1b, on purpose): the type of a policy and of a case
      cases: ['id', 'cid', 'policyLink', 'type', 'channel', 'category', 'status', 'opened', 'resolved', 'slaDays'] };
    const d = demo() as unknown as Record<string, Record<string, unknown>[]>; Object.entries(kinds).forEach(([k, ks]) => d[k]!.forEach((x) => expect(Object.keys(x).sort()).toEqual([...ks].sort())));
  });
});
function jsExports(): Record<string, unknown> { return { makeEntityRepo, entDemo, entFeaturesOf, applyEntPack, entSetPack, holdingGoal, instructionHolding, policyCases, portfolioBenchmark, portfolioGoal }; }

describe('Entities: relations with three states (EN-02)', () => {
  const d = demo();
  it('[EN-02] holding -> goal, portfolio -> goal, portfolio -> benchmark and instruction -> holding are established, none or unavailable, and told apart', () => {
    const h = (id: string) => d.holdings.find((x) => x.id === id)!, p = (id: string) => d.portfolios.find((x) => x.id === id)!, i = (id: string) => d.instructions.find((x) => x.id === id)!;
    expect([holdingGoal(h('HX-0001'), d).st, holdingGoal(h('HX-0003'), d).st, holdingGoal(h('HX-0008'), d).st]).toEqual(['established', 'none', 'unavailable']);
    expect((holdingGoal(h('HX-0001'), d) as { to: Goal }).to.id).toBe('GL-0001');
    expect([portfolioGoal(p('PF-0001'), d).st, portfolioGoal(p('PF-0003'), d).st, portfolioGoal(p('PF-0006'), d).st]).toEqual(['established', 'none', 'unavailable']);
    expect([portfolioBenchmark(p('PF-0001'), d).st, portfolioBenchmark(p('PF-0007'), d).st, portfolioBenchmark(p('PF-0004'), d).st]).toEqual(['established', 'none', 'unavailable']);
    expect([instructionHolding(i('RI-0001'), d).st, instructionHolding(i('RI-0003'), d).st, instructionHolding(i('RI-0002'), d).st]).toEqual(['established', 'none', 'unavailable']);
  });
  it('[EN-02] a link to a target that is not there is "unavailable", not "none" and not an error', () => {
    expect(holdingGoal(hx({ goalLink: L.id('GL-NOPE') }), d).st).toBe('unavailable'); expect(portfolioBenchmark(pf({ benchmarkLink: L.id('BM-NOPE') }), d).st).toBe('unavailable');
    expect(instructionHolding(ri({ holdingLink: L.id('HX-NOPE') }), d).st).toBe('unavailable'); expect(portfolioGoal(pf({ goalLink: L.id('GL-NOPE') }), d).st).toBe('unavailable');
  });
  it('[EN-02] policy -> service cases: established with the cases, none when the cases are reported and there is no one, unavailable when they are not reported', () => {
    const p = (id: string) => d.policies.find((x) => x.id === id)!;
    const r = policyCases(p('PL-0001'), d); expect(r.st).toBe('established'); expect((r as { to: ServiceCase[] }).to.map((c) => c.id)).toEqual(['SC-0001', 'SC-0002', 'SC-0003']);
    expect(policyCases(p('PL-0003'), d).st).toBe('none'); expect(policyCases(p('PL-0007'), d).st).toBe('unavailable');
    expect(d.cases.find((c) => c.id === 'SC-0005')!.policyLink.k).toBe('none'); expect(d.cases.find((c) => c.id === 'SC-0007')!.policyLink.k).toBe('unavailable');   // the case side keeps the three states too
  });
});

describe('Entities: derived features never turn missing data into zero (EN-03)', () => {
  it('[EN-03] goal: exact days behind and points behind; fully funded and on schedule are real zeros; an invalid goal is not available, not 0', () => {
    const g = (funded: number, o: Partial<Goal> = {}) => feat('goals', goal({ fundedAmount: funded, ...o }));
    expect(g(0.44)).toMatchObject({ days_behind_schedule: 60, funding_gap_amount: 0.56 }); expect(g(0.35)).toMatchObject({ days_behind_schedule: 150, progress_gap_pts: -15 });   // EN-09 (on purpose): the sign is now actual minus expected: negative when behind (before: +15)
    expect(g(0.5)).toMatchObject({ days_behind_schedule: 0, progress_gap_pts: 0 }); expect(g(0.55)).toMatchObject({ days_behind_schedule: 0, progress_gap_pts: 5 });   // ahead: 0 days, positive points (before: -5)
    expect(g(1)).toMatchObject({ days_behind_schedule: 0, funding_gap_amount: 0, funding_gap_pct: 0 }); expect(g(1.2)).toMatchObject({ days_behind_schedule: 0, funding_gap_amount: 0 });   // fully funded (and over)
    expect(g(0.3)).toMatchObject({ is_active: true, days_to_target: 500, funding_gap_pct: 70 }); expect(g(0.3, { status: 'cancelled' })).toMatchObject({ is_active: false });
    expect(g(0.3, { targetDate: off(-500) })).toMatchObject({ days_behind_schedule: 'NA:invalid', progress_gap_pts: 'NA:invalid', funding_gap_amount: 0.7 });   // the date makes no schedule
    expect(g(0.3, { targetAmount: 0 })).toMatchObject({ funding_gap_amount: 'NA:invalid', funding_gap_pct: 'NA:invalid', days_behind_schedule: 'NA:invalid' });
    expect(g(0.3, { startDate: off(100) })).toMatchObject({ progress_gap_pts: 30, days_behind_schedule: 0 });   // not started yet: 0 % expected, so ahead
  });
  it('[EN-03] portfolio: the history window is exact (a snapshot of 90 days ago, at most 30 days older); no history, no benchmark or no limit is not available; a limit that is met is not exceeded', () => {
    const snaps = (ago: number, risk: number | null = 2, equity: number | null = 40) => [{ date: off(-ago), risk, equity }];
    const f = (ago: number, risk?: number | null, equity?: number | null) => feat('portfolios', pf({ snaps: snaps(ago, risk, equity) }));
    expect(f(90)).toMatchObject({ equity_pct_change_pts_90d: 10, risk_level_change_90d: 1 }); expect(f(120)).toMatchObject({ equity_pct_change_pts_90d: 10 });   // 90 and 120: inside
    expect(f(89)).toMatchObject({ equity_pct_change_pts_90d: 'NA:history', risk_level_change_90d: 'NA:history' }); expect(f(121)).toMatchObject({ equity_pct_change_pts_90d: 'NA:history' });   // 89: too recent; 121: too old
    expect(f(90, null, null)).toMatchObject({ equity_pct_change_pts_90d: 'NA:history', risk_level_change_90d: 'NA:history' }); expect(feat('portfolios', pf())).toMatchObject({ equity_pct_change_pts_90d: 'NA:history' });
    const two = pf({ snaps: [{ date: off(-95), risk: 1, equity: 30 }, { date: off(-100), risk: 5, equity: 10 }] }); expect(feat('portfolios', two)).toMatchObject({ equity_pct_change_pts_90d: 20 });   // the latest one in the window
    expect(feat('portfolios', pf({ risk: null, snaps: snaps(90) }))).toMatchObject({ risk_level_change_90d: 'NA:missing' }); expect(feat('portfolios', pf({ alloc: null }))).toMatchObject({ equity_pct: 'NA:missing', exceeds_policy_limit: 'NA:missing', equity_pct_change_pts_90d: 'NA:missing' });
    expect(feat('portfolios', pf({ policyLimitEquityPct: 50 }))).toMatchObject({ exceeds_policy_limit: false }); expect(feat('portfolios', pf({ policyLimitEquityPct: 49.9 }))).toMatchObject({ exceeds_policy_limit: true }); expect(feat('portfolios', pf({ policyLimitEquityPct: null }))).toMatchObject({ exceeds_policy_limit: 'NA:none' });
    expect(feat('portfolios', pf({ ret90: 0 }))).toMatchObject({ return_vs_benchmark_90d_pts: -1 }); expect(feat('portfolios', pf({ ret90: 1 }))).toMatchObject({ return_vs_benchmark_90d_pts: 0 });   // equal to the benchmark is a real 0
    expect(feat('portfolios', pf({ ret90: null }))).toMatchObject({ return_vs_benchmark_90d_pts: 'NA:missing' }); expect(feat('portfolios', pf({ benchmarkLink: L.none }))).toMatchObject({ return_vs_benchmark_90d_pts: 'NA:none' });
    expect(feat('portfolios', pf({ benchmarkLink: L.na }))).toMatchObject({ return_vs_benchmark_90d_pts: 'NA:link' }); expect(feat('portfolios', pf({ benchmarkLink: L.id('BM-0003') }))).toMatchObject({ return_vs_benchmark_90d_pts: 'NA:missing' });
  });
  it('[EN-03] product holding: days and amount to maturity; the coverage of the goal shortfall; a goal with no shortfall is "zero", an unlinked one "none", an unknown one "link"; an instruction not reported is not "no instruction"', () => {
    expect(feat('holdings', hx({ goalLink: L.id('GL-0001') }))).toMatchObject({ days_to_maturity: 10, maturity_amount: 0.4, has_valid_instruction: false });
    expect(feat('holdings', hx({ goalLink: L.id('GL-0001'), maturityAmount: 0.63 }))).toMatchObject({ coverage_of_goal_gap_pct: 30 });   // 0.63 / 2.1 = 30 %
    expect(feat('holdings', hx({ goalLink: L.id('GL-0003') }))).toMatchObject({ coverage_of_goal_gap_pct: 'NA:zero' }); expect(feat('holdings', hx({ goalLink: L.none }))).toMatchObject({ coverage_of_goal_gap_pct: 'NA:none' });
    expect(feat('holdings', hx({ goalLink: L.na }))).toMatchObject({ coverage_of_goal_gap_pct: 'NA:link' }); expect(feat('holdings', hx({ goalLink: L.id('GL-NOPE') }))).toMatchObject({ coverage_of_goal_gap_pct: 'NA:link' });
    expect(feat('holdings', hx({ maturityAmount: null }))).toMatchObject({ maturity_amount: 'NA:missing', coverage_of_goal_gap_pct: 'NA:missing' });
    expect(feat('holdings', hx({ maturityDate: null, maturityAmount: null, instruction: null }))).toMatchObject({ days_to_maturity: 'NA:none', maturity_amount: 'NA:none', has_valid_instruction: 'NA:none' });
    expect(feat('holdings', hx({ instruction: null }))).toMatchObject({ has_valid_instruction: 'NA:missing' }); expect(['reinvest', 'redeem', 'none'].map((i) => val({ ok: true, v: feat('holdings', hx({ instruction: i as never })).has_valid_instruction }))).toEqual([true, true, false]);
    expect(feat('holdings', hx({ maturityDate: off(0) }))).toMatchObject({ days_to_maturity: 0 }); expect(feat('holdings', hx({ maturityDate: off(-3) }))).toMatchObject({ days_to_maturity: -3 });
  });
  it('[EN-03] recurring instruction: failures in a row from the latest execution; an empty history is not available, a history that ends well is a real 0; the cash comes from the customer and its absence is not "cash enough"', () => {
    const ex = (...a: [number, boolean][]) => a.map(([ago, ok]) => ({ date: off(-ago), ok }));
    const f = (o: Partial<RecurringInstruction>, cash?: Res<number>) => feat('instructions', ri(o), {}, { cash });
    expect(f({ history: ex([30, false], [60, true], [2, false]) })).toMatchObject({ consecutive_failed_executions: 2 });   // unsorted input
    expect(f({ history: ex([60, false], [30, true]) })).toMatchObject({ consecutive_failed_executions: 0 }); expect(f({ history: ex([30, false]) })).toMatchObject({ consecutive_failed_executions: 1 });
    expect(f({ history: [] })).toMatchObject({ consecutive_failed_executions: 'NA:history' });
    expect(f({ installment: 1 }, { ok: true, v: 0.99 })).toMatchObject({ cash_below_next_installment: true, next_installment_amount: 1 }); expect(f({ installment: 1 }, { ok: true, v: 1 })).toMatchObject({ cash_below_next_installment: false });
    expect(f({ installment: 1 }, { ok: true, v: 0 })).toMatchObject({ cash_below_next_installment: true });   // a real 0 cash
    expect(f({ installment: 1 })).toMatchObject({ cash_below_next_installment: 'NA:cash' }); expect(f({ installment: 1 }, { ok: false, why: 'source' })).toMatchObject({ cash_below_next_installment: 'NA:source', consecutive_failed_executions: 'NA:history' });
    expect(f({ status: 'paused', history: ex([30, false]) }, { ok: true, v: 0 })).toMatchObject({ next_installment_amount: 'NA:inactive', cash_below_next_installment: 'NA:inactive', consecutive_failed_executions: 1 });
  });
  it('[EN-03] policy: days to expiry; the renewal is confirmed by its status or by an active replacement, "processing" is not confirmed, an unreported renewal is not "no renewal"', () => {
    const base = demo(), withP = (p: InsurancePolicy[]) => ({ policies: [...base.policies, ...p] });
    expect(feat('policies', pl({ endDate: off(30) }))).toMatchObject({ days_to_expiry: 30, renewal_confirmed: false }); expect(feat('policies', pl({ endDate: off(0) }))).toMatchObject({ days_to_expiry: 0 }); expect(feat('policies', pl({ endDate: off(-5) }))).toMatchObject({ days_to_expiry: -5 });
    expect(feat('policies', pl({ renewal: 'confirmed' }))).toMatchObject({ renewal_confirmed: true }); expect(feat('policies', pl({ renewal: 'processing' }))).toMatchObject({ renewal_confirmed: false }); expect(feat('policies', pl({ renewal: null }))).toMatchObject({ renewal_confirmed: 'NA:missing' });
    const rep = pl({ id: 'PL-8', status: 'active' }), off2 = pl({ id: 'PL-8', status: 'cancelled' });
    expect(feat('policies', pl({ renewal: 'none', replacementPolicyId: 'PL-8' }), withP([rep]))).toMatchObject({ renewal_confirmed: true }); expect(feat('policies', pl({ renewal: 'none', replacementPolicyId: 'PL-8' }), withP([off2]))).toMatchObject({ renewal_confirmed: false });
    expect(feat('policies', pl({ renewal: null, replacementPolicyId: 'PL-8' }), withP([rep]))).toMatchObject({ renewal_confirmed: true }); expect(feat('policies', pl({ renewal: null, replacementPolicyId: 'PL-NOPE' }))).toMatchObject({ renewal_confirmed: 'NA:missing' });
  });
  it('[EN-03] service case: age, unresolved, and the SLA breach (older than the SLA, an SLA of exactly the age is met); no SLA is not available, not "not breached"; a closed case without a date is not available', () => {
    expect(feat('cases', sc({ opened: off(-6), slaDays: 5 }))).toMatchObject({ age_days: 6, is_unresolved: true, sla_breached: true }); expect(feat('cases', sc({ opened: off(-5), slaDays: 5 }))).toMatchObject({ sla_breached: false });
    expect(feat('cases', sc({ opened: off(-4), slaDays: 5 }))).toMatchObject({ sla_breached: false }); expect(feat('cases', sc({ opened: off(0), slaDays: 0 }))).toMatchObject({ age_days: 0, sla_breached: false });   // a real age 0
    expect(feat('cases', sc({ slaDays: null }))).toMatchObject({ age_days: 5, sla_breached: 'NA:sla' });
    expect(feat('cases', sc({ status: 'resolved', opened: off(-20), resolved: off(-12), slaDays: 7 }))).toMatchObject({ age_days: 8, is_unresolved: false, sla_breached: true });   // the age of a closed case is how long it took
    expect(feat('cases', sc({ status: 'closed', resolved: null }))).toMatchObject({ age_days: 'NA:missing', sla_breached: 'NA:missing', is_unresolved: false }); expect(feat('cases', sc({ status: 'in_progress' }))).toMatchObject({ is_unresolved: true });
  });
  it('[EN-03] the features follow the live demo date (never Date.now), give the same answer twice and change nothing in place', () => {
    const d = demo(), snap = JSON.stringify(d), p = d.policies[0]!;
    vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('Date.now must not be used'); });
    const a = JSON.stringify(entFeaturesOf('policies', p, { d })), b = JSON.stringify(entFeaturesOf('policies', p, { d })); expect(a).toBe(b); expect(JSON.stringify(d)).toBe(snap);
    expect(JSON.parse(a).days_to_expiry).toEqual({ ok: true, v: 20 }); setToday('2026-10-10'); expect(JSON.parse(JSON.stringify(entFeaturesOf('policies', p, { d }))).days_to_expiry).toEqual({ ok: true, v: 13 });   // the live TODAY, seven days on
    expect(TODAY).toBe('2026-10-10');
  });
  it('[EN-03] on the demo data every feature has a value or a cause (the list of the demo values the report shows)', () => {
    const r = makeEntityRepo({ on: true, cus: D.CUS, opps: D.OPPS, today: T0 }), d = (r.data() as { v: EntData }).v, kinds: EntKind[] = ['goals', 'portfolios', 'holdings', 'instructions', 'policies', 'cases'];
    kinds.forEach((k) => (d[k] as { id: string }[]).forEach((e) => { const f = (r.features(k, e.id) as unknown as { v: Record<string, { ok: boolean }> }).v; expect(Object.keys(f).length, e.id).toBe(ENT_FEATURES.filter((x) => x.entity === k).length); }));
    const v = (k: EntKind, id: string, n: string) => val((r.features(k, id) as unknown as { v: Record<string, never> }).v[n]!);
    expect([v('goals', 'GL-0001', 'days_behind_schedule'), v('goals', 'GL-0001', 'funding_gap_amount'), v('portfolios', 'PF-0001', 'return_vs_benchmark_90d_pts'), v('portfolios', 'PF-0001', 'equity_pct_change_pts_90d'), v('holdings', 'HX-0004', 'coverage_of_goal_gap_pct'),
      v('instructions', 'RI-0001', 'consecutive_failed_executions'), v('instructions', 'RI-0001', 'cash_below_next_installment'), v('policies', 'PL-0001', 'days_to_expiry'), v('cases', 'SC-0001', 'sla_breached')]).toEqual([200, 2.1, -6, 20, 50, 2, true, 20, true]);
  });
});

describe('Entities: the pack is off by default and nothing else changes (EN-04)', () => {
  it('[EN-04] with the pack off every access says "not available" with the cause `off`; the pack is off in a clean browser', () => {
    expect(getEntPack()).toBe(false);
    const r = makeEntityRepo({ on: false, cus: D.CUS, opps: D.OPPS }), no = { ok: false, why: 'off' };
    const kinds: EntKind[] = ['goals', 'portfolios', 'benchmarks', 'holdings', 'instructions', 'policies', 'cases'];
    kinds.forEach((k) => expect(r.avail(k)).toEqual(no)); expect(r.data()).toEqual(no);
    [r.goals('CUS-0001'), r.portfolios('CUS-0001'), r.holdings('CUS-0001'), r.instructions('CUS-0001'), r.policies('CUS-0001'), r.cases('CUS-0001'), r.benchmarks(), r.features('goals', 'GL-0001'), r.features('policies', 'PL-0001')].forEach((x) => expect(x).toEqual(no));
    const d = demo(); [r.rel.holdingGoal(d.holdings[0]!), r.rel.portfolioGoal(d.portfolios[0]!), r.rel.portfolioBenchmark(d.portfolios[0]!), r.rel.instructionHolding(d.instructions[0]!), r.rel.policyCases(d.policies[0]!)].forEach((x) => expect(x).toEqual({ st: 'unavailable' }));
  });
  it('[EN-04] nothing in the application reads the entities in this stage: only the entity module and the reset of the integration store refer to it', () => {
    const users = walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.startsWith(join('src', 'domain', 'entities')) && !f.startsWith(join('src', 'domain', 'features'))).filter((f) => /from '[^']*entities\//.test(readFileSync(f, 'utf8')));   // P6b (on purpose): src/domain/features/ is the one layer that reads the entities for the rule engine
    expect(users).toEqual([join('src', 'domain', 'integration', 'store.ts')]);
  });
  it('[EN-04] the initial state is identical even with the pack ON: srEval and the daily run of 10 rules x 60 customers x 3 presets x 3 source states equal the recorded result (DQ-07)', () => {
    expect(applyEntPack(true, { allowed: true }).ok).toBe(true); expect(getEntPack()).toBe(true);
    const rules = srSeed(), out: Record<string, unknown> = {}, before = JSON.parse(readFileSync('tests/fixtures/dq/seed-eval-before.json', 'utf8')) as Record<string, unknown>;
    for (const withInt of ['noint', 'int', 'intdown']) {
      const I = intDefault(); if (withInt === 'intdown') I.src['CRM'] = { ...(I.src['CRM'] as object), conn: 'disconnected', last: null } as never;
      const d = withInt === 'noint' ? { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN } : { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN, INT: I };
      for (const pre of SR_PRESETS) for (const r of rules) {
        const ev = srEval(r, d, { preset: pre });
        out[`${withInt}|${pre}|${r.id}`] = { m: ev.matched, n: ev.nomatch, ne: ev.ne, st: ev.neStale, mi: ev.neMiss, flood: ev.flood, srcs: ev.srcs ?? null, rows: ev.all.map((x) => [x.c.id, x.st, x.why, x.ex?.id ?? null, !!x.cool, !!x.def, x.age]) };
      }
      for (const pre of SR_PRESETS) {
        const live = rules.map((r) => ({ ...r, status: r.status === 'active' || r.id === 'SRL-009' ? 'active' : r.status }));
        const o = runDaily({ rules: live as never, d, date: '2026-10-03', signals: [], preset: pre }); out[`${withInt}|run|${pre}`] = JSON.parse(JSON.stringify({ ...o, runSummary: o.runSummary }));
      }
    }
    expect(Object.keys(out).length).toBe(99); expect(JSON.parse(JSON.stringify(out))).toEqual(before);
  });
});

describe('Entities: availability follows the source status of P4 (EN-05)', () => {
  const st = (name: string, p: object): IntState => { const s = intDefault(); s.src[name] = { ...(s.src[name] as object), ...p } as never; return s; };
  const repo = (int?: IntState, today = T0) => makeEntityRepo({ on: true, cus: D.CUS, opps: D.OPPS, int, today });
  it('[EN-05] the sources of the entities: WMS for goal, portfolio, benchmark, holding and instruction; CRM for the case; the policy reads the optional source Insurance System (P6c stage 3, UI-09; it had no status before)', () => {
    expect(ENT_SOURCE).toEqual({ goals: 'WMS', portfolios: 'WMS', benchmarks: 'WMS', holdings: 'WMS', instructions: 'WMS', policies: 'Insurance System', cases: 'CRM' });   // on purpose, P6c stage 3 (EN-05, UI-09): the policy had no source (null)
  });
  it('[EN-05] a source that is down (cause `source`) or older than its limit (cause `stale`) makes its entities not available; the others stay; without a status everything is available', () => {
    expect(repo().goals('CUS-0001').ok).toBe(true); expect(repo(intDefault()).goals('CUS-0001').ok).toBe(true);
    const wmsDown = repo(st('WMS', { conn: 'disconnected' })), crmDown = repo(st('CRM', { conn: 'disconnected' }));
    expect([wmsDown.goals('CUS-0001'), wmsDown.portfolios('CUS-0001'), wmsDown.benchmarks(), wmsDown.holdings('CUS-0001'), wmsDown.instructions('CUS-0001')].map((x) => val(x as never))).toEqual(Array(5).fill('NA:source'));
    expect([wmsDown.cases('CUS-0001').ok, wmsDown.policies('CUS-0001').ok]).toEqual([true, true]); expect(val(crmDown.cases('CUS-0001') as never)).toBe('NA:source'); expect([crmDown.goals('CUS-0001').ok, crmDown.policies('CUS-0001').ok]).toEqual([true, true]);
    const insDown = repo(st('Insurance System', { conn: 'disconnected' })); expect(val(insDown.policies('CUS-0001') as never)).toBe('NA:source'); expect([insDown.goals('CUS-0001').ok, insDown.cases('CUS-0001').ok]).toEqual([true, true]);   // P6c stage 3 (UI-09)
    expect(val(repo(intDefault(), off(4)).policies('CUS-0001') as never)).toBe('NA:stale');   // the default of the optional source ages like the others
    expect(val(repo(intDefault(), off(2)).goals('CUS-0001') as never)).toBe('NA:stale');   // WMS is 3 days old two days on (limit 2)
    expect(val(repo(st('CRM', { last: null })).cases('CUS-0001') as never)).toBe('NA:source');   // never loaded = missing
    expect(val(repo(st('WMS', { conn: 'disconnected' })).features('goals', 'GL-0001') as never)).toBe('NA:source');
  });
  it('[EN-05] the cash of an instruction feature reads Core Banking: down gives `source`, old gives `stale`, and the other features of the instruction are still there', () => {
    const f = (r: ReturnType<typeof repo>) => (r.features('instructions', 'RI-0001') as unknown as { v: Record<string, never> }).v;
    expect(val(f(repo()).cash_below_next_installment)).toBe(true); expect(val(f(repo(st('Core Banking', { conn: 'disconnected' }))).cash_below_next_installment)).toBe('NA:source'); expect(val(f(repo(st('Core Banking', { conn: 'disconnected' }))).consecutive_failed_executions)).toBe(2);
    expect(val(f(repo(st('Core Banking', { thr: 1, last: off(-5) }))).cash_below_next_installment)).toBe('NA:stale');
    expect(val((makeEntityRepo({ on: true, cus: D.CUS }).features('instructions', 'RI-0001') as unknown as { v: Record<string, never> }).v.cash_below_next_installment)).toBe('NA:cash');   // no portfolio data to read the cash from
  });
  it('[EN-05] no source row is added: the five sources of P4 are unchanged', () => { expect(Object.keys(intDefault().src)).toEqual(['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master']); });
});

describe('Entities: the activation command (EN-06)', () => {
  const adm = roleHas('adm', ENT_PERM), rm = roleHas('rm', ENT_PERM);
  it('[EN-06] the permission is the administrator\'s: refused without it (nothing changes, nothing is logged, the host is told); allowed with it', () => {
    expect([adm, rm]).toEqual([true, false]);
    const log: LogArgs[] = []; let denied = 0;
    expect(applyEntPack(true, { allowed: rm, write: (a) => log.push(a), denied: () => { denied++; } })).toMatchObject({ ok: false, kind: 'denied', saved: false });
    expect([getEntPack(), log.length, denied, localStorage.getItem('kora.react.' + ENT_KEY)]).toEqual([false, 0, 1, null]);
    expect(entSetPack(false, true, false)).toEqual({ ok: false, kind: 'denied', on: false }); expect(entSetPack(false, true, true)).toEqual({ ok: true, kind: 'ok', on: true }); expect(entSetPack(true, true, true)).toEqual({ ok: false, kind: 'nothing', on: true });
  });
  it('[EN-06] a change is stored under its own key with its schema version and writes one audit entry; asking for the same state writes nothing', () => {
    const log: LogArgs[] = [], w = (a: LogArgs) => log.push(a);
    expect(applyEntPack(true, { allowed: true, write: w, who: 'Fikri Ramadhan' })).toMatchObject({ ok: true, on: true, saved: true });
    expect(JSON.parse(localStorage.getItem('kora.react.integration.entities')!)).toEqual({ v: ENT_SCHEMA, on: true }); expect(getEntPack()).toBe(true);
    expect(log).toEqual([{ cat: 'cfg', a: 'srentpack', o: { t: 'sr', id: '' }, m: { s: 'on' }, d: [['pack', 'off', 'on']], ok: true, who: 'Fikri Ramadhan' }]);
    expect(applyEntPack(true, { allowed: true, write: w })).toMatchObject({ ok: false, kind: 'nothing' }); expect(log.length).toBe(1);
    applyEntPack(false, { allowed: true, write: w }); expect([getEntPack(), log.length, (log[1]!.d as string[][])[0]]).toEqual([false, 2, ['pack', 'on', 'off']]);
    expect(localStorage.getItem('kora.react.integration')).toBeNull();   // the source status of P4 (DI-08, schema 1) is not touched
  });
  it('[EN-06] a browser that refuses to store changes nothing and writes no log', () => {
    const log: LogArgs[] = []; vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    expect(applyEntPack(true, { allowed: true, write: (a) => log.push(a) })).toMatchObject({ ok: false, saved: false, on: false }); expect(log.length).toBe(0);
  });
  it('[EN-06] migration: a damaged or other-version value gives OFF with the `recovered` signal; nothing stored is OFF without it; a valid value is read back', () => {
    for (const bad of [[], 'x', 1, { v: 2, on: true }, { v: 1 }, { v: 1, on: 'yes' }, { on: true }]) expect(entMigrate(bad), JSON.stringify(bad)).toEqual({ on: false, recovered: true });
    expect(entMigrate(null)).toEqual({ on: false, recovered: false }); expect(entMigrate({ v: 1, on: true })).toEqual({ on: true, recovered: false });
    localStorage.setItem('kora.react.' + ENT_KEY, '{not json'); expect([getEntPack(), entPackRecovered()]).toEqual([false, true]);
    writeEntRaw({ v: 1, on: 'yes' }); expect([getEntPack(), entPackRecovered()]).toEqual([false, true]); writeEntRaw({ v: 1, on: true }); expect([getEntPack(), entPackRecovered()]).toEqual([true, false]);
    resetEntPack(); expect([getEntPack(), entPackRecovered()]).toEqual([false, false]);
  });
  it('[EN-06] Reset demo data (the reset of the integration store) deactivates the pack; the demo records are not stored', () => {
    applyEntPack(true, { allowed: true }); setInt(intDefault()); expect(getEntPack()).toBe(true);
    const keys = Object.keys(localStorage); expect(keys.filter((k) => /goal|portfolio|policy|case|benchmark|holding|instruction/i.test(k))).toEqual([]);
    resetInt(); expect([getEntPack(), localStorage.getItem('kora.react.' + ENT_KEY), getInt()]).toEqual([false, null, intDefault()]);
  });
});

describe('Entities: the demo records (EN-07)', () => {
  const SR = new Set(Array.from({ length: 15 }, (_, i) => 'SR-' + String(i + 1).padStart(2, '0')));
  it('[EN-07] deterministic and pure: the same date gives identical records, the input is not changed, no random value, no clock', () => {
    vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('no clock'); }); vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('no random'); });
    const cus = D.CUS.map((c) => ({ id: c.id })), snap = JSON.stringify(cus), a = JSON.stringify(entDemo(cus, T0)), b = JSON.stringify(entDemo(cus, T0));
    expect(a).toBe(b); expect(JSON.stringify(cus)).toBe(snap); expect(a).not.toBe(JSON.stringify(entDemo(cus, off(1))));
    const all = createSeed(), before = JSON.stringify(all); entDemo(all.CUS, T0); makeEntityRepo({ on: true, cus: all.CUS, opps: all.OPPS }).data(); expect(JSON.stringify(all)).toBe(before);   // customers, products, transactions: untouched
  });
  it('[EN-07] 8 existing customers only, patterned synthetic ids; a customer that is not there has no record; the records age with the demo date (every date moves with it)', () => {
    const d = demo(), cids = new Set([...ENT_DEMO_CUSTOMERS, ...ENT_DEMO_CUSTOMERS_R]); expect(ENT_DEMO_CUSTOMERS.length).toBe(8);   // the SR records use the first 8; the R records of EN-10 use the 11 after them expect(ENT_DEMO_CUSTOMERS.every((c) => D.CUS.some((x) => x.id === c))).toBe(true);
    const pat: [keyof EntData, RegExp][] = [['goals', /^GL-\d{4}$/], ['portfolios', /^PF-\d{4}$/], ['benchmarks', /^BM-\d{4}$/], ['holdings', /^HX-\d{4}$/], ['instructions', /^RI-\d{4}$/], ['policies', /^PL-\d{4}$/], ['cases', /^SC-\d{4}$/]];
    pat.forEach(([k, re]) => (d[k] as { id: string }[]).forEach((x) => expect(x.id).toMatch(re))); (['goals', 'portfolios', 'holdings', 'instructions', 'policies', 'cases'] as const).forEach((k) => (d[k] as { cid: string }[]).forEach((x) => expect(cids.has(x.cid)).toBe(true)));
    const sr = demo(ENT_DEMO_CUSTOMERS.map((id) => ({ id }))), nSr = (a: { id: string }[]) => a.filter((x) => Number(x.id.slice(3)) < 100).length;
    expect(nSr(d.goals)).toBe(sr.goals.length); expect(sr.goals.every((x) => ENT_DEMO_CUSTOMERS.includes(x.cid))).toBe(true);   // with only the first 8 customers there is no R record
    const few = entDemo([{ id: 'CUS-0001' }], T0); expect(new Set([...few.goals, ...few.portfolios, ...few.holdings, ...few.instructions, ...few.policies, ...few.cases].map((x) => x.cid))).toEqual(new Set(['CUS-0001'])); expect(entDemo([], T0).goals).toEqual([]);
    const next = JSON.stringify(entDemo(D.CUS, off(1))), shifted = JSON.stringify(entDemo(D.CUS, T0)).replace(/\d{4}-\d{2}-\d{2}/g, (m) => off(1, m)); expect(next).toBe(shifted);
  });
  it('[EN-07] every record has test metadata that names SR scenarios, and every scenario with entities (SR-02 to SR-11, SR-14, SR-15) is named by at least one record', () => {
    const d = demo(), ids = [...d.goals, ...d.portfolios, ...d.benchmarks, ...d.holdings, ...d.instructions, ...d.policies, ...d.cases].map((x) => x.id);
    expect(ids.filter((i) => !ENT_DEMO_TAGS[i] || !ENT_DEMO_TAGS[i]!.length)).toEqual([]); expect(Object.keys(ENT_DEMO_TAGS).filter((i) => !ids.includes(i))).toEqual([]);
    const named = new Set(Object.values(ENT_DEMO_TAGS).flat()); named.forEach((s) => expect(SR.has(s) || /^R(0[1-9]|1\d|20)$/.test(s), s).toBe(true));   // EN-10: the R tags next to the SR tags
    ['SR-02', 'SR-03', 'SR-06', 'SR-07', 'SR-08', 'SR-09', 'SR-10', 'SR-11', 'SR-14', 'SR-15'].forEach((s) => expect(named.has(s), s).toBe(true));
  });
  it('[EN-07] the set covers the cases of the design: goals, portfolios, maturities, instructions, policies, cases and history (the values come from the features, not from the labels)', () => {
    const r = makeEntityRepo({ on: true, cus: D.CUS, opps: D.OPPS, today: T0 }), d = (r.data() as { v: EntData }).v, f = (k: EntKind, id: string, n: string) => val((r.features(k, id) as unknown as { v: Record<string, never> }).v[n]!);
    // goals: behind schedule, on schedule, fully funded, cancelled, boundary; a customer with several goals of which one qualifies
    expect([f('goals', 'GL-0001', 'days_behind_schedule'), f('goals', 'GL-0002', 'days_behind_schedule'), f('goals', 'GL-0003', 'funding_gap_amount'), f('goals', 'GL-0004', 'is_active'), f('goals', 'GL-0005', 'progress_gap_pts'), f('goals', 'GL-0006', 'days_behind_schedule')]).toEqual([200, 0, 0, false, -15, 60]);   // EN-09 (on purpose): -15, was +15
    const c1 = d.goals.filter((g) => g.cid === 'CUS-0001'); expect(c1.length).toBe(2); expect(c1.filter((g) => (f('goals', g.id, 'days_behind_schedule') as number) >= 60).map((g) => g.id)).toEqual(['GL-0001']);
    // portfolios: below and above the benchmark, no benchmark, benchmark data missing, short history, enough history
    expect([f('portfolios', 'PF-0001', 'return_vs_benchmark_90d_pts'), f('portfolios', 'PF-0002', 'return_vs_benchmark_90d_pts'), f('portfolios', 'PF-0007', 'return_vs_benchmark_90d_pts'), f('portfolios', 'PF-0004', 'return_vs_benchmark_90d_pts'), f('portfolios', 'PF-0005', 'return_vs_benchmark_90d_pts'), f('portfolios', 'PF-0007', 'equity_pct_change_pts_90d'), f('portfolios', 'PF-0001', 'equity_pct_change_pts_90d')])
      .toEqual([-6, 1, 'NA:none', 'NA:link', 'NA:missing', 'NA:history', 20]);
    // maturities: linked to a goal, to another goal, not linked, linked to a fully funded goal, with and without a valid instruction
    expect([f('holdings', 'HX-0001', 'coverage_of_goal_gap_pct'), f('holdings', 'HX-0002', 'coverage_of_goal_gap_pct'), f('holdings', 'HX-0003', 'coverage_of_goal_gap_pct'), f('holdings', 'HX-0007', 'coverage_of_goal_gap_pct'), f('holdings', 'HX-0004', 'has_valid_instruction'), f('holdings', 'HX-0006', 'has_valid_instruction')]).toEqual([expect.closeTo(38.0952, 3), 40, 'NA:none', 'NA:zero', true, 'NA:missing']);
    expect(new Set(d.holdings.filter((h) => h.cid === 'CUS-0001' && h.maturityDate).map((h) => h.goalLink.k + ':' + ((h.goalLink as { id?: string }).id ?? ''))).size).toBe(3);   // one customer: two different goals and one no goal
    // recurring instructions: 0, 1, 2 failures in a row, paused, no history
    expect(['RI-0007', 'RI-0002', 'RI-0001', 'RI-0005', 'RI-0006'].map((i) => f('instructions', i, 'consecutive_failed_executions'))).toEqual([0, 1, 2, 2, 'NA:history']); expect(d.instructions.find((x) => x.id === 'RI-0005')!.status).toBe('paused');
    // policies: ending in less than 30 days with and without a confirmed renewal, on the boundary, far, replaced
    expect(['PL-0001', 'PL-0002', 'PL-0004', 'PL-0003', 'PL-0005'].map((i) => [f('policies', i, 'days_to_expiry'), f('policies', i, 'renewal_confirmed')])).toEqual([[20, false], [20, true], [30, false], [60, false], [10, true]]);
    // cases: open a long time, resolved, without a policy, with and without an SLA
    expect(['SC-0001', 'SC-0004', 'SC-0005', 'SC-0006', 'SC-0008'].map((i) => [f('cases', i, 'age_days'), f('cases', i, 'is_unresolved'), f('cases', i, 'sla_breached')])).toEqual([[10, true, true], [8, false, true], [9, true, true], [7, true, 'NA:sla'], [6, true, false]]);
    expect(new Set(d.cases.filter((c) => c.policyLink.k === 'id' && c.cid === 'CUS-0001').map((c) => c.channel)).size).toBe(3);   // several channels, same policy
  });
});

describe('Entities: the features are a catalogue, not rule fields (EN-08)', () => {
  it('[EN-08] the catalogue names every feature with its entity, unit, window and data need, and none of them is a field of the rule editor', () => {
    expect(ENT_FEATURES.length).toBe(32); expect(new Set(ENT_FEATURES.map((f) => f.id)).size).toBe(32);   // 23 + the 9 of EN-09
    ENT_FEATURES.forEach((f) => { expect(f.needs.length, f.id).toBeGreaterThan(3); expect(['goals', 'portfolios', 'holdings', 'instructions', 'policies', 'cases', 'customer']).toContain(f.entity); expect(f.label.en.length, f.id).toBeGreaterThan(3); expect(f.label.id.length, f.id).toBeGreaterThan(3); expect(['days', 'pts', 'pct', 'amount', 'count', 'bool', 'level']).toContain(f.unit); });
    const by = (k: string) => ENT_FEATURES.filter((f) => f.entity === k).map((f) => f.id);
    expect(by('goals')).toEqual(['days_behind_schedule', 'progress_gap_pts', 'funding_gap_amount', 'funding_gap_pct', 'days_to_target', 'is_active']);
    expect(by('portfolios')).toEqual(['return_vs_benchmark_90d_pts', 'equity_pct', 'equity_pct_change_pts_90d', 'risk_level_change_90d', 'exceeds_policy_limit', 'cash_reserve_below_minimum', 'risk_profile_expired']);
    expect(by('holdings')).toEqual(['days_to_maturity', 'maturity_amount', 'has_valid_instruction', 'coverage_of_goal_gap_pct', 'holding_return_30d_pct']); expect(by('instructions')).toEqual(['consecutive_failed_executions', 'consecutive_failed_insufficient_funds', 'next_installment_amount', 'cash_below_next_installment']);
    expect(by('customer')).toEqual(['complaints_30d', 'max_same_category_complaints_30d', 'unresolved_complaints_count', 'has_recurring_failure_30d', 'warning_category_count']);
    expect(by('policies')).toEqual(['days_to_expiry', 'renewal_confirmed']); expect(by('cases')).toEqual(['age_days', 'is_unresolved', 'sla_breached']);
    expect(ENT_FEATURES.filter((f) => SR_FIELDS.some((s) => s[0] === f.id)).map((f) => f.id)).toEqual([]);   // not selectable: the evaluator catalogue is unchanged
    expect(SR_FIELDS.map((f) => f[0])).toEqual(['cash_balance', 'idle_days', 'last_cashin', 'days_since_txn', 'days_since_contact', 'aum', 'maturity_days', 'aum_drop_pct', 'tenure_years', 'risk', 'segment', 'kyc_expired', 'kyc_valid_until']);
  });
  it('[EN-08] the evaluator, the run, the editor and the screens do not import the entities directly (since P6b they read the customer-level features through src/domain/features/)', () => {
    const files = walk('src').filter((f) => /\.(ts|tsx)$/.test(f) && !f.startsWith(join('src', 'domain', 'features')) && /rules\/(eval|run|validate|editor|performance|recommendation)|features\//.test(f));   // P6b (on purpose): the rule engine reads the entities only through src/domain/features/
    expect(files.filter((f) => /entities\//.test(readFileSync(f, 'utf8')))).toEqual([]);
  });
});
