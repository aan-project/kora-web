// Derived features per entity (rules EN-03, EN-08): pure, deterministic functions of an entity, its relations and the live demo date. When the data a feature needs is not enough it is "not available" with a cause,
// never 0, false or "did not happen" (the principle of DQ-01 to DQ-08); a real zero is a value. They are registered in `ENT_FEATURES` and are NOT fields of the rule editor: the evaluator does not read them in this stage.
import { TODAY } from '../data/dates.ts';
import { holdingGoal, portfolioBenchmark } from './relations.ts';
import { na, ok, type NaWhy, type EntData, type EntKind, type Goal, type HoldingX, type InsurancePolicy, type Portfolio, type RecurringInstruction, type Res, type ServiceCase } from './types.ts';

/** The window of the history features: a snapshot of 90 days ago is the latest one dated on or before that day and not older than 90 + HIST_TOL days; without one the feature is not available. */
export const HIST_DAYS = 90, HIST_TOL = 30;
/** `avail` is what the repository says of each kind of entity (rule EN-05); a customer feature of a kind that is not available is not available. `warnThreshold` is the threshold the caller compares `warning_category_count` with (default 2). */
export interface FeatCtx { d: EntData; today?: string; /** the cash of the customer (B), or why it is not available (rule EN-05: Core Banking) */ cash?: Res<number>; avail?: Partial<Record<EntKind, Res<true>>>; warnThreshold?: number }
/** Rule EN-09: amounts, percents and points are rounded to 6 decimals so that a boundary is exact. */
const r6 = (x: number): number => Math.round(x * 1e6) / 1e6;
export type FV = Res<number | boolean>;
const dayN = (iso: string): number => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
const T = (c: FeatCtx): string => c.today ?? TODAY;
const days = (a: string, b: string): number => dayN(a) - dayN(b);

/* ---------------- Goal ---------------- */
function progress(g: Goal, c: FeatCtx): Res<{ exp: number; act: number; total: number; start: number }> {
  const total = dayN(g.targetDate) - dayN(g.startDate);
  if (!(total > 0) || !(g.targetAmount > 0) || g.fundedAmount < 0) return na('invalid');
  const el = dayN(T(c)) - dayN(g.startDate), exp = Math.max(0, Math.min(100, el / total * 100)), act = g.fundedAmount / g.targetAmount * 100;
  return ok({ exp, act, total, start: dayN(g.startDate) });
}
export const goalGap = (g: Goal): Res<number> => (g.targetAmount > 0 && g.fundedAmount >= 0 ? ok(r6(Math.max(0, g.targetAmount - g.fundedAmount))) : na('invalid'));
const goalF = {
  is_active: (g: Goal): FV => ok(g.status === 'active'),
  days_to_target: (g: Goal, c: FeatCtx): FV => ok(days(g.targetDate, T(c))),
  /** the progress made minus the progress expected, in points: negative when behind (rule EN-09) */
  progress_gap_pts: (g: Goal, c: FeatCtx): FV => { const p = progress(g, c); return p.ok ? ok(r6(p.v.act - p.v.exp)) : p; },
  /** days since the day the schedule reached the progress actually made; 0 when on or ahead of schedule or fully funded */
  days_behind_schedule: (g: Goal, c: FeatCtx): FV => {
    const p = progress(g, c); if (!p.ok) return p;
    if (g.fundedAmount >= g.targetAmount) return ok(0);
    return ok(Math.max(0, Math.round(dayN(T(c)) - (p.v.start + p.v.act / 100 * p.v.total))));
  },
  funding_gap_amount: (g: Goal): FV => goalGap(g),
  funding_gap_pct: (g: Goal): FV => { const x = goalGap(g); return x.ok ? ok(r6(x.v / g.targetAmount * 100)) : x; },
};

/* ---------------- Portfolio ---------------- */
function snap90(p: Portfolio, c: FeatCtx) {
  const at = dayN(T(c)) - HIST_DAYS, lo = at - HIST_TOL;
  return p.snaps.filter((s) => dayN(s.date) <= at && dayN(s.date) >= lo).sort((a, b) => (a.date < b.date ? 1 : -1))[0] ?? null;
}
const pfEquity = (p: Portfolio): Res<number> => (p.alloc ? ok(p.alloc.equity) : na('missing'));
const pfF = {
  return_vs_benchmark_90d_pts: (p: Portfolio, c: FeatCtx): FV => {
    const r = portfolioBenchmark(p, c.d); if (r.st === 'none') return na('none'); if (r.st === 'unavailable') return na('link');
    return p.ret90 == null || r.to.ret90 == null ? na('missing') : ok(r6(p.ret90 - r.to.ret90));
  },
  equity_pct: (p: Portfolio): FV => pfEquity(p),
  equity_pct_change_pts_90d: (p: Portfolio, c: FeatCtx): FV => { const e = pfEquity(p), s = snap90(p, c); return !e.ok ? e : !s || s.equity == null ? na('history') : ok(r6(e.v - s.equity)); },
  risk_level_change_90d: (p: Portfolio, c: FeatCtx): FV => { const s = snap90(p, c); return p.risk == null ? na('missing') : !s || s.risk == null ? na('history') : ok(p.risk - s.risk); },
  /** the cash of the portfolio (value x cash share) is below the minimum of the portfolio policy (rule EN-09) */
  cash_reserve_below_minimum: (p: Portfolio): FV => (p.cashReserveMinimum == null ? na('none') : !p.alloc ? na('missing') : ok(r6(p.value * p.alloc.cash / 100) < p.cashReserveMinimum)),
  /** the risk profile is valid until a date; the day after it, it is expired (rule EN-09) */
  risk_profile_expired: (p: Portfolio, c: FeatCtx): FV => (p.riskProfileValidUntil == null ? na('missing') : ok(dayN(p.riskProfileValidUntil) < dayN(T(c)))),
  exceeds_policy_limit: (p: Portfolio): FV => { const e = pfEquity(p); return p.policyLimitEquityPct == null ? na('none') : !e.ok ? e : ok(e.v > p.policyLimitEquityPct); },
};

/* ---------------- Product holding ---------------- */
const hxF = {
  days_to_maturity: (h: HoldingX, c: FeatCtx): FV => (h.maturityDate == null ? na('none') : ok(days(h.maturityDate, T(c)))),
  maturity_amount: (h: HoldingX): FV => (h.maturityDate == null ? na('none') : h.maturityAmount == null ? na('missing') : ok(h.maturityAmount)),
  holding_return_30d_pct: (h: HoldingX): FV => (h.return30dPct == null ? na('missing') : ok(h.return30dPct)),
  has_valid_instruction: (h: HoldingX): FV => (h.maturityDate == null ? na('none') : h.instruction == null ? na('missing') : ok(h.instruction !== 'none')),
  /** the maturity proceeds against the remaining shortfall of the linked goal (percent); a goal with no shortfall is "zero", not 0 % */
  coverage_of_goal_gap_pct: (h: HoldingX, c: FeatCtx): FV => {
    const g = holdingGoal(h, c.d); if (g.st === 'none') return na('none'); if (g.st === 'unavailable') return na('link');
    const a = hxF.maturity_amount(h), gap = goalGap(g.to); if (!a.ok) return a; if (!gap.ok) return gap;
    return gap.v > 0 ? ok(r6((a.v as number) / gap.v * 100)) : na('zero');
  },
};

/* ---------------- Recurring instruction ---------------- */
const riF = {
  /** the failures at the end of the history; an empty history is "not available", a history whose last execution succeeded is a real 0 */
  consecutive_failed_executions: (r: RecurringInstruction): FV => {
    if (!r.history.length) return na('history');
    let n = 0; for (const x of [...r.history].sort((a, b) => (a.date < b.date ? 1 : -1))) { if (x.ok) break; n++; } return ok(n);
  },
  /** the failures in a row, from the latest execution, whose reason is insufficient funds: a success or another reason ends the streak; a failure without a reason is not available (rule EN-09) */
  consecutive_failed_insufficient_funds: (r: RecurringInstruction): FV => {
    if (!r.history.length) return na('history');
    let n = 0; for (const x of [...r.history].sort((a, b) => (a.date < b.date ? 1 : -1))) { if (x.ok) break; if (x.reason === undefined) return na('missing'); if (x.reason !== 'insufficient_funds') break; n++; } return ok(n);
  },
  next_installment_amount: (r: RecurringInstruction): FV => (r.status === 'active' ? ok(r.installment) : na('inactive')),
  cash_below_next_installment: (r: RecurringInstruction, c: FeatCtx): FV => (r.status !== 'active' ? na('inactive') : !c.cash || !c.cash.ok ? na(c.cash && !c.cash.ok ? c.cash.why : 'cash') : ok(c.cash.v < r.installment)),
};

/* ---------------- Insurance policy ---------------- */
const plF = {
  days_to_expiry: (p: InsurancePolicy, c: FeatCtx): FV => (p.endDate == null ? na('missing') : ok(days(p.endDate, T(c)))),
  renewal_confirmed: (p: InsurancePolicy, c: FeatCtx): FV => {
    if (p.renewal === 'confirmed') return ok(true);
    const r = p.replacementPolicyId ? c.d.policies.find((x) => x.id === p.replacementPolicyId) : null; if (r && r.status === 'active') return ok(true);
    return p.renewal == null ? na('missing') : ok(false);
  },
};

/* ---------------- Service case ---------------- */
const scAge = (s: ServiceCase, c: FeatCtx): Res<number> => {
  const closed = s.status === 'resolved' || s.status === 'closed';
  if (closed && !s.resolved) return na('missing');
  return ok(days(closed ? (s.resolved as string) : T(c), s.opened));
};
const scF = {
  age_days: (s: ServiceCase, c: FeatCtx): FV => scAge(s, c),
  is_unresolved: (s: ServiceCase): FV => ok(s.status === 'open' || s.status === 'in_progress'),
  sla_breached: (s: ServiceCase, c: FeatCtx): FV => { const a = scAge(s, c); return s.slaDays == null ? na('sla') : !a.ok ? a : ok(a.v > s.slaDays); },
};

/* ---------------- Customer features over other entities (rule EN-09) ---------------- */
const WARN_GOAL_LATE_DAYS = 30;
const whyOf = (r: Res<unknown> | undefined): NaWhy => (r && !r.ok ? r.why : 'missing');
const av = (c: FeatCtx, k: EntKind): Res<true> => c.avail?.[k] ?? ok(true);
const inWin = (opened: string, c: FeatCtx): boolean => { const a = days(T(c), opened); return a >= 0 && a <= 30; };
const complaints = (cid: string, c: FeatCtx): Res<ServiceCase[]> => { const a = av(c, 'cases'); return a.ok ? ok(c.d.cases.filter((x) => x.cid === cid && x.type === 'complaint')) : a; };
const custF = {
  complaints_30d: (cid: string, c: FeatCtx): FV => { const x = complaints(cid, c); return x.ok ? ok(x.v.filter((k) => inWin(k.opened, c)).length) : x; },
  max_same_category_complaints_30d: (cid: string, c: FeatCtx): FV => {
    const x = complaints(cid, c); if (!x.ok) return x; const by = new Map<string, number>();
    x.v.filter((k) => inWin(k.opened, c)).forEach((k) => by.set(k.category, (by.get(k.category) ?? 0) + 1)); return ok(Math.max(0, ...by.values()));
  },
  unresolved_complaints_count: (cid: string, c: FeatCtx): FV => { const x = complaints(cid, c); return x.ok ? ok(x.v.filter((k) => k.status === 'open' || k.status === 'in_progress').length) : x; },
  /** a failed execution of any recurring instruction of the customer in the last 30 days; with none and an active instruction without any history it is not available (the failure could be hidden) */
  has_recurring_failure_30d: (cid: string, c: FeatCtx): FV => {
    const a = av(c, 'instructions'); if (!a.ok) return a; const r = c.d.instructions.filter((x) => x.cid === cid);
    if (r.some((x) => x.history.some((h) => !h.ok && inWin(h.date, c)))) return ok(true);
    return r.some((x) => x.status === 'active' && !x.history.length) ? na('history') : ok(false);
  },
  warning_category_count: (cid: string, c: FeatCtx): FV => {
    const cats = warningCategories(cid, c), lo = cats.filter((x) => x.present.ok && x.present.v).length, un = cats.filter((x) => !x.present.ok), T2 = c.warnThreshold ?? 2;
    // not available only when an unavailable category would change whether the threshold is met; otherwise the number of categories known to be present
    return un.length && (lo >= T2) !== (lo + un.length >= T2) ? na(whyOf(un[0]!.present)) : ok(lo);
  },
};
export type WarnCat = 'goal_late' | 'recurring_failure' | 'complaint_unresolved';
/** The warning categories of a customer, each with the source of its data and whether it is present, absent or not available (rule EN-09). Not a conclusion about the customer: three explicit review signals. */
export function warningCategories(cid: string, c: FeatCtx): { id: WarnCat; source: string; present: Res<boolean> }[] {
  const g = av(c, 'goals'), gl: Res<boolean> = !g.ok ? g : (() => {
    const f = c.d.goals.filter((x) => x.cid === cid && x.status === 'active').map((x) => goalF.days_behind_schedule(x, c));
    return f.some((x) => x.ok && (x.v as number) >= WARN_GOAL_LATE_DAYS) ? ok(true) : f.find((x) => !x.ok) ? na(whyOf(f.find((x) => !x.ok))) : ok(false);
  })();
  const rf = custF.has_recurring_failure_30d(cid, c), uc = custF.unresolved_complaints_count(cid, c);
  return [{ id: 'goal_late', source: 'WMS', present: gl }, { id: 'recurring_failure', source: 'WMS', present: rf as Res<boolean> }, { id: 'complaint_unresolved', source: 'CRM', present: uc.ok ? ok((uc.v as number) >= 1) : uc }];
}

export type FeatUnit = 'days' | 'pts' | 'pct' | 'amount' | 'count' | 'bool' | 'level' | 'ratio';
export type FeatEntity = EntKind | 'customer';
export interface EntFeature { id: string; entity: FeatEntity; /** the label of the feature (rule EN-09): English and Indonesian */ label: { en: string; id: string }; unit: FeatUnit; /** the window the value looks at, or '' */ window: string; /** what data it needs (text, English) */ needs: string; compute: (e: never, c: FeatCtx) => FV }
const F = <E,>(entity: FeatEntity, id: string, en: string, idn: string, unit: FeatUnit, window: string, needs: string, fn: (e: E, c: FeatCtx) => FV): EntFeature => ({ id, entity, label: { en, id: idn }, unit, window, needs, compute: fn as unknown as EntFeature['compute'] });
const W = `${HIST_DAYS} days (a snapshot of that age, at most ${HIST_TOL} days older)`;
/** The catalogue of the derived features of the entities (rules EN-08, EN-09): separate from the rule fields; not selectable in the editor in this stage. */
export const ENT_FEATURES: readonly EntFeature[] = [
  F<Goal>('goals', 'days_behind_schedule', 'Days behind schedule', 'Hari tertinggal dari jadwal', 'days', '', 'start date, target date, target and funded amounts', goalF.days_behind_schedule),
  F<Goal>('goals', 'progress_gap_pts', 'Progress gap (points, negative = behind)', 'Selisih progres (poin, negatif = tertinggal)', 'pts', '', 'start date, target date, target and funded amounts', goalF.progress_gap_pts),
  F<Goal>('goals', 'funding_gap_amount', 'Funding gap', 'Kekurangan dana', 'amount', '', 'target and funded amounts', goalF.funding_gap_amount),
  F<Goal>('goals', 'funding_gap_pct', 'Funding gap (% of target)', 'Kekurangan dana (% dari target)', 'pct', '', 'target and funded amounts', goalF.funding_gap_pct),
  F<Goal>('goals', 'days_to_target', 'Days to the target date', 'Hari menuju tanggal target', 'days', '', 'target date', goalF.days_to_target),
  F<Goal>('goals', 'is_active', 'Goal is active', 'Goal aktif', 'bool', '', 'status', goalF.is_active),
  F<Portfolio>('portfolios', 'return_vs_benchmark_90d_pts', 'Return vs benchmark, 90 days (points)', 'Return terhadap benchmark, 90 hari (poin)', 'pts', '90 days', 'the 90-day return of the portfolio and of its benchmark, and the link to the benchmark', pfF.return_vs_benchmark_90d_pts),
  F<Portfolio>('portfolios', 'equity_pct', 'Equity share (%)', 'Porsi ekuitas (%)', 'pct', '', 'the allocation by asset class', pfF.equity_pct),
  F<Portfolio>('portfolios', 'equity_pct_change_pts_90d', 'Equity share change, 90 days (points)', 'Perubahan porsi ekuitas, 90 hari (poin)', 'pts', W, 'the allocation now and a snapshot of 90 days ago', pfF.equity_pct_change_pts_90d),
  F<Portfolio>('portfolios', 'risk_level_change_90d', 'Risk level change, 90 days', 'Perubahan level risiko, 90 hari', 'level', W, 'the risk level now and a snapshot of 90 days ago', pfF.risk_level_change_90d),
  F<Portfolio>('portfolios', 'exceeds_policy_limit', 'Equity share exceeds the policy limit', 'Porsi ekuitas melampaui batas kebijakan', 'bool', '', 'the allocation and the equity limit of the portfolio policy', pfF.exceeds_policy_limit),
  F<Portfolio>('portfolios', 'cash_reserve_below_minimum', 'Cash reserve below the minimum', 'Cadangan kas di bawah minimum', 'bool', '', 'the value and the cash share of the portfolio, and its minimum cash reserve', pfF.cash_reserve_below_minimum),
  F<Portfolio>('portfolios', 'risk_profile_expired', 'Risk profile expired', 'Profil risiko kedaluwarsa', 'bool', '', 'the date the risk profile is valid until', pfF.risk_profile_expired),
  F<HoldingX>('holdings', 'days_to_maturity', 'Days to maturity', 'Hari menuju jatuh tempo', 'days', '', 'maturity date', hxF.days_to_maturity),
  F<HoldingX>('holdings', 'maturity_amount', 'Maturity amount', 'Nilai jatuh tempo', 'amount', '', 'maturity amount', hxF.maturity_amount),
  F<HoldingX>('holdings', 'has_valid_instruction', 'Has a valid maturity instruction', 'Punya instruksi jatuh tempo yang valid', 'bool', '', 'maturity date and the maturity instruction', hxF.has_valid_instruction),
  F<HoldingX>('holdings', 'coverage_of_goal_gap_pct', 'Maturity proceeds as % of the goal shortfall', 'Hasil jatuh tempo terhadap kekurangan goal (%)', 'pct', '', 'maturity amount, the link to the goal and its shortfall', hxF.coverage_of_goal_gap_pct),
  F<HoldingX>('holdings', 'holding_return_30d_pct', 'Holding return, 30 days (%)', 'Return produk, 30 hari (%)', 'pct', '30 days', 'the 30-day return the source supplies (not available when it does not)', hxF.holding_return_30d_pct),
  F<RecurringInstruction>('instructions', 'consecutive_failed_executions', 'Failed executions in a row', 'Eksekusi gagal berturut-turut', 'count', 'the history', 'the execution history', riF.consecutive_failed_executions),
  F<RecurringInstruction>('instructions', 'consecutive_failed_insufficient_funds', 'Failed executions in a row for insufficient funds', 'Eksekusi gagal berturut-turut karena saldo kurang', 'count', 'the history', 'the execution history with the reason of each failure', riF.consecutive_failed_insufficient_funds),
  F<RecurringInstruction>('instructions', 'next_installment_amount', 'Next installment', 'Cicilan berikutnya', 'amount', '', 'the installment and the status of an active instruction', riF.next_installment_amount),
  F<RecurringInstruction>('instructions', 'cash_below_next_installment', 'Cash below the next installment', 'Kas di bawah cicilan berikutnya', 'bool', '', 'the cash of the customer (Core Banking) and the installment', riF.cash_below_next_installment),
  F<InsurancePolicy>('policies', 'days_to_expiry', 'Days to expiry', 'Hari menuju berakhir', 'days', '', 'end date', plF.days_to_expiry),
  F<InsurancePolicy>('policies', 'renewal_confirmed', 'Renewal confirmed', 'Perpanjangan dikonfirmasi', 'bool', '', 'the renewal status or an active replacement policy', plF.renewal_confirmed),
  F<ServiceCase>('cases', 'age_days', 'Case age (days)', 'Umur kasus (hari)', 'days', '', 'opened date (and resolved date for a closed case)', scF.age_days),
  F<ServiceCase>('cases', 'is_unresolved', 'Case is unresolved', 'Kasus belum selesai', 'bool', '', 'status', scF.is_unresolved),
  F<ServiceCase>('cases', 'sla_breached', 'SLA breached', 'SLA terlampaui', 'bool', '', 'opened date and the SLA of the case', scF.sla_breached),
  F<string>('customer', 'complaints_30d', 'Complaints in the last 30 days', 'Keluhan dalam 30 hari terakhir', 'count', '30 days', 'the cases of the customer (CRM)', custF.complaints_30d),
  F<string>('customer', 'max_same_category_complaints_30d', 'Most complaints of one category, 30 days', 'Keluhan terbanyak dalam satu kategori, 30 hari', 'count', '30 days', 'the complaints of the customer with their normalised category (CRM)', custF.max_same_category_complaints_30d),
  F<string>('customer', 'unresolved_complaints_count', 'Unresolved complaints', 'Keluhan belum selesai', 'count', '', 'the cases of the customer (CRM)', custF.unresolved_complaints_count),
  F<string>('customer', 'has_recurring_failure_30d', 'A recurring instruction failed in the last 30 days', 'Investasi berkala gagal dalam 30 hari terakhir', 'bool', '30 days', 'the recurring instructions of the customer and their history (WMS)', custF.has_recurring_failure_30d),
  F<string>('customer', 'warning_category_count', 'Warning categories present', 'Jumlah kategori peringatan', 'count', '30 days', 'the goals (WMS), the recurring instructions (WMS) and the cases (CRM) of the customer; each category names its source', custF.warning_category_count),
];
export const entFeature = (id: string): EntFeature | undefined => ENT_FEATURES.find((f) => f.id === id);
/** All the features of one entity, by name. For a customer the entity is its id. */
export function entFeaturesOf(kind: FeatEntity, e: unknown, c: FeatCtx): Record<string, FV> {
  return Object.fromEntries(ENT_FEATURES.filter((f) => f.entity === kind).map((f) => [f.id, (f.compute as (e: unknown, c: FeatCtx) => FV)(e, c)]));
}
