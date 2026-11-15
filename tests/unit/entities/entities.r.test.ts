// Rule guards: attributes, features and demo data for the 20 scenarios R01 to R20 (P6c stage 1b; ids: docs/design-system/rules-register.md, EN-09 and EN-10; spec: docs/rules-scenarios-R01-R20.md).
// The expected result of each anchor record comes from an oracle written here from the scenario text (three-valued: true / false / null = cannot be decided), over the features of the entities; the generator is never consulted.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { setToday } from '../../../src/domain/time';
import { intDefault, type IntState } from '../../../src/domain/integration/status';
import {
  ENT_DEMO_CASES, ENT_DEMO_CUSTOMERS, ENT_DEMO_CUSTOMERS_R, ENT_DEMO_TAGS, ENT_FEATURES, ENT_R_SPEC, L, actDemo, actFeaturesOf, entDemo, entFeaturesOf, makeEntityRepo, warningCategories,
  type EntData, type EntKind, type Goal, type HoldingX, type InsurancePolicy, type Portfolio, type RecurringInstruction, type ServiceCase,
} from '../../../src/domain/entities';

const T0 = '2026-10-03', D = createSeed(), ALL = [...ENT_DEMO_CUSTOMERS, ...ENT_DEMO_CUSTOMERS_R].map((id) => ({ id }));
const off = (days: number, d = T0): string => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + days); return x.toISOString().slice(0, 10); };
const val = (r: { ok: boolean; v?: unknown; why?: string }): unknown => (r.ok ? r.v : 'NA:' + r.why);
const data = (): EntData => entDemo(ALL, T0);
const feat = (kind: EntKind | 'customer', e: unknown, d: Partial<EntData> = {}, extra: object = {}) => Object.fromEntries(Object.entries(entFeaturesOf(kind, e, { d: { ...data(), ...d }, today: T0, ...extra })).map(([k, v]) => [k, val(v)]));
const goal = (o: Partial<Goal> = {}): Goal => ({ id: 'GL-9', cid: 'CUS-0001', name: 'x', kind: 'other', targetAmount: 1, targetDate: off(500), startDate: off(-500), status: 'active', fundedAmount: 0.5, ...o });
const pf = (o: Partial<Portfolio> = {}): Portfolio => ({ id: 'PF-9', cid: 'CUS-0001', goalLink: L.none, benchmarkLink: L.none, value: 2, ret30: 0, ret90: 1, risk: 3, alloc: { equity: 60, fixedIncome: 30, cash: 5, other: 5 }, snaps: [], policyLimitEquityPct: null, cashReserveMinimum: null, riskProfileValidUntil: null, ...o });
const hx = (o: Partial<HoldingX> = {}): HoldingX => ({ id: 'HX-9', cid: 'CUS-0001', productCode: 'EQ', goalLink: L.none, maturityDate: null, maturityAmount: null, instruction: null, assetClass: 'equity_fund', return30dPct: -2, ...o });
const ri = (o: Partial<RecurringInstruction> = {}): RecurringInstruction => ({ id: 'RI-9', cid: 'CUS-0001', productCode: 'MF', holdingLink: L.none, installment: 1, schedule: { freq: 'monthly', day: 5 }, status: 'active', history: [], ...o });
const pl = (o: Partial<InsurancePolicy> = {}): InsurancePolicy => ({ id: 'PL-9', cid: 'CUS-0001', kind: 'other', type: 'gadget', status: 'active', startDate: off(-300), endDate: off(20), renewal: 'none', replacementPolicyId: null, caseSync: true, ...o });
const sc = (o: Partial<ServiceCase> = {}): ServiceCase => ({ id: 'SC-9', cid: 'CUS-0001', policyLink: L.none, type: 'complaint', channel: 'phone', category: 'billing', status: 'open', opened: off(-5), resolved: null, slaDays: 7, ...o });
const ex = (...a: [number, boolean, ('insufficient_funds' | 'technical' | 'other')?][]) => a.map(([ago, ok, reason]) => ({ date: off(-ago), ok, ...(reason ? { reason } : {}) }));
afterEach(() => { setToday('2026-10-03'); vi.restoreAllMocks(); });

describe('Entities: the attributes and features added for R01 to R20 (EN-09)', () => {
  it('[EN-09] holding_return_30d_pct is the return the source supplies; a return that is not supplied is not available, a real 0 is a value; the asset class is an attribute', () => {
    expect(feat('holdings', hx({ return30dPct: -3.5 }))).toMatchObject({ holding_return_30d_pct: -3.5 }); expect(feat('holdings', hx({ return30dPct: 0 }))).toMatchObject({ holding_return_30d_pct: 0 });
    expect(feat('holdings', hx({ return30dPct: null }))).toMatchObject({ holding_return_30d_pct: 'NA:missing' });
    const d = data(); expect(d.holdings.find((h) => h.id === 'HX-0101')).toMatchObject({ assetClass: 'equity_fund', return30dPct: -3.5 }); expect(d.holdings.find((h) => h.id === 'HX-0105')).toMatchObject({ assetClass: 'bond' });
    expect(new Set(d.holdings.map((h) => h.assetClass))).toEqual(new Set(['equity_fund', 'bond', 'deposit', 'other']));
  });
  it('[EN-09] consecutive_failed_insufficient_funds counts only the failures in a row for insufficient funds: a success or another reason ends the streak; no history or an unreported reason is not available; a real 0 is a value', () => {
    const f = (h: ReturnType<typeof ex>) => feat('instructions', ri({ history: h })).consecutive_failed_insufficient_funds;
    expect(f(ex([60, true], [30, false, 'insufficient_funds'], [3, false, 'insufficient_funds']))).toBe(2); expect(f(ex([3, false, 'insufficient_funds'], [30, false, 'insufficient_funds'], [60, true]))).toBe(2);   // unsorted
    expect(f(ex([30, false, 'insufficient_funds'], [3, false, 'technical']))).toBe(0); expect(f(ex([30, false, 'technical'], [20, false, 'insufficient_funds'], [3, false, 'insufficient_funds']))).toBe(2);   // another reason ends the streak, and what is before it is not counted
    expect(f(ex([60, false, 'insufficient_funds'], [30, true], [3, false, 'insufficient_funds']))).toBe(1); expect(f(ex([30, false, 'insufficient_funds'], [3, true]))).toBe(0);   // a real 0
    expect(f([])).toBe('NA:history'); expect(f(ex([30, false, 'insufficient_funds'], [3, false]))).toBe('NA:missing');   // the latest failure has no reason
    expect(f(ex([30, false], [3, true]))).toBe(0);   // an old failure without a reason behind a success is not needed
  });
  it('[EN-09] cash_reserve_below_minimum compares the cash of the portfolio (value x cash share) with its minimum: equal is not below; no minimum, no allocation is not available. risk_profile_expired: the day after the valid-until date', () => {
    const f = (o: Partial<Portfolio>) => feat('portfolios', pf(o));
    expect(f({ cashReserveMinimum: 0.2 }).cash_reserve_below_minimum).toBe(true); expect(f({ cashReserveMinimum: 0.1 }).cash_reserve_below_minimum).toBe(false); expect(f({ cashReserveMinimum: 0.05 }).cash_reserve_below_minimum).toBe(false);   // cash = 2.0 x 5 % = 0.1
    expect(f({ cashReserveMinimum: null }).cash_reserve_below_minimum).toBe('NA:none'); expect(f({ cashReserveMinimum: 0.2, alloc: null }).cash_reserve_below_minimum).toBe('NA:missing');
    expect(f({ cashReserveMinimum: 0.2, alloc: { equity: 0, fixedIncome: 0, cash: 0, other: 100 } }).cash_reserve_below_minimum).toBe(true);   // a real 0 cash
    expect(f({ riskProfileValidUntil: off(-1) }).risk_profile_expired).toBe(true); expect(f({ riskProfileValidUntil: off(0) }).risk_profile_expired).toBe(false); expect(f({ riskProfileValidUntil: off(10) }).risk_profile_expired).toBe(false); expect(f({ riskProfileValidUntil: null }).risk_profile_expired).toBe('NA:missing');
  });
  it('[EN-09] the type of a policy and of a case, and a policy without an end date: a missing end date is not available, not "no days"', () => {
    expect(feat('policies', pl({ endDate: null }))).toMatchObject({ days_to_expiry: 'NA:missing' }); expect(feat('policies', pl({ endDate: off(0) }))).toMatchObject({ days_to_expiry: 0 });
    const d = data(); expect(new Set(d.policies.map((p) => p.type))).toEqual(new Set(['life', 'health', 'other', 'gadget'])); expect(new Set(d.cases.map((c) => c.type))).toEqual(new Set(['complaint', 'claim']));
    expect(d.policies.find((p) => p.id === 'PL-0106')).toMatchObject({ type: 'life' });
  });
  it('[EN-09] progress is actual minus expected (negative when behind), and amounts, percents and points are rounded to 6 decimals so a boundary is exact', () => {
    const g = (funded: number, o: Partial<Goal> = {}) => feat('goals', goal({ fundedAmount: funded, ...o }));
    expect(g(0.35)).toMatchObject({ progress_gap_pts: -15, days_behind_schedule: 150 }); expect(g(0.5).progress_gap_pts).toBe(0); expect(g(0.55).progress_gap_pts).toBe(5);
    expect(g(0.7).funding_gap_amount).toBe(0.3); expect(g(0.3).funding_gap_pct).toBe(70); expect(g(0.471).days_behind_schedule).toBe(29); expect(g(0.455).days_behind_schedule).toBe(45); expect(g(0.425).days_behind_schedule).toBe(75);
    expect(feat('holdings', hx({ goalLink: L.id('GL-0117'), maturityDate: off(21), maturityAmount: 0.09 })).coverage_of_goal_gap_pct).toBe(30);   // 0.09 / 0.3 = exactly 30 %
    expect(feat('portfolios', pf({ ret90: -2, benchmarkLink: L.id('BM-0001') })).return_vs_benchmark_90d_pts).toBe(-3);
    expect(feat('portfolios', pf({ alloc: { equity: 69.9, fixedIncome: 18, cash: 9, other: 3.1 }, snaps: [{ date: off(-90), risk: 3, equity: 54.9 }] })).equity_pct_change_pts_90d).toBe(15);
  });
  it('[EN-09] customer features over the cases: only complaints count; day 30 is inside, day 31 and a future date are not; no case with the source up is a real 0; the source down is not available, never 0', () => {
    const cs = (...c: Partial<ServiceCase>[]): Partial<EntData> => ({ cases: c.map((x, i) => sc({ id: 'SC-' + i, cid: 'CUS-0001', ...x })) }), f = (d: Partial<EntData>, extra: object = {}) => feat('customer', 'CUS-0001', d, extra);
    const base = cs({ opened: off(-30) }, { opened: off(-31) }, { opened: off(-5), type: 'claim' }, { opened: off(1) });
    expect(f(base)).toMatchObject({ complaints_30d: 1, max_same_category_complaints_30d: 1, unresolved_complaints_count: 4 - 1 });   // the claim is not counted; unresolved has no window
    expect(f(cs())).toMatchObject({ complaints_30d: 0, max_same_category_complaints_30d: 0, unresolved_complaints_count: 0 });   // a real 0
    const down = { cases: { ok: false, why: 'source' } as const };
    expect(f(cs({}), { avail: down })).toMatchObject({ complaints_30d: 'NA:source', max_same_category_complaints_30d: 'NA:source', unresolved_complaints_count: 'NA:source' });
    expect(f(cs({}, {}, { category: 'x' }, { category: 'x' }, { category: 'y' }, { status: 'resolved', resolved: off(-1) }))).toMatchObject({ complaints_30d: 6, max_same_category_complaints_30d: 3 });   // billing x3 (two {} and the resolved), x x2
    expect(f(cs({ status: 'resolved', resolved: off(-1) }, { status: 'closed', resolved: off(-1) }, { status: 'in_progress' }))).toMatchObject({ unresolved_complaints_count: 1 });
  });
  it('[EN-09] has_recurring_failure_30d: a failure in the last 30 days of any instruction; none and an active instruction with no history at all is not available; none at all is a real false; the source down is not available', () => {
    const f = (r: RecurringInstruction[], extra: object = {}) => feat('customer', 'CUS-0001', { instructions: r }, extra).has_recurring_failure_30d;
    expect(f([ri({ history: ex([30, false, 'technical']) })])).toBe(true); expect(f([ri({ history: ex([31, false]) })])).toBe(false); expect(f([ri({ history: ex([5, true]) })])).toBe(false);
    expect(f([ri({ history: ex([5, true]) }), ri({ id: 'RI-8', history: ex([2, false]) })])).toBe(true); expect(f([])).toBe(false);   // no instruction: a real false
    expect(f([ri({ history: [] })])).toBe('NA:history'); expect(f([ri({ status: 'cancelled', history: [] })])).toBe(false); expect(f([ri({ history: [] }), ri({ id: 'RI-8', history: ex([2, false]) })])).toBe(true);
    expect(f([ri({ history: ex([2, false]) })], { avail: { instructions: { ok: false, why: 'stale' } } })).toBe('NA:stale');
  });
  it('[EN-09] warning_category_count names its categories with their sources; an unavailable category makes the count not available only when it would change whether the threshold is met', () => {
    const g40 = goal({ cid: 'CUS-0001', fundedAmount: 0.46 }), fail = ri({ history: ex([5, false]) }), open = sc(), base = (o: Partial<EntData>): Partial<EntData> => ({ goals: [g40], instructions: [], cases: [], ...o });
    const f = (d: Partial<EntData>, extra: object = {}) => feat('customer', 'CUS-0001', d, extra).warning_category_count;
    expect(f(base({}))).toBe(1); expect(f(base({ instructions: [fail] }))).toBe(2); expect(f(base({ cases: [open] }))).toBe(2); expect(f(base({ instructions: [fail], cases: [open] }))).toBe(3);
    expect(f(base({ goals: [goal({ fundedAmount: 0.471 })] }))).toBe(0);   // 29 days is not a late goal for the warning (30)
    const crmDown = { avail: { cases: { ok: false, why: 'source' } } }, wmsDown = { avail: { goals: { ok: false, why: 'source' }, instructions: { ok: false, why: 'source' } } };
    expect(f(base({}), crmDown)).toBe('NA:source');   // 1 known, the complaint category unknown: 1 or 2 against a threshold of 2
    expect(f(base({ instructions: [fail] }), crmDown)).toBe(2);   // 2 known: the threshold is met whatever the third is
    expect(f(base({ goals: [goal({ fundedAmount: 0.5 })] }), crmDown)).toBe(0);   // 0 known + 1 unknown = at most 1: below the threshold whatever it is; the count is the known ones
    expect(f(base({}), wmsDown)).toBe('NA:source'); expect(feat('customer', 'CUS-0001', base({}), { avail: crmDown.avail, warnThreshold: 1 }).warning_category_count).toBe(1);   // with a threshold of 1 the known category already meets it
    const cats = warningCategories('CUS-0001', { d: { ...data(), ...base({ instructions: [fail] }) }, today: T0, avail: crmDown.avail as never });
    expect(cats.map((c) => [c.id, c.source, val(c.present)])).toEqual([['goal_late', 'WMS', true], ['recurring_failure', 'WMS', true], ['complaint_unresolved', 'CRM', 'NA:source']]);
  });
  it('[EN-09] the catalogue lists every new feature with an EN and an ID label, a unit, a window and a data need; the customer features are not entity features; no feature is a rule field', () => {
    const NEW = ['holding_return_30d_pct', 'consecutive_failed_insufficient_funds', 'cash_reserve_below_minimum', 'risk_profile_expired', 'complaints_30d', 'max_same_category_complaints_30d', 'unresolved_complaints_count', 'has_recurring_failure_30d', 'warning_category_count'];
    NEW.forEach((id) => { const x = ENT_FEATURES.find((f) => f.id === id)!; expect(x, id).toBeTruthy(); expect(x.label.en.length).toBeGreaterThan(3); expect(x.label.id.length).toBeGreaterThan(3); expect(x.label.en).not.toBe(x.label.id); expect(x.needs.length).toBeGreaterThan(3); });
    expect(ENT_FEATURES.filter((f) => f.entity === 'customer').length).toBe(5);
  });
  it('[EN-09] the repository gives the customer features and the warning categories; with the pack off they are not available (`off`); a source down gives `source`; nothing changes the input and Date.now is not used', () => {
    vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('Date.now must not be used'); });
    const on = makeEntityRepo({ on: true, cus: D.CUS, opps: D.OPPS, today: T0 }), no = makeEntityRepo({ on: false, cus: D.CUS, opps: D.OPPS, today: T0 });
    expect(no.customerFeatures('CUS-0009')).toEqual({ ok: false, why: 'off' }); expect(no.warningCategories('CUS-0009')).toEqual({ ok: false, why: 'off' });
    const v = (on.customerFeatures('CUS-0009') as unknown as { v: Record<string, never> }).v; expect([val(v.complaints_30d), val(v.max_same_category_complaints_30d), val(v.unresolved_complaints_count), val(v.has_recurring_failure_30d), val(v.warning_category_count)]).toEqual([4, 2, 2, false, 2]);
    const I = intDefault(); I.src['CRM'] = { ...(I.src['CRM'] as object), conn: 'disconnected' } as never;
    const dn = makeEntityRepo({ on: true, cus: D.CUS, opps: D.OPPS, today: T0, int: I }), w = (dn.customerFeatures('CUS-0009') as unknown as { v: Record<string, never> }).v;
    expect([val(w.complaints_30d), val(w.has_recurring_failure_30d), val(w.warning_category_count)]).toEqual(['NA:source', false, 'NA:source']);   // one category is known (the late goal) and the complaint category is unknown: 1 or 2 against a threshold of 2
    const snap = JSON.stringify(data()); expect(JSON.stringify(data())).toBe(snap); expect(JSON.stringify(on.customerFeatures('CUS-0009'))).toBe(JSON.stringify(on.customerFeatures('CUS-0009')));
  });
});

/* ---------------- the oracle of R01 to R20, from the text of docs/rules-scenarios-R01-R20.md ---------------- */
type T3 = boolean | null;
const and3 = (...a: T3[]): T3 => (a.some((x) => x === false) ? false : a.some((x) => x === null) ? null : true);
const or3 = (...a: T3[]): T3 => (a.some((x) => x === true) ? true : a.some((x) => x === null) ? null : false);
const some3 = <T,>(l: readonly T[], f: (x: T) => T3): T3 => or3(...l.map(f));
type R = { ok: boolean; v?: unknown; why?: string };
const ge = (r: R, n: number): T3 => (r.ok ? (r.v as number) >= n : null), le = (r: R, n: number): T3 => (r.ok ? (r.v as number) <= n : null), lt = (r: R, n: number): T3 => (r.ok ? (r.v as number) < n : null), is = (r: R, b: boolean): T3 => (r.ok ? r.v === b : null);
const crmDown = (): IntState => { const I = intDefault(); I.src['CRM'] = { ...(I.src['CRM'] as object), conn: 'disconnected' } as never; return I; };
const repoOf = (int?: IntState) => makeEntityRepo({ on: true, cus: D.CUS, opps: D.OPPS, today: T0, int });

function oracle(r: string, id: string, repo: ReturnType<typeof repoOf>): T3 {
  const d = (repo.data() as unknown as { v: EntData }).v, F = (k: EntKind, i: string, n: string): R => (repo.features(k, i) as unknown as { v: Record<string, R> }).v[n]!, C = (cid: string, n: string): R => (repo.customerFeatures(cid) as unknown as { v: Record<string, R> }).v[n]!;
  const g = d.goals.find((x) => x.id === id)!, h = d.holdings.find((x) => x.id === id)!, i = d.instructions.find((x) => x.id === id)!, pol = d.policies.find((x) => x.id === id)!;
  switch (r) {
    case 'R02': return and3(h.assetClass === 'equity_fund', le(F('holdings', id, 'holding_return_30d_pct'), -2.0));
    case 'R03': return and3(pol.type === 'gadget', pol.status === 'active', le(F('policies', id, 'days_to_expiry'), 30), is(F('policies', id, 'renewal_confirmed'), false));
    case 'R04': return and3(is(F('goals', id, 'is_active'), true), ge(F('goals', id, 'days_behind_schedule'), 60));
    case 'R06': return and3(i.status === 'active', ge(F('instructions', id, 'consecutive_failed_insufficient_funds'), 2));
    case 'R07': return and3(ge(C(id, 'complaints_30d'), 3), ge(C(id, 'max_same_category_complaints_30d'), 2));
    case 'R09': return and3(ge(F('portfolios', id, 'equity_pct'), 70), ge(F('portfolios', id, 'equity_pct_change_pts_90d'), 15), or3(is(F('portfolios', id, 'risk_profile_expired'), true), is(F('portfolios', id, 'exceeds_policy_limit'), true)));
    case 'R12': {
      const rel = repo.rel.policyCases(pol);
      const claim = rel.st === 'unavailable' ? null : rel.st === 'none' ? false : some3((rel as unknown as { to: ServiceCase[] }).to, (c) => and3(c.type === 'claim', is(F('cases', c.id, 'is_unresolved'), true), ge(F('cases', c.id, 'age_days'), 7)));
      return and3(le(F('policies', id, 'days_to_expiry'), 30), is(F('policies', id, 'renewal_confirmed'), false), claim);
    }
    case 'R13': {
      const hs = d.holdings.filter((x) => x.cid === g.cid), prod = some3(hs, (x) => { const rel = repo.rel.holdingGoal(x); return rel.st === 'none' ? false : rel.st === 'unavailable' ? null : (rel as unknown as { to: Goal }).to.id === g.id ? and3(le(F('holdings', x.id, 'days_to_maturity'), 21), ge(F('holdings', x.id, 'coverage_of_goal_gap_pct'), 30)) : false; });
      return and3(ge(F('goals', id, 'funding_gap_amount'), 0.3), prod);
    }
    case 'R14': {
      const ps = d.portfolios.filter((x) => x.cid === g.cid), port = some3(ps, (x) => { const rel = repo.rel.portfolioGoal(x); return rel.st === 'none' ? false : rel.st === 'unavailable' ? null : (rel as unknown as { to: Goal }).to.id === g.id ? and3(le(F('portfolios', x.id, 'return_vs_benchmark_90d_pts'), -3), is(F('portfolios', x.id, 'cash_reserve_below_minimum'), true)) : false; });
      return and3(le(F('goals', id, 'progress_gap_pts'), -15), port);
    }
    case 'R15': return and3(ge(F('goals', id, 'days_behind_schedule'), 30), or3(is(C(g.cid, 'has_recurring_failure_30d'), true), ge(C(g.cid, 'unresolved_complaints_count'), 1)), ge(C(g.cid, 'warning_category_count'), 2));
    case 'R20': {
      const hs = d.holdings.filter((x) => x.cid === g.cid), ps = d.portfolios.filter((x) => x.cid === g.cid);
      const prod = some3(hs, (x) => { const rel = repo.rel.holdingGoal(x); return rel.st === 'none' ? false : rel.st === 'unavailable' ? null : (rel as unknown as { to: Goal }).to.id === g.id ? and3(le(F('holdings', x.id, 'days_to_maturity'), 21), is(F('holdings', x.id, 'has_valid_instruction'), false)) : false; });
      // F = obligations due in the next 30 days above the cash available of the customer (the activity data of stage 1c); the liquidity branch is E or F
      const act = actFeaturesOf(g.cid, { a: actDemo(T0), today: T0 }), od = act.obligations_due_30d as R, ca = act.cash_available as R, Fb: T3 = od.ok && ca.ok ? (od.v as number) > (ca.v as number) : null;
      const port = some3(ps, (x) => { const rel = repo.rel.portfolioGoal(x); return rel.st === 'none' ? false : rel.st === 'unavailable' ? null : (rel as unknown as { to: Goal }).to.id === g.id ? and3(lt(F('portfolios', x.id, 'return_vs_benchmark_90d_pts'), 0), or3(is(F('portfolios', x.id, 'cash_reserve_below_minimum'), true), Fb)) : false; });
      return and3(ge(F('goals', id, 'days_behind_schedule'), 45), prod, port);
    }
    default: throw new Error('no oracle for ' + r);
  }
}
const E_SCENARIOS = ['R02', 'R03', 'R04', 'R06', 'R07', 'R09', 'R12', 'R13', 'R14', 'R15', 'R20'], P_SCENARIOS = ['R01', 'R05', 'R08', 'R10', 'R11', 'R16', 'R17', 'R18'];
const CASES: Record<string, string[]> = {
  R02: ['M', 'B', 'N1', 'N2', 'N3', 'D'], R03: ['M', 'N1', 'N2', 'B', 'Bx', 'N3', 'D'], R04: ['M', 'N1', 'N2', 'B', 'Bx', 'D'], R06: ['M', 'N1', 'N2', 'N3', 'B', 'Bx', 'D'], R07: ['M', 'N1', 'N2', 'N3', 'B', 'Bx', 'D@CRM'],
  R09: ['M', 'M2', 'N1', 'N2', 'B', 'Bx', 'D'], R12: ['M', 'N1', 'N2', 'N3', 'N4', 'B', 'Bx', 'D'], R13: ['M', 'N1', 'N2', 'N3', 'N4', 'B', 'D'], R14: ['M', 'N1', 'N2', 'N3', 'N4', 'B', 'D'],
  R15: ['M', 'M2', 'N1', 'N2', 'N3', 'B', 'Bx', 'D@CRM'], R20: ['M', 'M2', 'N1', 'N2', 'N3', 'N4', 'N6', 'B', 'D'],
};
const anchors = (r: string): { label: string; id: string }[] => Object.entries(ENT_DEMO_CASES).flatMap(([id, ls]) => ls.filter((l) => l.startsWith(r + ':')).map((l) => ({ label: l.slice(r.length + 1), id })));

describe('Entities: the demo data covers the 20 scenarios R01 to R20 (EN-10)', () => {
  it('[EN-10] the 20 scenarios are listed with where their data comes from: entities for 11, P6b for 8, a data-quality check for R19; each that waits lists its data needs', () => {
    expect(ENT_R_SPEC.map((s) => s.id)).toEqual(Array.from({ length: 20 }, (_, i) => 'R' + String(i + 1).padStart(2, '0')));
    expect(ENT_R_SPEC.filter((s) => s.data === 'E').map((s) => s.id)).toEqual(E_SCENARIOS); expect(ENT_R_SPEC.filter((s) => s.data === 'P').map((s) => s.id)).toEqual(P_SCENARIOS); expect(ENT_R_SPEC.filter((s) => s.data === 'X').map((s) => s.id)).toEqual(['R19']);
    ENT_R_SPEC.filter((s) => s.data !== 'E').forEach((s) => expect(s.needs.length, s.id).toBeGreaterThan(0)); expect(ENT_R_SPEC.find((s) => s.id === 'R20')!.needs.length).toBe(1);   // P6c stage 1c (on purpose): N3 now has its obligations and cash (before: 2 needs, N3 waited)
    const tags = new Set(Object.values(ENT_DEMO_TAGS).flat()); [...P_SCENARIOS, 'R19'].forEach((r) => expect(tags.has(r), r + ' has no record before P6b').toBe(false)); E_SCENARIOS.forEach((r) => expect(tags.has(r), r).toBe(true));
  });
  it('[EN-10] every scenario that entities serve has the cases of its design (a match, no matches with different causes, a boundary, missing data where relevant), every anchor and every record is tagged, and the tags name real records', () => {
    E_SCENARIOS.forEach((r) => {
      expect(anchors(r).map((a) => a.label).sort(), r).toEqual([...CASES[r]!].sort());
      const matches = anchors(r).filter((a) => /^(M|M2|B)$/.test(a.label)), no = anchors(r).filter((a) => /^(N\d|Bx)$/.test(a.label));
      expect(matches.length, r + ' match').toBeGreaterThanOrEqual(1); expect(no.length, r + ' no match').toBeGreaterThanOrEqual(2); expect(anchors(r).some((a) => a.label === 'B'), r + ' boundary').toBe(true); expect(anchors(r).some((a) => a.label.startsWith('D')), r + ' missing data').toBe(true);
    });
    const d = data(), ids = [...d.goals, ...d.portfolios, ...d.benchmarks, ...d.holdings, ...d.instructions, ...d.policies, ...d.cases].map((x) => x.id);
    expect(Object.keys(ENT_DEMO_TAGS).filter((i) => !ids.includes(i))).toEqual([]); expect(ids.filter((i) => !ENT_DEMO_TAGS[i]?.length)).toEqual([]);
    Object.keys(ENT_DEMO_CASES).filter((i) => !i.startsWith('CUS-')).forEach((i) => expect(ids.includes(i), i).toBe(true)); expect(Object.keys(ENT_DEMO_CASES).filter((i) => i.startsWith('CUS-'))).toEqual(expect.arrayContaining(['CUS-0009', 'CUS-0014']));
  });
  E_SCENARIOS.forEach((r) => {
    it(`[EN-10] ${r}: every anchor record gives the result its case says, from the oracle of the scenario text (match, no match, boundary, cannot be decided)`, () => {
      const repo = repoOf(), repoCrm = repoOf(crmDown()), out: string[] = [];
      anchors(r).forEach(({ label, id }) => {
        const got = oracle(r, id, label.endsWith('@CRM') ? repoCrm : repo), want: T3 = /^(M|M2|B)$/.test(label) ? true : /^(N\d|Bx)$/.test(label) ? false : null;
        if (got !== want) out.push(`${r}:${label} ${id} expected ${want} got ${got}`);
      });
      expect(out).toEqual([]);
    });
  });
  it('[EN-10] a customer with several goals gives one match: R04 has one goal that qualifies among six; R20 has one combination among several goals and products; R13 and R14 do not pool goals or products of different goals', () => {
    const repo = repoOf(), d = (repo.data() as unknown as { v: EntData }).v;
    expect(d.goals.filter((x) => x.cid === 'CUS-0019' && Number(x.id.slice(3)) >= 101 && Number(x.id.slice(3)) <= 106).filter((x) => oracle('R04', x.id, repo) === true).map((x) => x.id)).toEqual(['GL-0101', 'GL-0104']);   // the 75-day goal and the 60-day boundary one
    expect(['GL-0141', 'GL-0142', 'GL-0143', 'GL-0144', 'GL-0145', 'GL-0146', 'GL-0147', 'GL-0148', 'GL-0149'].filter((x) => oracle('R20', x, repo) === true)).toEqual(['GL-0141', 'GL-0146', 'GL-0148']);
    expect(['GL-0111', 'GL-0112', 'GL-0113', 'GL-0114', 'GL-0115', 'GL-0116', 'GL-0117'].filter((x) => oracle('R13', x, repo) === true)).toEqual(['GL-0111', 'GL-0117']);
    expect(['GL-0121', 'GL-0122', 'GL-0123', 'GL-0124', 'GL-0125', 'GL-0126', 'GL-0129'].filter((x) => oracle('R14', x, repo) === true)).toEqual(['GL-0121', 'GL-0126']);
  });
  it('[EN-10] the R records belong to CUS-0009 to CUS-0019 and the SR records to CUS-0001 to CUS-0008; with the first 8 customers only there is no R record; the generator is deterministic, does not touch the seed and uses no clock or random value', () => {
    vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('no clock'); }); vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('no random'); });
    const d = data(), all = [...d.goals, ...d.portfolios, ...d.holdings, ...d.instructions, ...d.policies, ...d.cases], seed = JSON.stringify(createSeed());
    all.forEach((x) => { const n = Number(x.id.slice(3)); expect(ENT_DEMO_CUSTOMERS.concat(ENT_DEMO_CUSTOMERS_R)).toContain(x.cid); expect(n >= 100 ? ENT_DEMO_CUSTOMERS_R : ENT_DEMO_CUSTOMERS, x.id).toContain(x.cid); });
    const first = entDemo(ENT_DEMO_CUSTOMERS.map((id) => ({ id })), T0); expect([...first.goals, ...first.holdings, ...first.cases].every((x) => Number(x.id.slice(3)) < 100)).toBe(true);
    expect(JSON.stringify(entDemo(ALL, T0))).toBe(JSON.stringify(entDemo(ALL, T0))); expect(JSON.stringify(createSeed())).toBe(seed);
  });
  it('[EN-10] the demo values of the R records the report shows: the boundaries are exact (days, points, percent, amount)', () => {
    const repo = repoOf(), F = (k: EntKind, i: string, n: string) => val((repo.features(k, i) as unknown as { v: Record<string, R> }).v[n]!);
    expect([F('goals', 'GL-0104', 'days_behind_schedule'), F('goals', 'GL-0105', 'days_behind_schedule'), F('goals', 'GL-0126', 'progress_gap_pts'), F('goals', 'GL-0117', 'funding_gap_amount'), F('holdings', 'HX-0116', 'coverage_of_goal_gap_pct'), F('holdings', 'HX-0111', 'coverage_of_goal_gap_pct'), F('holdings', 'HX-0113', 'coverage_of_goal_gap_pct')]).toEqual([60, 59, -15, 0.3, 30, 37.5, 20]);
    expect([F('portfolios', 'PF-0116', 'return_vs_benchmark_90d_pts'), F('portfolios', 'PF-0105', 'equity_pct'), F('portfolios', 'PF-0105', 'equity_pct_change_pts_90d'), F('portfolios', 'PF-0106', 'equity_pct'), F('portfolios', 'PF-0111', 'cash_reserve_below_minimum'), F('portfolios', 'PF-0114', 'cash_reserve_below_minimum')]).toEqual([-3, 70, 15, 69.9, true, false]);
    expect([F('holdings', 'HX-0102', 'holding_return_30d_pct'), F('holdings', 'HX-0103', 'holding_return_30d_pct'), F('policies', 'PL-0104', 'days_to_expiry'), F('policies', 'PL-0105', 'days_to_expiry'), F('policies', 'PL-0107', 'days_to_expiry'), F('cases', 'SC-0126', 'age_days'), F('cases', 'SC-0127', 'age_days')]).toEqual([-2, -1.9, 30, 31, 'NA:missing', 7, 6]);
    expect([F('instructions', 'RI-0105', 'consecutive_failed_insufficient_funds'), F('instructions', 'RI-0106', 'consecutive_failed_insufficient_funds'), F('instructions', 'RI-0103', 'consecutive_failed_insufficient_funds'), F('instructions', 'RI-0107', 'consecutive_failed_insufficient_funds')]).toEqual([2, 1, 0, 'NA:history']);
  });
});
