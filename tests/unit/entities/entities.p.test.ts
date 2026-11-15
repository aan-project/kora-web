// Rule guards: the activity data, the Block A features and the demo data of the P scenarios R01, R05, R08, R10, R11, R16, R17, R18 (P6c stage 1c; ids: docs/design-system/rules-register.md, EN-11 and EN-12;
// spec: docs/rules-scenarios-R01-R20.md, features: docs/rules-derived-features.md). The expected result of each case comes from an oracle written here from the scenario text (three-valued: true / false / null = cannot be
// decided) and from the values the design of each case fixes (the table EXPECT); the generator and the feature functions are never the source of an expectation.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { setToday } from '../../../src/domain/time';
import {
  ACT_DEMO_CASES, ACT_DEMO_CUSTOMERS, ACT_DEMO_TAGS, ACT_FEATURES, ACT_R20_CUSTOMER, ENT_R_SPEC, actDemo, actFeaturesOf, emptyAct, entFeaturesOf,
  type ActData, type Channel, type Txn, type TxKind,
} from '../../../src/domain/entities';

const T0 = '2026-10-03', D = createSeed();
const day = (ago: number): string => { const x = new Date(T0 + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - ago); return x.toISOString().slice(0, 10); };
const val = (r: { ok: boolean; v?: unknown; why?: string }): unknown => (r.ok ? r.v : 'NA:' + r.why);
const A = actDemo(T0);
const F = (cid: string, name: string, a: ActData = A, extra: object = {}): unknown => val((actFeaturesOf(cid, { a, today: T0, ...extra }) as Record<string, { ok: boolean; v?: unknown; why?: string }>)[name]!);
afterEach(() => { setToday('2026-10-03'); vi.restoreAllMocks(); });

let seq = 0;
const tx = (cid: string, ago: number, hm: string, kind: TxKind, amount: number, o: { status?: 'settled' | 'failed'; channel?: Channel; reversal?: boolean; logicalId?: string } = {}): Txn => ({ id: 'T' + ++seq, cid, at: day(ago) + 'T' + hm, kind, amount, status: o.status ?? 'settled', channel: o.channel ?? 'mobile', ...(o.reversal ? { reversal: true } : {}), ...(o.logicalId ? { logicalId: o.logicalId } : {}) });
const mk = (o: Partial<ActData> = {}, from: number | null = 200): ActData => ({ ...emptyAct(), cover: [{ cid: 'X', txnFrom: from === null ? null : day(from), oblFrom: day(200), dueSync: true }], ...o });

describe('Activity features: windows, coverage and the principle of DQ (EN-11)', () => {
  it('[EN-11] the lowest balance needs a balance for every day of the window; a gap or a short history is not available; Rp49.999.999 is below Rp50.000.000', () => {
    const rows = (n: number, f: (g: number) => number = () => 0.08) => Array.from({ length: n }, (_, g) => ({ cid: 'X', date: day(g), cash: f(g) }));
    expect(F('X', 'cash_balance_min_90d', mk({ balances: rows(90) }))).toBe(0.08); expect(F('X', 'cash_balance_min_90d', mk({ balances: rows(89) }))).toBe('NA:history');
    expect(F('X', 'cash_balance_min_90d', mk({ balances: rows(90).filter((r) => r.date !== day(40)) }))).toBe('NA:history');   // a day without a balance
    expect(F('X', 'cash_balance_min_90d', mk({ balances: rows(90, (g) => (g === 3 ? 0.049999999 : 0.08)) }))).toBe(0.049999999); expect(0.049999999 < 0.05).toBe(true);
    expect(F('X', 'cash_balance_min_45d', mk({ balances: rows(45, (g) => (g === 44 ? 0.5 : 0.7)) }))).toBe(0.5); expect(F('X', 'cash_balance_min_45d', mk({ balances: rows(44) }))).toBe('NA:history');
    expect(F('X', 'cash_balance_min_45d', mk({ balances: rows(45, () => 0) }))).toBe(0);   // a real 0 balance is a value
    expect(F('X', 'cash_available', mk({ balances: rows(3) }))).toBe(0.08); expect(F('X', 'cash_available', mk({ balances: rows(3).slice(1) }))).toBe('NA:missing');
  });
  it('[EN-11] investment purchases: the count needs transactions reported for 90 days (none counted is a real 0); the change is on the amount, 60 days against the 60 before; nothing before is "zero", not -100 %', () => {
    const p = (ago: number, amt: number) => tx('X', ago, '10:00', 'investment_purchase', amt);
    expect(F('X', 'invest_txn_count_90d', mk({ txns: [] }))).toBe(0); expect(F('X', 'invest_txn_count_90d', mk({ txns: [p(89, 0.1), p(90, 0.1), p(0, 0.1)] }))).toBe(2);   // day 89 is inside, day 90 is not
    expect(F('X', 'invest_txn_count_90d', mk({ txns: [] }, 89))).toBe(0); expect(F('X', 'invest_txn_count_90d', mk({ txns: [] }, 88))).toBe('NA:history');   // reported from 89 days ago covers the window
    expect(F('X', 'invest_txn_count_90d', mk({ txns: [] }, null))).toBe('NA:history');
    expect(F('X', 'invest_txn_count_90d', mk({ txns: [tx('X', 5, '10:00', 'investment_purchase', 0.1, { status: 'failed' }), tx('X', 5, '10:00', 'investment_purchase', 0.1, { reversal: true }), tx('X', 5, '10:00', 'payment', 0.1)] }))).toBe(0);   // only settled purchases that are not reversals
    expect(F('X', 'invest_txn_change_pct_60d', mk({ txns: [p(100, 1), p(30, 0.5)] }))).toBe(-50); expect(F('X', 'invest_txn_change_pct_60d', mk({ txns: [p(100, 1), p(30, 0.501)] }))).toBe(-49.9);
    expect(F('X', 'invest_txn_change_pct_60d', mk({ txns: [p(100, 0.4), p(30, 0.8)] }))).toBe(100); expect(F('X', 'invest_txn_change_pct_60d', mk({ txns: [p(100, 1)] }))).toBe(-100);   // nothing in the last 60 days is a real -100 %
    expect(F('X', 'invest_txn_change_pct_60d', mk({ txns: [p(30, 0.5)] }))).toBe('NA:zero'); expect(F('X', 'invest_txn_change_pct_60d', mk({ txns: [p(100, 1), p(30, 0.5)] }, 118))).toBe('NA:history');
    expect(F('X', 'invest_txn_change_pct_60d', mk({ txns: [p(100, 1), p(30, 0.5)] }, 119))).toBe(-50);
  });
  it('[EN-11] transactions in 24 hours are the ones of the demo date; settled and not reversed only; a day without data is not available, no transaction is a real 0; the amount is exact to the rupiah', () => {
    const t = (hm: string, amt: number, o: Parameters<typeof tx>[5] = {}) => tx('X', 0, hm, 'payment', amt, o);
    const a = mk({ txns: [t('08:00', 0.01), t('23:59', 0.000000001), t('09:00', 0.5, { status: 'failed' }), t('09:00', 0.5, { reversal: true }), tx('X', 1, '23:59', 'payment', 0.7)] });
    expect([F('X', 'txn_count_24h', a), F('X', 'txn_sum_24h', a)]).toEqual([2, 0.010000001]);   // yesterday at 23:59 is not today
    expect([F('X', 'txn_count_24h', mk({ txns: [] })), F('X', 'txn_sum_24h', mk({ txns: [] }))]).toEqual([0, 0]); expect(F('X', 'txn_count_24h', mk({ txns: [] }, null))).toBe('NA:history'); expect(F('X', 'txn_sum_24h', mk({ txns: [] }, null))).toBe('NA:history');
    expect(F('X', 'txn_sum_24h', mk({ txns: Array.from({ length: 10 }, (_, i) => t('08:0' + i, 0.01)).concat([t('12:00', 0.000000001)]) }))).toBe(0.100000001);
  });
  it('[EN-11] the daily average of the 30 days before needs at least 14 covered days (13 is not available); the velocity is the count over that average, exact; a zero average is "zero", not infinity', () => {
    const prior = (n: number, span: number) => Array.from({ length: n }, (_, i) => tx('X', 1 + (i % span), '10:00', 'payment', 0.001)), today = (n: number) => Array.from({ length: n }, (_, i) => tx('X', 0, '08:0' + (i % 10), 'payment', 0.01));
    const f = (n: number, p: number, span: number, from: number) => mk({ txns: [...today(n), ...prior(p, span)] }, from);
    expect(F('X', 'txn_avg_daily_30d_prior', f(0, 100, 30, 130))).toBe(3.333333333); expect(F('X', 'txn_velocity_ratio_24h', f(10, 100, 30, 130))).toBe(3);   // 10 / (100 / 30) = exactly 3.0
    expect(F('X', 'txn_velocity_ratio_24h', f(10, 101, 30, 130))).toBe(2.970297030); expect(F('X', 'txn_velocity_ratio_24h', f(9, 90, 30, 130))).toBe(3);
    expect(F('X', 'txn_avg_daily_30d_prior', f(0, 70, 14, 14))).toBe(5); expect(F('X', 'txn_avg_daily_30d_prior', f(0, 70, 13, 13))).toBe('NA:history'); expect(F('X', 'txn_velocity_ratio_24h', f(15, 70, 13, 13))).toBe('NA:history');   // 14 covered days is a baseline, 13 is not
    expect(F('X', 'txn_avg_daily_30d_prior', f(0, 0, 30, 130))).toBe(0); expect(F('X', 'txn_velocity_ratio_24h', f(5, 0, 30, 130))).toBe('NA:zero'); expect(F('X', 'txn_avg_daily_30d_prior', mk({ txns: [] }, null))).toBe('NA:history');
  });
  it('[EN-11] the largest inflow of 30 days and the outflow in the 72 hours after it: 72 hours is inclusive, a later one is not; reversals are left out; no inflow is a real 0 inflow and "none" for the ratio; unreported history is not available', () => {
    const i = (ago: number, amt: number, o: Parameters<typeof tx>[5] = {}) => tx('X', ago, '10:00', 'transfer_in', amt, o), o = (ago: number, hm: string, amt: number, o2: Parameters<typeof tx>[5] = {}) => tx('X', ago, hm, 'transfer_out', amt, o2);
    const base = [i(2, 0.2), o(2, '10:00', 0.05), o(1, '10:00', 0.05), o(0, '10:00', 0.06)];
    expect([F('X', 'largest_inflow_30d', mk({ txns: base })), F('X', 'outflow_ratio_72h', mk({ txns: base })), F('X', 'outflow_count_72h', mk({ txns: base }))]).toEqual([0.2, 0.8, 3]);
    const at72 = [i(3, 0.2), o(0, '10:00', 0.1), o(0, '10:01', 0.1)];   // the inflow at 3 days ago 10:00: 72 hours end today at 10:00
    expect([F('X', 'outflow_count_72h', mk({ txns: at72 })), F('X', 'outflow_ratio_72h', mk({ txns: at72 }))]).toEqual([1, 0.5]);
    const rev = [i(2, 0.2), o(2, '12:00', 0.2, { reversal: true }), i(1, 0.9, { reversal: true })]; expect([F('X', 'largest_inflow_30d', mk({ txns: rev })), F('X', 'outflow_count_72h', mk({ txns: rev }))]).toEqual([0.2, 0]);
    expect([F('X', 'largest_inflow_30d', mk({ txns: [i(29, 0.3), i(30, 0.9)] })), F('X', 'largest_inflow_30d', mk({ txns: [] })), F('X', 'outflow_ratio_72h', mk({ txns: [] })), F('X', 'outflow_count_72h', mk({ txns: [] }))]).toEqual([0.3, 0, 'NA:none', 'NA:none']);
    expect([F('X', 'largest_inflow_30d', mk({ txns: base }, 10)), F('X', 'outflow_ratio_72h', mk({ txns: base }, 10)), F('X', 'largest_inflow_30d', mk({ txns: base }, 29))]).toEqual(['NA:history', 'NA:history', 0.2]);
  });
  it('[EN-11] obligations: the change of the last 30 days against the average of 3 earlier periods needs 120 days of history; a zero average is "zero"; the schedule due in 30 days needs the schedule to be reported (none due is a real 0)', () => {
    const p = (ago: number, amt: number) => ({ id: 'O' + ++seq, cid: 'X', date: day(ago), amount: amt, paid: true }), due = (ahead: number, amt: number) => { const x = new Date(T0 + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + ahead); return { id: 'O' + ++seq, cid: 'X', date: x.toISOString().slice(0, 10), amount: amt, paid: false }; };
    const o = (p0: number, from = 200) => ({ ...mk({ obligations: [p(10, p0), p(40, 1), p(70, 1), p(100, 1)] }), cover: [{ cid: 'X', txnFrom: day(200), oblFrom: day(from), dueSync: true }] });
    expect(F('X', 'obligations_change_pct_vs_3_period_avg', o(1.3))).toBe(30); expect(F('X', 'obligations_change_pct_vs_3_period_avg', o(1.299))).toBe(29.9); expect(F('X', 'obligations_change_pct_vs_3_period_avg', o(0.5))).toBe(-50);
    expect(F('X', 'obligations_change_pct_vs_3_period_avg', o(1.3, 119))).toBe(30); expect(F('X', 'obligations_change_pct_vs_3_period_avg', o(1.3, 118))).toBe('NA:history');
    expect(F('X', 'obligations_change_pct_vs_3_period_avg', { ...mk({ obligations: [p(10, 1)] }) })).toBe('NA:zero');   // the average of the three periods before is 0
    const d = mk({ obligations: [due(0, 0.1), due(30, 0.2), due(31, 0.5), p(5, 0.7)] }); expect(F('X', 'obligations_due_30d', d)).toBe(0.3); expect(F('X', 'obligations_due_30d', mk({ obligations: [] }))).toBe(0);
    expect(F('X', 'obligations_due_30d', { ...mk({ obligations: [] }), cover: [{ cid: 'X', txnFrom: null, oblFrom: null, dueSync: false }] })).toBe('NA:missing');
  });
  it('[EN-11] the value change is net of the outflows and per class; no snapshot 30 days ago is not available (history), a zero start is "zero", the outflows after the start explain a fall', () => {
    const s = (ago: number, eq: number, fi: number, cash: number) => ({ cid: 'X', date: day(ago), equity: eq, fixedIncome: fi, cash, other: 0 }), w = (ago: number, amt: number, cls: 'equity' | 'cash' = 'equity') => ({ cid: 'X', date: day(ago), amount: amt, cls, kind: 'withdrawal' as const });
    const f = (snaps: ReturnType<typeof s>[], flows: ReturnType<typeof w>[] = []) => [F('X', 'value_change_pct_30d_adj_total', mk({ snaps, flows })), F('X', 'value_change_pct_30d_adj_equity', mk({ snaps, flows })), F('X', 'value_change_pct_30d_adj_cash', mk({ snaps, flows }))];
    expect(f([s(30, 0.5, 0.3, 0.2), s(0, 0.35, 0.15, 0.3)])).toEqual([-20, -30, 50]); expect(f([s(30, 0.5, 0.3, 0.2), s(0, 0.35, 0.151, 0.3)])[0]).toBe(-19.9);
    expect(f([s(30, 0.5, 0.3, 0.2), s(0, 0.3, 0.13, 0.32)], [w(10, 0.2)])).toEqual([-5, 0, 60]);   // the equity that left is added back
    expect(f([s(30, 0.5, 0.3, 0.2), s(0, 0.3, 0.13, 0.32)], [w(31, 0.2)])[1]).toBe(-40);   // an outflow before the start is not in the window
    expect(f([s(0, 0.3, 0.13, 0.32)])).toEqual(['NA:history', 'NA:history', 'NA:history']); expect(f([s(61, 0.5, 0.3, 0.2), s(0, 0.3, 0.13, 0.32)])[0]).toBe('NA:history'); expect(f([s(45, 0.5, 0.3, 0.2), s(0, 0.5, 0.3, 0.2)])[0]).toBe(0);
    expect(f([s(30, 0.5, 0.5, 0), s(0, 0.3, 0.4, 0.1)])).toEqual([-20, -40, 'NA:zero']); expect(f([s(30, 0.5, 0.3, 0.2)])[0]).toBe('NA:missing');
  });
  it('[EN-11] failed transactions: 7 days net of the retries of one logical transaction (the first attempt counts) and of the maintenance windows; a window that is not covered is not available; no failure is a real 0', () => {
    const f = (ago: number, hm: string, ch: Channel = 'mobile', lg?: string) => tx('X', ago, hm, 'payment', 0.01, { status: 'failed', channel: ch, ...(lg ? { logicalId: lg } : {}) });
    const m = [{ from: day(4) + 'T00:00', to: day(4) + 'T23:59' }], r = (txns: Txn[], from = 200) => [F('X', 'failed_txn_count_7d_net', mk({ txns, maintenance: m }, from)), F('X', 'failed_distinct_days_7d', mk({ txns, maintenance: m }, from)), F('X', 'failed_distinct_channels_7d', mk({ txns, maintenance: m }, from))];
    expect(r([f(5, '10:00'), f(3, '10:00', 'web'), f(3, '11:00'), f(2, '09:00', 'web'), f(1, '09:00')])).toEqual([5, 4, 2]); expect(r([])).toEqual([0, 0, 0]);   // days 5, 3, 2, 1
    expect(r([f(3, '10:00', 'mobile', 'L1'), f(3, '10:30', 'mobile', 'L1'), f(2, '09:00', 'web', 'L2'), f(2, '09:20', 'web', 'L2'), f(2, '09:40', 'web', 'L2')])).toEqual([2, 2, 2]);
    expect(r([f(4, '09:00'), f(4, '12:00', 'web'), f(4, '23:59')])).toEqual([0, 0, 0]);   // all inside the maintenance window (the end is inclusive)
    expect(r([f(4, '09:00', 'mobile', 'L1'), f(3, '09:00', 'mobile', 'L1')])).toEqual([1, 1, 1]);   // the attempt in the window is left out, the retry outside counts
    expect(r([f(6, '09:00'), f(7, '09:00')])).toEqual([1, 1, 1]); expect(r([f(1, '09:00')], 5)).toEqual(['NA:history', 'NA:history', 'NA:history']); expect(r([f(1, '09:00')], 6)).toEqual([1, 1, 1]);
    expect(F('X', 'failed_txn_count_7d_net', mk({ txns: [tx('X', 1, '09:00', 'payment', 0.01)] }))).toBe(0);
  });
  it('[EN-11] a source that is down (Transaction System, Core Banking, WMS) makes its features not available with the cause `source`; the others stay; the input is not changed and Date.now is not used', () => {
    vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('Date.now must not be used'); });
    const down = { 'Transaction System': { ok: false, why: 'source' } as const, 'Core Banking': { ok: false, why: 'stale' } as const };
    expect([F(ACT_R20_CUSTOMER, 'obligations_due_30d', A, { avail: down }), F(ACT_R20_CUSTOMER, 'cash_available', A, { avail: down }), F('CUS-0111', 'txn_count_24h', A, { avail: down }), F('CUS-0161', 'value_change_pct_30d_adj_total', A, { avail: down })]).toEqual(['NA:stale', 'NA:stale', 'NA:source', -25]);
    const snap = JSON.stringify(A); expect(JSON.stringify(actDemo(T0))).toBe(snap); expect(JSON.stringify(actFeaturesOf('CUS-0111', { a: A, today: T0 }))).toBe(JSON.stringify(actFeaturesOf('CUS-0111', { a: A, today: T0 }))); expect(JSON.stringify(A)).toBe(snap);
    setToday('2026-10-04'); expect(val((actFeaturesOf('CUS-0111', { a: actDemo('2026-10-04') }) as Record<string, never>).txn_count_24h)).toBe(14);   // with no date given the live demo date is used and moves the window
    expect(F('CUS-0111', 'txn_count_24h', A, { today: '2026-10-04' })).toBe(0);   // the burst of the 3rd is not the 4th
  });
  it('[EN-11] the catalogue lists the 20 Block A features with an EN and an ID label, a unit, a window, a data need and a source of P4; none is a rule field or an entity feature', () => {
    expect(ACT_FEATURES.map((f) => f.id)).toEqual(['cash_balance_min_90d', 'cash_balance_min_45d', 'cash_available', 'invest_txn_count_90d', 'invest_txn_change_pct_60d', 'txn_count_24h', 'txn_sum_24h', 'txn_avg_daily_30d_prior', 'txn_velocity_ratio_24h',
      'largest_inflow_30d', 'outflow_ratio_72h', 'outflow_count_72h', 'obligations_change_pct_vs_3_period_avg', 'obligations_due_30d', 'value_change_pct_30d_adj_total', 'value_change_pct_30d_adj_equity', 'value_change_pct_30d_adj_cash', 'failed_txn_count_7d_net', 'failed_distinct_days_7d', 'failed_distinct_channels_7d']);
    ACT_FEATURES.forEach((f) => { expect(f.label.en.length, f.id).toBeGreaterThan(3); expect(f.label.id.length, f.id).toBeGreaterThan(3); expect(f.label.en).not.toBe(f.label.id); expect(f.needs.length).toBeGreaterThan(3); expect(['Transaction System', 'Core Banking', 'WMS']).toContain(f.source); expect(['days', 'pts', 'pct', 'amount', 'count', 'bool', 'level', 'ratio']).toContain(f.unit); });
    expect(Object.keys(entFeaturesOf('goals', {}, { d: { ...A, goals: [], portfolios: [], benchmarks: [], holdings: [], instructions: [], policies: [], cases: [] } as never }) as object).filter((k) => ACT_FEATURES.some((f) => f.id === k))).toEqual([]);
  });
});

/* ---------------- the oracle of R01, R05, R08, R10, R11, R16, R17, R18, from the text of docs/rules-scenarios-R01-R20.md ---------------- */
type T3 = boolean | null;
const and3 = (...a: T3[]): T3 => (a.some((x) => x === false) ? false : a.some((x) => x === null) ? null : true);
const ge = (r: unknown, n: number): T3 => (typeof r === 'number' ? r >= n : null), gt = (r: unknown, n: number): T3 => (typeof r === 'number' ? r > n : null), le = (r: unknown, n: number): T3 => (typeof r === 'number' ? r <= n : null), eq = (r: unknown, n: number): T3 => (typeof r === 'number' ? r === n : null);
const hold = (id: string) => A.holdings.find((h) => h.id === id)!;
function oracle(r: string, id: string): T3 {
  const f = (name: string, cid = id): unknown => F(cid, name);
  switch (r) {
    case 'R01': return and3(ge(f('cash_balance_min_90d'), 0.05), eq(f('invest_txn_count_90d'), 0));
    case 'R05': return and3(gt(f('txn_count_24h'), 10), gt(f('txn_sum_24h'), 0.1));
    case 'R08': return and3(ge(f('cash_balance_min_45d'), 0.5), le(f('invest_txn_change_pct_60d'), -50));
    case 'R10': return and3(ge(f('largest_inflow_30d'), 0.2), ge(f('outflow_ratio_72h'), 0.8), ge(f('outflow_count_72h'), 3));
    case 'R11': { const h = hold(id), e = entFeaturesOf('holdings', h, { d: { ...A, goals: [], portfolios: [], benchmarks: [], holdings: A.holdings, instructions: [], policies: [], cases: [] }, today: T0 }); const v = (n: string): unknown => val(e[n] as never);
      return and3(le(v('days_to_maturity'), 14), ge(v('maturity_amount'), 0.25), ge(f('obligations_change_pct_vs_3_period_avg', h.cid), 30)); }
    case 'R16': return and3(ge(f('txn_count_24h'), 10), ge(f('txn_velocity_ratio_24h'), 3), gt(f('txn_sum_24h'), 0.1));
    case 'R17': return and3(le(f('value_change_pct_30d_adj_total'), -20), le(f('value_change_pct_30d_adj_equity'), -30), ge(f('value_change_pct_30d_adj_cash'), 50));
    case 'R18': return and3(ge(f('failed_txn_count_7d_net'), 5), ge(f('failed_distinct_days_7d'), 3), ge(f('failed_distinct_channels_7d'), 2));
    default: throw new Error('no oracle for ' + r);
  }
}
const P_SCENARIOS = ['R01', 'R05', 'R08', 'R10', 'R11', 'R16', 'R17', 'R18'];
const CASES: Record<string, string[]> = {
  R01: ['M', 'N1', 'N2', 'B', 'Bx', 'D'], R05: ['M', 'N1', 'N2', 'B', 'Bx', 'Bx2', 'D'], R08: ['M', 'N1', 'N2', 'B', 'Bx', 'Bx2', 'D'], R10: ['M', 'N1', 'N2', 'N3', 'B', 'Bx', 'D'],
  R11: ['M', 'M2', 'N1', 'N2', 'N3', 'N4', 'B', 'Bx', 'Bx2', 'Bx3', 'D'], R16: ['M', 'N1', 'N2', 'B', 'B2', 'Bx', 'Bx2', 'D'], R17: ['M', 'N1', 'N2', 'N3', 'B', 'Bx', 'D', 'Dz'], R18: ['M', 'N1', 'N2', 'N3', 'N4', 'B', 'Bx', 'Bx2', 'D'],
};
const anchors = (r: string): { label: string; id: string }[] => Object.entries(ACT_DEMO_CASES).flatMap(([id, ls]) => ls.filter((l) => l.startsWith(r + ':')).map((l) => ({ label: l.slice(r.length + 1), id })));
/** What the design of each anchor fixes (written from the case descriptions, not read from the generator or the features). */
const EXPECT: Record<string, Record<string, unknown>> = {
  'CUS-0104': { cash_balance_min_90d: 0.05, invest_txn_count_90d: 0 }, 'CUS-0105': { cash_balance_min_90d: 0.049999999 }, 'CUS-0102': { cash_balance_min_90d: 0.03 }, 'CUS-0103': { invest_txn_count_90d: 1 }, 'CUS-0106': { cash_balance_min_90d: 'NA:history' },
  'CUS-0111': { txn_count_24h: 14, txn_sum_24h: 0.15 }, 'CUS-0112': { txn_count_24h: 14, txn_sum_24h: 0.04 }, 'CUS-0113': { txn_count_24h: 6, txn_sum_24h: 0.3 }, 'CUS-0114': { txn_count_24h: 11, txn_sum_24h: 0.100000001 }, 'CUS-0115': { txn_count_24h: 10, txn_sum_24h: 0.2 }, 'CUS-0116': { txn_count_24h: 11, txn_sum_24h: 0.1 }, 'CUS-0117': { txn_count_24h: 'NA:history' },
  'CUS-0121': { invest_txn_change_pct_60d: -70, cash_balance_min_45d: 0.7 }, 'CUS-0122': { cash_balance_min_45d: 0.45 }, 'CUS-0123': { invest_txn_change_pct_60d: 100 }, 'CUS-0124': { invest_txn_change_pct_60d: -50, cash_balance_min_45d: 0.5 }, 'CUS-0125': { invest_txn_change_pct_60d: -49.9 }, 'CUS-0127': { cash_balance_min_45d: 0.499999999 }, 'CUS-0126': { invest_txn_change_pct_60d: 'NA:history' },
  'CUS-0131': { largest_inflow_30d: 0.3, outflow_ratio_72h: 0.866666667, outflow_count_72h: 3 }, 'CUS-0132': { outflow_ratio_72h: 0.4 }, 'CUS-0133': { outflow_ratio_72h: 0.9, outflow_count_72h: 1 }, 'CUS-0134': { largest_inflow_30d: 0.2, outflow_ratio_72h: 0.8, outflow_count_72h: 3 }, 'CUS-0135': { outflow_ratio_72h: 0.799999995 }, 'CUS-0137': { outflow_ratio_72h: 0.9, outflow_count_72h: 2 }, 'CUS-0136': { outflow_ratio_72h: 'NA:history' },
  'CUS-0141': { obligations_change_pct_vs_3_period_avg: 40 }, 'CUS-0144': { obligations_change_pct_vs_3_period_avg: 10 }, 'CUS-0145': { obligations_change_pct_vs_3_period_avg: 30 }, 'CUS-0148': { obligations_change_pct_vs_3_period_avg: 29.9 }, 'CUS-0149': { obligations_change_pct_vs_3_period_avg: 'NA:history' },
  'CUS-0151': { txn_count_24h: 15, txn_avg_daily_30d_prior: 4, txn_velocity_ratio_24h: 3.75, txn_sum_24h: 0.2 }, 'CUS-0152': { txn_avg_daily_30d_prior: 10, txn_velocity_ratio_24h: 1.2 }, 'CUS-0153': { txn_velocity_ratio_24h: 3, txn_sum_24h: 0.03 }, 'CUS-0154': { txn_count_24h: 10, txn_velocity_ratio_24h: 3, txn_sum_24h: 0.11 },
  'CUS-0155': { txn_count_24h: 9, txn_velocity_ratio_24h: 3 }, 'CUS-0156': { txn_velocity_ratio_24h: 2.970297030 }, 'CUS-0157': { txn_avg_daily_30d_prior: 'NA:history', txn_velocity_ratio_24h: 'NA:history' }, 'CUS-0158': { txn_avg_daily_30d_prior: 5, txn_velocity_ratio_24h: 3 },
  'CUS-0161': { value_change_pct_30d_adj_total: -25, value_change_pct_30d_adj_equity: -40, value_change_pct_30d_adj_cash: 60 }, 'CUS-0162': { value_change_pct_30d_adj_cash: 40 }, 'CUS-0163': { value_change_pct_30d_adj_total: -5, value_change_pct_30d_adj_equity: 0 }, 'CUS-0164': { value_change_pct_30d_adj_equity: -10, value_change_pct_30d_adj_total: -20 },
  'CUS-0165': { value_change_pct_30d_adj_total: -20, value_change_pct_30d_adj_equity: -30, value_change_pct_30d_adj_cash: 50 }, 'CUS-0166': { value_change_pct_30d_adj_total: -19.9 }, 'CUS-0167': { value_change_pct_30d_adj_total: 'NA:history' }, 'CUS-0168': { value_change_pct_30d_adj_cash: 'NA:zero', value_change_pct_30d_adj_total: -20 },
  'CUS-0171': { failed_txn_count_7d_net: 6, failed_distinct_days_7d: 4, failed_distinct_channels_7d: 2 }, 'CUS-0172': { failed_txn_count_7d_net: 6, failed_distinct_days_7d: 1, failed_distinct_channels_7d: 2 }, 'CUS-0173': { failed_txn_count_7d_net: 6, failed_distinct_days_7d: 4, failed_distinct_channels_7d: 1 },
  'CUS-0174': { failed_txn_count_7d_net: 0 }, 'CUS-0175': { failed_txn_count_7d_net: 2 }, 'CUS-0176': { failed_txn_count_7d_net: 5, failed_distinct_days_7d: 3, failed_distinct_channels_7d: 2 }, 'CUS-0177': { failed_txn_count_7d_net: 4, failed_distinct_days_7d: 3 }, 'CUS-0179': { failed_txn_count_7d_net: 5, failed_distinct_days_7d: 2 }, 'CUS-0178': { failed_txn_count_7d_net: 'NA:history' },
  [ACT_R20_CUSTOMER]: { obligations_due_30d: 0.1, cash_available: 0.5 },
};

describe('Activity demo data: the P scenarios (EN-12)', () => {
  it('[EN-12] the P scenarios are served by the activity generator (R19 is not created); every one has the cases of its design: a match, two or more no matches with different causes, a boundary that matches, one just below, and missing data; every anchor is tagged', () => {
    expect(ENT_R_SPEC.filter((s) => s.served === 'activity').map((s) => s.id)).toEqual([...P_SCENARIOS, 'R20']); expect(ENT_R_SPEC.find((s) => s.id === 'R19')!.served).toBeUndefined();
    const tags = new Set(Object.values(ACT_DEMO_TAGS).flat()); expect([...tags].sort()).toEqual([...P_SCENARIOS, 'R20'].sort()); expect(tags.has('R19')).toBe(false);
    P_SCENARIOS.forEach((r) => {
      expect(anchors(r).map((a) => a.label).sort(), r).toEqual([...CASES[r]!].sort());
      const yes = anchors(r).filter((a) => /^(M|M2|B|B2)$/.test(a.label)), no = anchors(r).filter((a) => /^(N\d|Bx\d?)$/.test(a.label));
      expect(yes.length, r + ' match').toBeGreaterThanOrEqual(2); expect(no.length, r + ' no match').toBeGreaterThanOrEqual(3); expect(anchors(r).some((a) => a.label === 'B'), r + ' boundary').toBe(true); expect(anchors(r).some((a) => a.label.startsWith('Bx')), r + ' just below').toBe(true); expect(anchors(r).some((a) => a.label.startsWith('D')), r + ' missing data').toBe(true);
    });
    Object.keys(ACT_DEMO_CASES).forEach((id) => expect(ACT_DEMO_TAGS[id]?.length, id).toBeGreaterThan(0));
  });
  P_SCENARIOS.forEach((r) => {
    it(`[EN-12] ${r}: every anchor gives the result its case says, from the oracle of the scenario text (match, no match, boundary, missing data = cannot be decided)`, () => {
      const out: string[] = [];
      anchors(r).forEach(({ label, id }) => {
        const got = oracle(r, id), want: T3 = /^(M|M2|B|B2)$/.test(label) ? true : /^(N\d|Bx\d?)$/.test(label) ? false : null;
        if (got !== want) out.push(`${r}:${label} ${id} expected ${want} got ${got}`);
      });
      expect(out).toEqual([]);
    });
  });
  it('[EN-12] the values the design of each case fixes are exact (boundary balances, counts, sums, ratios, changes, failures); missing data is the cause the case names', () => {
    const bad: string[] = [];
    Object.entries(EXPECT).forEach(([cid, want]) => Object.entries(want).forEach(([name, v]) => { const got = F(cid, name); if (got !== v) bad.push(`${cid} ${name} expected ${String(v)} got ${String(got)}`); }));
    expect(bad).toEqual([]);
  });
  it('[EN-12] R11: the maturity is read on the holding, the obligations on its customer; a customer with two products of different dates gives one signal; R16 reads the baseline of 14 days as a baseline and 8 days as none', () => {
    const r = P_SCENARIOS.includes('R11') ? anchors('R11') : [];
    expect(r.filter((a) => oracle('R11', a.id) === true).map((a) => a.id).sort()).toEqual(['HX-0201', 'HX-0205', 'HX-0210']);   // M, B and the 10-day product of the customer with two (its 30-day product does not)
    expect(oracle('R11', 'HX-0211')).toBe(false); expect(A.holdings.filter((h) => h.cid === 'CUS-0150').map((h) => h.maturityDate).length).toBe(2);
    expect([F('CUS-0158', 'txn_avg_daily_30d_prior'), F('CUS-0157', 'txn_avg_daily_30d_prior')]).toEqual([5, 'NA:history']);
  });
  it('[EN-12] R20 N3: the obligations due in 30 days and the cash available of the customer of the R20 goals exist (0.1 and 0.5), so F is false and the case is a real result; the other R20 branches are unchanged', () => {
    const od = F(ACT_R20_CUSTOMER, 'obligations_due_30d'), ca = F(ACT_R20_CUSTOMER, 'cash_available'); expect([od, ca]).toEqual([0.1, 0.5]); expect((od as number) > (ca as number)).toBe(false);
  });
  it('[EN-12] the synthetic customers are outside the seed (not among its 19 customers, no seed record is changed), the generator is deterministic and uses no clock or random value, and every date is relative to the demo date', () => {
    vi.spyOn(Date, 'now').mockImplementation(() => { throw new Error('no clock'); }); vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('no random'); });
    const seed = JSON.stringify(createSeed()), ids = new Set(D.CUS.map((c) => c.id));
    expect(ACT_DEMO_CUSTOMERS.filter((c) => ids.has(c))).toEqual([]); expect(ACT_DEMO_CUSTOMERS.every((c) => Number(c.slice(4)) >= 101)).toBe(true); expect(ids.has(ACT_R20_CUSTOMER)).toBe(true);   // the only seed customer is the R20 one, and only its obligations and cash are new
    expect(new Set(A.txns.map((t) => t.cid)).size).toBeGreaterThan(30); A.txns.concat().forEach((t) => expect(t.cid >= 'CUS-0101' && t.cid < 'CUS-0200', t.cid).toBe(true));
    expect(JSON.stringify(actDemo(T0))).toBe(JSON.stringify(actDemo(T0))); expect(JSON.stringify(createSeed())).toBe(seed);
    const next = JSON.stringify(actDemo('2026-10-04')), shifted = JSON.stringify(actDemo(T0)).replace(/\d{4}-\d{2}-\d{2}/g, (m) => { const x = new Date(m + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }); expect(next).toBe(shifted);
    expect(D.TXN.some((t) => (t as { cid: string }).cid >= 'CUS-0101')).toBe(false);   // the transactions of the application never held these customers
  });
});
