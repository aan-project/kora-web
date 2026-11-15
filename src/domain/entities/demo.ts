// The demo records of the entities (rule EN-07): a separate deterministic generator, 100% synthetic, for 8 customers that already exist. It reads only the ids of the customers it is given and never
// touches the customer, product or transaction data of the golden files. Dates are relative to the demo date it is given, so the records age with "Advance 1 day". Amounts are in billions (B).
// No random value, no clock: the same date gives the same records. The test metadata (`ENT_DEMO_TAGS`) names the SR scenarios of the stress test (docs/signal-rules-stress-report.md) each record serves.
import { L, emptyEnt, type AssetAlloc, type AssetClass, type Benchmark, type CaseType, type EntData, type FailReason, type Goal, type GoalKind, type GoalStatus, type HoldingX, type InsurancePolicy, type Link, type MatInstr, type Portfolio, type PfSnap, type PolicyType, type RecurringInstruction, type RiExec, type ServiceCase } from './types.ts';

/** The customers the demo records belong to, in the order of the seed. */
export const ENT_DEMO_CUSTOMERS: readonly string[] = ['CUS-0001', 'CUS-0002', 'CUS-0003', 'CUS-0004', 'CUS-0005', 'CUS-0006', 'CUS-0007', 'CUS-0008'];
/** The customers of the records of the scenarios R01 to R20 (rule EN-10): the SR records keep the first eight. */
export const ENT_DEMO_CUSTOMERS_R: readonly string[] = ['CUS-0009', 'CUS-0010', 'CUS-0011', 'CUS-0012', 'CUS-0013', 'CUS-0014', 'CUS-0015', 'CUS-0016', 'CUS-0017', 'CUS-0018', 'CUS-0019'];
const addDays = (iso: string, n: number): string => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const C = (n: number): string => 'CUS-' + String(n).padStart(4, '0');

/** Test metadata: record id -> the scenarios (SR-xx) it serves. Never part of a record. */
const SR_TAGS: Readonly<Record<string, readonly string[]>> = {
  'GL-0001': ['SR-02', 'SR-08', 'SR-15'], 'GL-0002': ['SR-02', 'SR-15'], 'GL-0003': ['SR-02', 'SR-08'], 'GL-0004': ['SR-02'], 'GL-0005': ['SR-02', 'SR-08'], 'GL-0006': ['SR-02'], 'GL-0007': ['SR-02', 'SR-08', 'SR-14', 'SR-15'], 'GL-0008': ['SR-14'],
  'BM-0001': ['SR-02', 'SR-03', 'SR-15'], 'BM-0002': ['SR-02', 'SR-03'], 'BM-0003': ['SR-02'],
  'PF-0001': ['SR-02', 'SR-03', 'SR-15'], 'PF-0002': ['SR-02', 'SR-03'], 'PF-0003': ['SR-03'], 'PF-0004': ['SR-02', 'SR-15'], 'PF-0005': ['SR-02', 'SR-03'], 'PF-0006': ['SR-03'], 'PF-0007': ['SR-03', 'SR-09'],
  'HX-0001': ['SR-06', 'SR-08', 'SR-15'], 'HX-0002': ['SR-08', 'SR-15'], 'HX-0003': ['SR-06', 'SR-08'], 'HX-0004': ['SR-06', 'SR-08', 'SR-15'], 'HX-0005': ['SR-08'], 'HX-0006': ['SR-06', 'SR-08'], 'HX-0007': ['SR-08'], 'HX-0008': ['SR-08'], 'HX-0009': ['SR-06'], 'HX-0010': ['SR-06'], 'HX-0011': ['SR-07'], 'HX-0012': ['SR-07'],
  'RI-0001': ['SR-07', 'SR-14'], 'RI-0002': ['SR-07'], 'RI-0003': ['SR-07'], 'RI-0004': ['SR-07'], 'RI-0005': ['SR-07'], 'RI-0006': ['SR-07'], 'RI-0007': ['SR-07'], 'RI-0008': ['SR-07'],
  'PL-0001': ['SR-10', 'SR-11'], 'PL-0002': ['SR-10'], 'PL-0003': ['SR-10'], 'PL-0004': ['SR-10'], 'PL-0005': ['SR-10'], 'PL-0006': ['SR-10'], 'PL-0007': ['SR-10'], 'PL-0008': ['SR-10'],
  'SC-0001': ['SR-10', 'SR-11'], 'SC-0002': ['SR-10', 'SR-11'], 'SC-0003': ['SR-11'], 'SC-0004': ['SR-10'], 'SC-0005': ['SR-10', 'SR-11'], 'SC-0006': ['SR-10', 'SR-11'], 'SC-0007': ['SR-10'], 'SC-0008': ['SR-11'],
};

/** The R records (rule EN-10): the scenario of each record, and the case of each anchor record (M match, N no match, B boundary that matches, Bx boundary that does not, D missing data, `D@CRM` the same record read with the CRM source down). */
const R_ANCHORS: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  R02: { M: ['HX-0101'], B: ['HX-0102'], N1: ['HX-0103'], N2: ['HX-0104'], N3: ['HX-0105'], D: ['HX-0106'] },
  R03: { M: ['PL-0101'], N1: ['PL-0102'], N2: ['PL-0103'], B: ['PL-0104'], Bx: ['PL-0105'], N3: ['PL-0106'], D: ['PL-0107'] },
  R04: { M: ['GL-0101'], N1: ['GL-0102'], N2: ['GL-0103'], B: ['GL-0104'], Bx: ['GL-0105'], D: ['GL-0106'] },
  R06: { M: ['RI-0101'], N1: ['RI-0102'], N2: ['RI-0103'], N3: ['RI-0104'], B: ['RI-0105'], Bx: ['RI-0106'], D: ['RI-0107'] },
  R07: { M: ['CUS-0009'], N1: ['CUS-0010'], N2: ['CUS-0011'], N3: ['CUS-0012'], B: ['CUS-0013'], Bx: ['CUS-0014'], 'D@CRM': ['CUS-0009'] },
  R09: { M: ['PF-0101'], M2: ['PF-0102'], N1: ['PF-0103'], N2: ['PF-0104'], B: ['PF-0105'], Bx: ['PF-0106'], D: ['PF-0107'] },
  R12: { M: ['PL-0111'], N1: ['PL-0112'], N2: ['PL-0113'], N3: ['PL-0114'], N4: ['PL-0115'], B: ['PL-0116'], Bx: ['PL-0117'], D: ['PL-0118'] },
  R13: { M: ['GL-0111'], N1: ['GL-0112'], N2: ['GL-0114'], N3: ['GL-0115'], N4: ['GL-0116'], B: ['GL-0117'], D: ['GL-0118'] },
  R14: { M: ['GL-0121'], N1: ['GL-0122'], N2: ['GL-0123'], N3: ['GL-0124'], N4: ['GL-0125'], B: ['GL-0126'], D: ['GL-0127'] },
  R15: { M: ['GL-0134'], M2: ['GL-0131'], N1: ['GL-0135'], N2: ['GL-0132'], N3: ['GL-0133'], B: ['GL-0136'], Bx: ['GL-0137'], 'D@CRM': ['GL-0135'] },
  R20: { M: ['GL-0141'], M2: ['GL-0146'], N1: ['GL-0142'], N2: ['GL-0143'], N3: ['GL-0144'], N4: ['GL-0145'], N6: ['GL-0147'], B: ['GL-0148'], D: ['GL-0149'] },
};
/** The supporting records of each R scenario (not anchors). */
const R_SUPPORT: Readonly<Record<string, readonly string[]>> = {
  R07: ['SC-0101', 'SC-0102', 'SC-0103', 'SC-0104', 'SC-0105', 'SC-0106', 'SC-0107', 'SC-0108', 'SC-0109', 'SC-0110', 'SC-0111', 'SC-0112', 'SC-0113', 'SC-0114', 'SC-0115', 'SC-0116', 'SC-0117', 'SC-0118', 'SC-0119'],
  R12: ['SC-0121', 'SC-0122', 'SC-0123', 'SC-0124', 'SC-0125', 'SC-0126', 'SC-0127'], R13: ['GL-0113', 'HX-0111', 'HX-0112', 'HX-0113', 'HX-0114', 'HX-0115', 'HX-0116', 'HX-0117'], R14: ['GL-0129', 'PF-0111', 'PF-0112', 'PF-0113', 'PF-0114', 'PF-0115', 'PF-0116', 'PF-0117'],
  R15: ['RI-0111', 'RI-0112', 'RI-0113'], R20: ['GL-0150', 'HX-0121', 'HX-0122', 'HX-0123', 'HX-0124', 'HX-0125', 'HX-0126', 'HX-0127', 'HX-0128', 'HX-0129', 'PF-0121', 'PF-0122', 'PF-0123', 'PF-0124', 'PF-0125', 'PF-0126', 'PF-0127', 'PF-0128', 'PF-0129'],
};
const tagMap = (): Record<string, string[]> => {
  const m: Record<string, string[]> = Object.fromEntries(Object.entries(SR_TAGS).map(([k, v]) => [k, [...v]]));
  const add = (id: string, r: string): void => { const l = (m[id] ??= []); if (!l.includes(r)) l.push(r); };
  Object.entries(R_ANCHORS).forEach(([r, c]) => Object.values(c).flat().forEach((id) => { if (!id.startsWith('CUS-')) add(id, r); }));
  Object.entries(R_SUPPORT).forEach(([r, ids]) => ids.forEach((id) => add(id, r)));
  return m;
};
/** Test metadata: record id -> the scenarios (SR-xx of the stress test, R01..R20 of the owner) it serves. Never part of a record. */
export const ENT_DEMO_TAGS: Readonly<Record<string, readonly string[]>> = tagMap();
/** Test metadata: anchor id (a record, or a customer for R07) -> its cases, written `R04:M`. The expected result of each case is checked by an oracle in the tests, not by the generator. */
export const ENT_DEMO_CASES: Readonly<Record<string, readonly string[]>> = (() => {
  const m: Record<string, string[]> = {};
  Object.entries(R_ANCHORS).forEach(([r, c]) => Object.entries(c).forEach(([k, ids]) => ids.forEach((id) => { (m[id] ??= []).push(r + ':' + k); })));
  return m;
})();
export type RData = 'E' | 'P' | 'X';
export interface RSpec { id: string; title: string; scope: string; data: RData; /** what the scenario needs that is not an entity (P6b), or the cases left out */ needs: string[]; /** the demo data that serves it when it is not an entity record (stage 1c): the activity generator */ served?: 'activity' }
/** The 20 scenarios of the owner (docs/rules-scenarios-R01-R20.md): where their data comes from, and the data needs of the ones that wait (rule EN-10). */
export const ENT_R_SPEC: readonly RSpec[] = [
  { id: 'R01', title: 'Idle funds for 90 days', scope: 'Customer', data: 'P', needs: ['cash_balance_min_90d (daily balance history of 90 days, at least)', 'invest_txn_count_90d (investment purchases of 90 days)'], served: 'activity' },
  { id: 'R02', title: 'Equity fund return', scope: 'Product holding', data: 'E', needs: [] },
  { id: 'R03', title: 'Gadget insurance ends', scope: 'Policy', data: 'E', needs: [] },
  { id: 'R04', title: 'Goal late', scope: 'Goal', data: 'E', needs: [] },
  { id: 'R05', title: 'Transaction burst in 24 hours', scope: 'Customer', data: 'P', needs: ['txn_count_24h', 'txn_sum_24h (transactions with a time and an amount)'], served: 'activity' },
  { id: 'R06', title: 'Recurring investment fails for insufficient funds', scope: 'Recurring instruction', data: 'E', needs: [] },
  { id: 'R07', title: 'Repeated complaints', scope: 'Customer', data: 'E', needs: [] },
  { id: 'R08', title: 'Idle funds and falling investment activity', scope: 'Customer', data: 'P', needs: ['cash_balance_min_45d', 'invest_txn_change_pct_60d (investment transactions of 60 days against the 60 before; no baseline is not 0)'], served: 'activity' },
  { id: 'R09', title: 'Equity share high and rising', scope: 'Portfolio', data: 'E', needs: [] },
  { id: 'R10', title: 'Inflow then fast outflow', scope: 'Customer', data: 'P', needs: ['largest inflow of 30 days', 'outflow_ratio_72h', 'outflow_count_72h (transfers in and out with a time; reversals flagged)'], served: 'activity' },
  { id: 'R11', title: 'Large maturity and rising obligations', scope: 'Product holding', data: 'P', needs: ['obligations_change_pct_vs_3_period_avg (the history of recurring obligations; days_to_maturity and maturity_amount already exist)'], served: 'activity' },
  { id: 'R12', title: 'Open claim and a policy about to end', scope: 'Policy (+ Case)', data: 'E', needs: [] },
  { id: 'R13', title: 'Goal shortfall and a linked maturity', scope: 'Goal (+ Holding)', data: 'E', needs: [] },
  { id: 'R14', title: 'Portfolio behind benchmark, goal behind, low cash', scope: 'Goal (+ Portfolio)', data: 'E', needs: [] },
  { id: 'R15', title: 'Goal late with other warning signs', scope: 'Goal + customer features', data: 'E', needs: [] },
  { id: 'R16', title: 'Transaction burst against the history', scope: 'Customer', data: 'P', needs: ['txn_count_24h', 'txn_avg_daily_30d_prior', 'txn_sum_24h', 'the number of days with data in the baseline (at least 14 of 30)'], served: 'activity' },
  { id: 'R17', title: 'Change in the composition of the portfolio', scope: 'Portfolio', data: 'P', needs: ['value_change_pct_30d_adj for the total, the equity and the cash (30-day snapshots by asset class)', 'net outflows of the window (withdrawals, maturity proceeds)', 'a zero starting cash is not computed'], served: 'activity' },
  { id: 'R18', title: 'Failed transactions across days and channels', scope: 'Customer', data: 'P', needs: ['failed_txn_count_7d_net', 'failed_distinct_days_7d', 'failed_distinct_channels_7d', 'a retry-duplicate flag', 'a maintenance and incident calendar'], served: 'activity' },
  { id: 'R19', title: 'Balance difference between sources', scope: 'Data quality', data: 'X', needs: ['the balance of the same account per source', 'the update date of each source'] },
  { id: 'R20', title: 'Composite of goal, maturity, benchmark and liquidity', scope: 'Goal (+ Holding + Portfolio)', data: 'E', needs: ['N5 (the same signal within 14 days): a run concept, tested with the evaluator in stage 2'], served: 'activity' }   // N3 (E and F both false) has its obligations and cash since stage 1c,
];

/** The goals all run 1000 days, the middle one being today: the schedule is at 50 %, so the funded share alone says how far behind a goal is. */
export function entDemo(cus: readonly { id: string }[], today: string): EntData {
  const has = new Set(cus.map((c) => c.id)), keep = <T extends { cid: string }>(a: T[]): T[] => a.filter((x) => has.has(x.cid)), t = (n: number): string => addDays(today, n);
  const g = (id: string, n: number, name: string, kind: GoalKind, target: number, funded: number, status: GoalStatus): Goal => ({ id, cid: C(n), name, kind, targetAmount: target, targetDate: t(500), startDate: t(-500), status, fundedAmount: funded });
  const goals = keep([
    g('GL-0001', 1, 'Retirement plan', 'retirement', 3.0, 0.9, 'active'), g('GL-0002', 1, 'Education fund', 'education', 1.0, 0.5, 'active'),
    g('GL-0003', 2, 'Home purchase', 'home', 2.0, 2.0, 'active'), g('GL-0004', 2, 'Other goal', 'other', 1.0, 0.2, 'cancelled'),
    g('GL-0005', 3, 'Education fund', 'education', 1.0, 0.35, 'active'), g('GL-0006', 3, 'Other goal', 'other', 1.0, 0.44, 'active'),
    g('GL-0007', 4, 'Retirement plan', 'retirement', 1.0, 0.3, 'active'), g('GL-0008', 5, 'Home purchase', 'home', 1.0, 0.3, 'paused'),
  ]);
  const benchmarks: Benchmark[] = [{ id: 'BM-0001', name: 'Synthetic balanced index', ret30: 0.5, ret90: 1.0 }, { id: 'BM-0002', name: 'Synthetic equity index', ret30: 0, ret90: 0 }, { id: 'BM-0003', name: 'Synthetic bond index', ret30: null, ret90: null }];
  const pf = (id: string, n: number, goal: Link, bm: Link, value: number, ret30: number | null, ret90: number | null, risk: number | null, equity: number | null, snaps: PfSnap[], limit: number | null, x: { min?: number | null; valid?: number | null; alloc?: AssetAlloc } = {}): Portfolio =>
    ({ id, cid: C(n), goalLink: goal, benchmarkLink: bm, value, ret30, ret90, risk, alloc: x.alloc ?? (equity == null ? null : { equity, fixedIncome: Math.round((100 - equity) * 0.6), cash: Math.round((100 - equity) * 0.3), other: Math.round((100 - equity - Math.round((100 - equity) * 0.6) - Math.round((100 - equity) * 0.3)) * 10) / 10 }), snaps, policyLimitEquityPct: limit, cashReserveMinimum: x.min ?? null, riskProfileValidUntil: x.valid == null ? null : t(x.valid) });
  const sn = (ago: number, risk: number | null, equity: number | null): PfSnap => ({ date: t(-ago), risk, equity });
  const portfolios = keep([
    pf('PF-0001', 1, L.id('GL-0001'), L.id('BM-0001'), 3.0, -2, -5, 4, 75, [sn(90, 3, 55), sn(30, 4, 70)], 70),
    pf('PF-0002', 1, L.id('GL-0002'), L.id('BM-0001'), 1.0, 0.5, 2.0, 3, 40, [sn(95, 3, 40)], 60),
    pf('PF-0003', 2, L.none, L.id('BM-0002'), 2.0, -1, -4, 4, 72, [sn(90, 4, 70)], 80),
    pf('PF-0004', 4, L.id('GL-0007'), L.na, 2.5, -1, -3, 3, 50, [sn(91, 2, 45)], null),
    pf('PF-0005', 3, L.id('GL-0005'), L.id('BM-0003'), 0.5, 0.2, 1.0, 2, 30, [], 50),
    pf('PF-0006', 5, L.na, L.id('BM-0001'), 1.5, 0.5, 1.0, 3, 70, [sn(90, 3, 55)], 70),
    pf('PF-0007', 6, L.none, L.none, 0.8, 1, 3.0, 2, 60, [sn(30, 2, 58)], 65),
  ]);
  const klass = (code: string): AssetClass => (code.startsWith('TD') ? 'deposit' : code.startsWith('FI') ? 'bond' : 'other');
  const hx = (id: string, n: number, code: string, goal: Link, mat: number | null, amt: number | null, instr: MatInstr | null, cls?: AssetClass, ret: number | null = null): HoldingX =>
    ({ id, cid: C(n), productCode: code, goalLink: goal, maturityDate: mat == null ? null : t(mat), maturityAmount: amt, instruction: instr, assetClass: cls ?? klass(code), return30dPct: ret });
  const holdings = keep([
    hx('HX-0001', 1, 'TD-12M', L.id('GL-0001'), 10, 0.8, 'none'), hx('HX-0002', 1, 'TD-6M', L.id('GL-0002'), 12, 0.2, 'none'), hx('HX-0003', 1, 'FI-3Y', L.none, 15, 0.3, 'none'),
    hx('HX-0004', 4, 'TD-12M', L.id('GL-0007'), 21, 0.35, 'reinvest'), hx('HX-0005', 4, 'FI-3Y', L.id('GL-0007'), 30, 0.1, 'none'), hx('HX-0006', 3, 'TD-6M', L.id('GL-0005'), 14, 0.25, null),
    hx('HX-0007', 2, 'TD-12M', L.id('GL-0003'), 9, 0.3, 'none'), hx('HX-0008', 5, 'TD-6M', L.na, 14, 0.2, 'none'), hx('HX-0009', 6, 'MF-BAL', L.none, null, null, null),
    hx('HX-0010', 7, 'TD-3M', L.none, -3, 0.2, 'redeem'), hx('HX-0011', 1, 'MF-BAL', L.none, null, null, null), hx('HX-0012', 4, 'MF-BAL', L.none, null, null, null),
  ]);
  const ex = (...a: [number, boolean, FailReason?][]): RiExec[] => a.map(([ago, ok, reason]) => ({ date: t(-ago), ok, ...(reason ? { reason } : {}) }));
  const ri = (id: string, n: number, link: Link, inst: number, status: RecurringInstruction['status'], history: RiExec[]): RecurringInstruction => ({ id, cid: C(n), productCode: 'MF-BAL', holdingLink: link, installment: inst, schedule: { freq: 'monthly', day: 5 }, status, history });
  const instructions = keep([
    ri('RI-0001', 1, L.id('HX-0011'), 2.0, 'active', ex([90, true], [60, true], [30, false], [2, false])), ri('RI-0002', 2, L.na, 0.1, 'active', ex([60, true], [30, true], [5, false])),
    ri('RI-0003', 3, L.none, 0.5, 'active', ex([60, true], [30, false], [2, false])), ri('RI-0004', 4, L.id('HX-0012'), 0.5, 'active', ex([60, false], [30, false])),
    ri('RI-0005', 5, L.none, 0.5, 'paused', ex([60, false], [30, false])), ri('RI-0006', 6, L.id('HX-0009'), 0.2, 'active', []),
    ri('RI-0007', 7, L.none, 0.2, 'active', ex([30, true])), ri('RI-0008', 8, L.none, 0.1, 'cancelled', ex([90, true])),
  ]);
  const pl = (id: string, n: number, kind: InsurancePolicy['kind'], status: InsurancePolicy['status'], start: number, end: number | null, renewal: InsurancePolicy['renewal'], repl: string | null, sync = true, type?: PolicyType): InsurancePolicy =>
    ({ id, cid: C(n), kind, type: type ?? (kind === 'life' ? 'life' : kind === 'health' ? 'health' : 'other'), status, startDate: t(start), endDate: end == null ? null : t(end), renewal, replacementPolicyId: repl, caseSync: sync });
  const policies = keep([
    pl('PL-0001', 1, 'life', 'active', -700, 20, 'none', null), pl('PL-0002', 2, 'property', 'active', -300, 20, 'confirmed', null), pl('PL-0003', 3, 'health', 'active', -300, 60, 'none', null),
    pl('PL-0004', 4, 'property', 'active', -335, 30, 'processing', null), pl('PL-0005', 5, 'life', 'active', -355, 10, 'none', 'PL-0006'), pl('PL-0006', 5, 'life', 'active', 11, 376, 'none', null),
    pl('PL-0007', 6, 'other', 'active', -340, 25, null, null, false), pl('PL-0008', 7, 'property', 'expired', -370, -5, 'none', null),
  ]);
  const sc = (id: string, n: number, pol: Link, channel: ServiceCase['channel'], category: string, status: ServiceCase['status'], opened: number, resolved: number | null, sla: number | null, type: CaseType = 'complaint'): ServiceCase =>
    ({ id, cid: C(n), policyLink: pol, type, channel, category, status, opened: t(-opened), resolved: resolved == null ? null : t(-resolved), slaDays: sla });
  const cases = keep([
    sc('SC-0001', 1, L.id('PL-0001'), 'phone', 'claim-status', 'open', 10, null, 5), sc('SC-0002', 1, L.id('PL-0001'), 'email', 'claim-status', 'open', 8, null, 5), sc('SC-0003', 1, L.id('PL-0001'), 'branch', 'billing', 'open', 3, null, 5),
    sc('SC-0004', 2, L.id('PL-0002'), 'phone', 'service-request', 'resolved', 20, 12, 7), sc('SC-0005', 3, L.none, 'email', 'service-request', 'open', 9, null, 7), sc('SC-0006', 4, L.id('PL-0004'), 'app', 'billing', 'in_progress', 7, null, null),
    sc('SC-0007', 5, L.na, 'phone', 'service-request', 'open', 12, null, 10), sc('SC-0008', 4, L.id('PL-0004'), 'phone', 'billing', 'open', 6, null, 6),
  ]);
  /* ---- the records of the scenarios R01 to R20 (rule EN-10): CUS-0009 to CUS-0019 ---- */
  const T3 = (id: string, n: number, funded: number, status: GoalStatus = 'active', target = 1.0): Goal => ({ ...g(id, n, 'Goal', 'other', target, funded, status) });
  // a goal runs 1000 days with today in the middle: it is behind by 500 - 10 x (funded %) days; funded 0.44 = 60 days, 0.425 = 75, 0.46 = 40, 0.48 = 20, 0.47 = 30, 0.471 = 29, 0.455 = 45, 0.35 = 15 points, 0.3 = 20 points
  const rGoals = keep([
    T3('GL-0101', 19, 0.425), T3('GL-0102', 19, 0.46), T3('GL-0103', 19, 0.41, 'cancelled'), T3('GL-0104', 19, 0.44), T3('GL-0105', 19, 0.441), { ...T3('GL-0106', 19, 0.5), targetDate: t(-500) },   // R04 (the last one has no schedule)
    T3('GL-0111', 19, 0.6), T3('GL-0112', 19, 0.6), T3('GL-0113', 19, 0.99), T3('GL-0114', 19, 0.6), T3('GL-0115', 19, 1.0), T3('GL-0116', 19, 0.6), T3('GL-0117', 19, 0.7), T3('GL-0118', 13, 0.6),   // R13
    T3('GL-0121', 19, 0.3), T3('GL-0122', 19, 0.3), T3('GL-0123', 19, 0.5), T3('GL-0124', 19, 0.3), T3('GL-0125', 19, 0.3), T3('GL-0126', 19, 0.35), T3('GL-0127', 19, 0.3), T3('GL-0129', 19, 0.5),   // R14
    T3('GL-0131', 9, 0.46), T3('GL-0132', 10, 0.48), T3('GL-0133', 14, 0.46), T3('GL-0134', 15, 0.46), T3('GL-0135', 16, 0.46), T3('GL-0136', 17, 0.47), T3('GL-0137', 18, 0.471),   // R15
    T3('GL-0141', 19, 0.44), T3('GL-0142', 19, 0.44), T3('GL-0143', 19, 0.44), T3('GL-0144', 19, 0.44), T3('GL-0145', 19, 0.44), T3('GL-0146', 19, 0.44), T3('GL-0147', 19, 0.44), T3('GL-0148', 19, 0.455), T3('GL-0149', 19, 0.44), T3('GL-0150', 19, 0.5),   // R20
  ]);
  const A5: AssetAlloc = { equity: 60, fixedIncome: 30, cash: 5, other: 5 };   // a cash share of 5 %: a portfolio of 2.0 holds 0.1
  const sn9 = (eq: number | null): PfSnap[] => [sn(90, 3, eq)];
  const rPortfolios = keep([
    pf('PF-0101', 11, L.none, L.none, 2.0, 1, 3, 3, 75, sn9(55), 80, { valid: -10 }), pf('PF-0102', 11, L.none, L.none, 2.0, 1, 3, 3, 75, sn9(55), 70, { valid: 100 }), pf('PF-0103', 11, L.none, L.none, 2.0, 1, 3, 3, 75, sn9(70), 80, { valid: -10 }),
    pf('PF-0104', 11, L.none, L.none, 2.0, 1, 3, 3, 75, sn9(55), 80, { valid: 100 }), pf('PF-0105', 11, L.none, L.none, 2.0, 1, 3, 3, 70, sn9(55), 80, { valid: -10 }), pf('PF-0106', 11, L.none, L.none, 2.0, 1, 3, 3, 69.9, sn9(54.9), 80, { valid: -10 }),
    pf('PF-0107', 11, L.none, L.none, 2.0, 1, 3, 3, 75, [], 80, { valid: -10 }),   // R09
    pf('PF-0111', 19, L.id('GL-0121'), L.id('BM-0001'), 2.0, -1, -3, 3, 60, [], null, { min: 0.2, alloc: A5 }), pf('PF-0112', 19, L.id('GL-0122'), L.id('BM-0001'), 2.0, 1, 2, 3, 60, [], null, { min: 0.2, alloc: A5 }),
    pf('PF-0113', 19, L.id('GL-0123'), L.id('BM-0001'), 2.0, -1, -3, 3, 60, [], null, { min: 0.2, alloc: A5 }), pf('PF-0114', 19, L.id('GL-0124'), L.id('BM-0001'), 2.0, -1, -3, 3, 60, [], null, { min: 0.05, alloc: A5 }),
    pf('PF-0115', 19, L.id('GL-0129'), L.id('BM-0001'), 2.0, -1, -3, 3, 60, [], null, { min: 0.2, alloc: A5 }), pf('PF-0116', 19, L.id('GL-0126'), L.id('BM-0001'), 2.0, -1, -2, 3, 60, [], null, { min: 0.2, alloc: A5 }),
    pf('PF-0117', 19, L.id('GL-0127'), L.na, 2.0, -1, -3, 3, 60, [], null, { min: 0.2, alloc: A5 }),   // R14
    pf('PF-0121', 19, L.id('GL-0141'), L.id('BM-0001'), 2.0, -1, -1, 3, 60, [], null, { min: 0.2, alloc: A5 }), pf('PF-0122', 19, L.id('GL-0142'), L.id('BM-0001'), 2.0, -1, -1, 3, 60, [], null, { min: 0.2, alloc: A5 }),
    pf('PF-0123', 19, L.id('GL-0143'), L.id('BM-0001'), 2.0, 1, 3, 3, 60, [], null, { min: 0.2, alloc: A5 }), pf('PF-0124', 19, L.id('GL-0144'), L.id('BM-0001'), 2.0, -1, -1, 3, 60, [], null, { min: 0.05, alloc: A5 }),
    pf('PF-0125', 19, L.id('GL-0145'), L.id('BM-0001'), 2.0, -1, -1, 3, 60, [], null, { min: 0.2, alloc: A5 }), pf('PF-0126', 19, L.id('GL-0146'), L.id('BM-0001'), 2.0, -1, -1, 3, 60, [], null, { min: 0.2, alloc: A5 }),
    pf('PF-0127', 19, L.id('GL-0147'), L.id('BM-0001'), 2.0, -1, -1, 3, 60, [], null, { min: 0.2, alloc: A5 }), pf('PF-0128', 19, L.id('GL-0148'), L.id('BM-0001'), 2.0, -1, -1, 3, 60, [], null, { min: 0.2, alloc: A5 }),
    pf('PF-0129', 19, L.id('GL-0149'), L.na, 2.0, -1, -1, 3, 60, [], null, { min: 0.2, alloc: A5 }),   // R20
  ]);
  const rHoldings = keep([
    hx('HX-0101', 11, 'EQ-FUND', L.none, null, null, null, 'equity_fund', -3.5), hx('HX-0102', 11, 'EQ-FUND', L.none, null, null, null, 'equity_fund', -2.0), hx('HX-0103', 11, 'EQ-FUND', L.none, null, null, null, 'equity_fund', -1.9),
    hx('HX-0104', 11, 'EQ-FUND', L.none, null, null, null, 'equity_fund', 1.0), hx('HX-0105', 11, 'BOND-FUND', L.none, null, null, null, 'bond', -5.0), hx('HX-0106', 11, 'EQ-FUND', L.none, null, null, null, 'equity_fund', null),   // R02
    hx('HX-0111', 19, 'TD-6M', L.id('GL-0111'), 15, 0.15, 'none'), hx('HX-0112', 19, 'TD-6M', L.id('GL-0113'), 15, 0.15, 'none'), hx('HX-0113', 19, 'TD-6M', L.id('GL-0114'), 15, 0.08, 'none'), hx('HX-0114', 19, 'TD-6M', L.id('GL-0115'), 15, 0.15, 'none'),
    hx('HX-0115', 19, 'TD-6M', L.id('GL-0116'), 40, 0.15, 'none'), hx('HX-0116', 19, 'TD-6M', L.id('GL-0117'), 21, 0.09, 'none'), hx('HX-0117', 13, 'TD-6M', L.na, 15, 0.15, 'none'),   // R13
    hx('HX-0121', 19, 'TD-6M', L.id('GL-0141'), 15, 0.2, 'none'), hx('HX-0122', 19, 'TD-6M', L.id('GL-0150'), 15, 0.2, 'none'), hx('HX-0123', 19, 'TD-6M', L.id('GL-0143'), 15, 0.2, 'none'), hx('HX-0124', 19, 'TD-6M', L.id('GL-0144'), 15, 0.2, 'none'),
    hx('HX-0125', 19, 'TD-6M', L.id('GL-0145'), 15, 0.2, 'reinvest'), hx('HX-0126', 19, 'TD-6M', L.id('GL-0146'), 10, 0.2, 'none'), hx('HX-0127', 19, 'TD-6M', L.id('GL-0147'), 10, 0.2, 'reinvest'), hx('HX-0128', 19, 'TD-6M', L.id('GL-0148'), 21, 0.2, 'none'),
    hx('HX-0129', 19, 'TD-6M', L.id('GL-0149'), 15, 0.2, 'none'),   // R20
  ]);
  const I = 'insufficient_funds' as const, X = 'technical' as const;
  const rInstructions = keep([
    ri('RI-0101', 19, L.none, 0.5, 'active', ex([60, true], [30, false, I], [3, false, I])), ri('RI-0102', 19, L.none, 0.5, 'active', ex([60, true], [30, true], [3, false, I])), ri('RI-0103', 19, L.none, 0.5, 'active', ex([60, true], [30, false, X], [3, false, X])),
    ri('RI-0104', 19, L.none, 0.5, 'paused', ex([30, false, I], [3, false, I])), ri('RI-0105', 19, L.none, 0.5, 'active', ex([90, true], [30, false, I], [3, false, I])), ri('RI-0106', 19, L.none, 0.5, 'active', ex([60, false, I], [30, true], [3, false, I])),
    ri('RI-0107', 19, L.none, 0.5, 'active', []),   // R06
    ri('RI-0111', 15, L.none, 0.5, 'active', ex([40, true], [10, false, I])), ri('RI-0112', 17, L.none, 0.5, 'active', ex([10, false, I])), ri('RI-0113', 18, L.none, 0.5, 'active', ex([10, false, I])),   // R15
  ]);
  const rPolicies = keep([
    pl('PL-0101', 12, 'other', 'active', -300, 20, 'none', null, true, 'gadget'), pl('PL-0102', 12, 'other', 'active', -300, 45, 'none', null, true, 'gadget'), pl('PL-0103', 12, 'other', 'active', -300, 20, 'confirmed', null, true, 'gadget'),
    pl('PL-0104', 12, 'other', 'active', -300, 30, 'none', null, true, 'gadget'), pl('PL-0105', 12, 'other', 'active', -300, 31, 'none', null, true, 'gadget'), pl('PL-0106', 12, 'life', 'active', -300, 20, 'none', null),
    pl('PL-0107', 12, 'other', 'active', -300, null, 'none', null, true, 'gadget'),   // R03
    pl('PL-0111', 19, 'other', 'active', -300, 15, 'none', null), pl('PL-0112', 19, 'other', 'active', -300, 15, 'none', null), pl('PL-0113', 19, 'other', 'active', -300, 15, 'none', null), pl('PL-0114', 19, 'other', 'active', -300, 15, 'confirmed', null),
    pl('PL-0115', 19, 'other', 'active', -300, 15, 'none', null), pl('PL-0116', 19, 'other', 'active', -300, 30, 'none', null), pl('PL-0117', 19, 'other', 'active', -300, 30, 'none', null), pl('PL-0118', 19, 'other', 'active', -300, 15, 'none', null, false),   // R12
  ]);
  const rCases = keep([
    sc('SC-0101', 9, L.none, 'phone', 'billing', 'open', 20, null, 7), sc('SC-0102', 9, L.none, 'email', 'billing', 'open', 12, null, 7), sc('SC-0103', 9, L.none, 'branch', 'claim-status', 'resolved', 8, 2, 7), sc('SC-0104', 9, L.none, 'app', 'service-request', 'resolved', 5, 1, 7),
    sc('SC-0105', 10, L.none, 'phone', 'billing', 'open', 10, null, 7), sc('SC-0106', 10, L.none, 'email', 'billing', 'open', 4, null, 7),
    sc('SC-0107', 11, L.none, 'phone', 'billing', 'open', 9, null, 7), sc('SC-0108', 11, L.none, 'email', 'claim-status', 'open', 6, null, 7), sc('SC-0109', 11, L.none, 'app', 'service-request', 'open', 3, null, 7),
    sc('SC-0110', 12, L.none, 'phone', 'billing', 'open', 9, null, 7), sc('SC-0111', 12, L.none, 'email', 'billing', 'open', 5, null, 7), sc('SC-0112', 12, L.none, 'phone', 'claim-status', 'open', 8, null, 7, 'claim'), sc('SC-0113', 12, L.none, 'email', 'claim-status', 'open', 4, null, 7, 'claim'),
    sc('SC-0114', 13, L.none, 'phone', 'billing', 'resolved', 30, 25, 7), sc('SC-0115', 13, L.none, 'email', 'billing', 'resolved', 10, 7, 7), sc('SC-0116', 13, L.none, 'app', 'service-request', 'resolved', 5, 3, 7),
    sc('SC-0117', 14, L.none, 'phone', 'billing', 'resolved', 31, 27, 7), sc('SC-0118', 14, L.none, 'email', 'billing', 'resolved', 6, 3, 7), sc('SC-0119', 14, L.none, 'app', 'service-request', 'resolved', 4, 2, 7),   // R07
    sc('SC-0121', 19, L.id('PL-0111'), 'phone', 'claim-status', 'open', 10, null, 14, 'claim'), sc('SC-0122', 19, L.id('PL-0112'), 'phone', 'claim-status', 'open', 3, null, 14, 'claim'), sc('SC-0123', 19, L.id('PL-0113'), 'phone', 'claim-status', 'resolved', 20, 12, 14, 'claim'),
    sc('SC-0124', 19, L.id('PL-0114'), 'phone', 'claim-status', 'open', 10, null, 14, 'claim'), sc('SC-0125', 19, L.none, 'phone', 'claim-status', 'open', 10, null, 14, 'claim'), sc('SC-0126', 19, L.id('PL-0116'), 'phone', 'claim-status', 'open', 7, null, 14, 'claim'),
    sc('SC-0127', 19, L.id('PL-0117'), 'phone', 'claim-status', 'open', 6, null, 14, 'claim'),   // R12
  ]);
  return { ...emptyEnt(), goals: [...goals, ...rGoals], portfolios: [...portfolios, ...rPortfolios], benchmarks, holdings: [...holdings, ...rHoldings], instructions: [...instructions, ...rInstructions], policies: [...policies, ...rPolicies], cases: [...cases, ...rCases] };
}
