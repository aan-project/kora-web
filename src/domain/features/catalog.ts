// The catalogue of the derived features (rule FT-01): ONE fixed list over the functions that already exist (`ENT_FEATURES`, `ACT_FEATURES`) and the basic features that none of them does (`BASE_FUNCTIONS`).
// The catalogue references those functions, it does not copy them. No free formula, no parameter. Pure: no React, no DOM, no storage, no Date.now (the live demo date is read by the functions it calls).
import { ACT_FEATURES } from '../entities/activity.ts';
import { ENT_FEATURES, type FeatUnit, type FV } from '../entities/features.ts';
import { na, type EntData, type NaWhy, type Res } from '../entities/types.ts';
import type { ActData } from '../entities/activity.ts';
import { BASE_FUNCTIONS } from './base.ts';

export type FtType = 'num' | 'pct' | 'pts' | 'days' | 'count' | 'bool' | 'amount' | 'ratio';
/** The basic function of a feature (rule FT-01). */
export type FtFn = 'count' | 'sum' | 'avg' | 'min' | 'max' | 'pct_change' | 'pt_change' | 'distinct_days' | 'days_since' | 'flag' | 'ratio' | 'value';
export type FtLevel = 'customer' | 'entity';
export type FtCategory = 'cash' | 'transactions' | 'transfers' | 'investing' | 'obligations' | 'portfolio' | 'failures' | 'service' | 'warnings' | 'goals' | 'holdings' | 'instructions' | 'insurance';
export type FtOrigin = 'ent' | 'act' | 'base';
export interface FtDef {
  id: string; label: { en: string; id: string }; type: FtType; fn: FtFn; window: string; needs: string; level: FtLevel;
  /** the kind of entity of an entity-level feature, `customer` for a customer-level one */ entity: string;
  /** the source of P4 whose status gates the feature (DI-03, DI-04); the first one when it reads two */ source: string | null; category: FtCategory; origin: FtOrigin;
}
/** What the customer-level features read: the activity data, the entity data and the status of the entity kinds (rule EN-05). `today` is the demo date (default: the live one). */
export interface FtCtx { act: ActData; ent: EntData; today?: string; avail?: Partial<Record<'goals' | 'instructions' | 'cases', Res<true>>> }

const TYPE: Record<FeatUnit, FtType> = { days: 'days', pts: 'pts', pct: 'pct', amount: 'amount', count: 'count', bool: 'bool', level: 'num', ratio: 'ratio' };
const ENT_SRC: Record<string, string | null> = { goals: 'WMS', portfolios: 'WMS', holdings: 'WMS', instructions: 'WMS', policies: null, cases: 'CRM' };
const ENT_CAT: Record<string, FtCategory> = { goals: 'goals', portfolios: 'portfolio', holdings: 'holdings', instructions: 'instructions', policies: 'insurance', cases: 'service' };
/** the basic function and the category of every feature, by id */
const META: Record<string, [FtFn, FtCategory]> = {
  days_behind_schedule: ['days_since', 'goals'], progress_gap_pts: ['pt_change', 'goals'], funding_gap_amount: ['value', 'goals'], funding_gap_pct: ['ratio', 'goals'], days_to_target: ['days_since', 'goals'], is_active: ['flag', 'goals'],
  return_vs_benchmark_90d_pts: ['pt_change', 'portfolio'], equity_pct: ['ratio', 'portfolio'], equity_pct_change_pts_90d: ['pt_change', 'portfolio'], risk_level_change_90d: ['pt_change', 'portfolio'], exceeds_policy_limit: ['flag', 'portfolio'],
  cash_reserve_below_minimum: ['flag', 'portfolio'], risk_profile_expired: ['flag', 'portfolio'],
  days_to_maturity: ['days_since', 'holdings'], maturity_amount: ['value', 'holdings'], has_valid_instruction: ['flag', 'holdings'], coverage_of_goal_gap_pct: ['ratio', 'holdings'], holding_return_30d_pct: ['value', 'holdings'],
  consecutive_failed_executions: ['count', 'instructions'], consecutive_failed_insufficient_funds: ['count', 'instructions'], next_installment_amount: ['value', 'instructions'], cash_below_next_installment: ['flag', 'instructions'],
  days_to_expiry: ['days_since', 'insurance'], renewal_confirmed: ['flag', 'insurance'], age_days: ['days_since', 'service'], is_unresolved: ['flag', 'service'], sla_breached: ['flag', 'service'],
  complaints_30d: ['count', 'service'], max_same_category_complaints_30d: ['max', 'service'], unresolved_complaints_count: ['count', 'service'], has_recurring_failure_30d: ['flag', 'warnings'], warning_category_count: ['count', 'warnings'],
  cash_balance_min_90d: ['min', 'cash'], cash_balance_min_45d: ['min', 'cash'], cash_available: ['value', 'cash'], invest_txn_count_90d: ['count', 'investing'], invest_txn_change_pct_60d: ['pct_change', 'investing'],
  txn_count_24h: ['count', 'transactions'], txn_sum_24h: ['sum', 'transactions'], txn_avg_daily_30d_prior: ['avg', 'transactions'], txn_velocity_ratio_24h: ['ratio', 'transactions'],
  largest_inflow_30d: ['max', 'transfers'], outflow_ratio_72h: ['ratio', 'transfers'], outflow_count_72h: ['count', 'transfers'], obligations_change_pct_vs_3_period_avg: ['pct_change', 'obligations'], obligations_due_30d: ['sum', 'obligations'],
  value_change_pct_30d_adj_total: ['pct_change', 'portfolio'], value_change_pct_30d_adj_equity: ['pct_change', 'portfolio'], value_change_pct_30d_adj_cash: ['pct_change', 'portfolio'],
  failed_txn_count_7d_net: ['count', 'failures'], failed_distinct_days_7d: ['distinct_days', 'failures'], failed_distinct_channels_7d: ['count', 'failures'],
  txn_count_30d: ['count', 'transactions'], txn_count_60d: ['count', 'transactions'], txn_count_prev_60d: ['count', 'transactions'], txn_count_change_pct_60d: ['pct_change', 'transactions'], invest_txn_count_30d: ['count', 'investing'],
  days_since_last_invest_purchase: ['days_since', 'investing'], cash_balance_min_30d: ['min', 'cash'], cash_balance_avg_30d: ['avg', 'cash'], cash_balance_avg_45d: ['avg', 'cash'], aum_change_pct_30d: ['pct_change', 'portfolio'], aum_change_pct_90d: ['pct_change', 'portfolio'],
  customer_equity_pct: ['ratio', 'portfolio'], customer_equity_pct_change_pts_90d: ['pt_change', 'portfolio'],
};
const BASE_DEF: Record<string, { en: string; id: string; type: FtType; window: string; needs: string; source: string }> = {
  txn_count_30d: { en: 'Transactions, 30 days', id: 'Transaksi, 30 hari', type: 'count', window: '30 days', needs: 'transactions reported for 30 days', source: 'Transaction System' },
  txn_count_60d: { en: 'Transactions, 60 days', id: 'Transaksi, 60 hari', type: 'count', window: '60 days', needs: 'transactions reported for 60 days', source: 'Transaction System' },
  txn_count_prev_60d: { en: 'Transactions, the 60 days before', id: 'Transaksi, 60 hari sebelumnya', type: 'count', window: '120 days', needs: 'transactions reported for 120 days', source: 'Transaction System' },
  txn_count_change_pct_60d: { en: 'Change of the transaction count, 60 days against the 60 before (%)', id: 'Perubahan jumlah transaksi, 60 hari terhadap 60 hari sebelumnya (%)', type: 'pct', window: '120 days', needs: 'transactions reported for 120 days; the earlier 60 days must have a transaction', source: 'Transaction System' },
  invest_txn_count_30d: { en: 'Investment purchases, 30 days', id: 'Pembelian investasi, 30 hari', type: 'count', window: '30 days', needs: 'transactions reported for 30 days', source: 'Transaction System' },
  days_since_last_invest_purchase: { en: 'Days since the last investment purchase', id: 'Hari sejak pembelian investasi terakhir', type: 'days', window: 'the history', needs: 'a transaction history; none in it is not a number', source: 'Transaction System' },
  cash_balance_min_30d: { en: 'Lowest cash balance, 30 days', id: 'Saldo kas terendah, 30 hari', type: 'amount', window: '30 days', needs: 'a balance for every one of the 30 days', source: 'Core Banking' },
  cash_balance_avg_30d: { en: 'Average cash balance, 30 days', id: 'Rata-rata saldo kas, 30 hari', type: 'amount', window: '30 days', needs: 'a balance for every one of the 30 days', source: 'Core Banking' },
  cash_balance_avg_45d: { en: 'Average cash balance, 45 days', id: 'Rata-rata saldo kas, 45 hari', type: 'amount', window: '45 days', needs: 'a balance for every one of the 45 days', source: 'Core Banking' },
  aum_change_pct_30d: { en: 'Change of the value of the customer, 30 days (%)', id: 'Perubahan nilai customer, 30 hari (%)', type: 'pct', window: '30 days', needs: 'a value snapshot of 30 days ago (at most 30 days older) and of today', source: 'WMS' },
  aum_change_pct_90d: { en: 'Change of the value of the customer, 90 days (%)', id: 'Perubahan nilai customer, 90 hari (%)', type: 'pct', window: '90 days', needs: 'a value snapshot of 90 days ago (at most 30 days older) and of today', source: 'WMS' },
  customer_equity_pct: { en: 'Equity share of the customer (%)', id: 'Porsi ekuitas customer (%)', type: 'pct', window: '', needs: 'the value snapshot of today by asset class', source: 'WMS' },
  customer_equity_pct_change_pts_90d: { en: 'Equity share change, 90 days (points)', id: 'Perubahan porsi ekuitas, 90 hari (poin)', type: 'pts', window: '90 days', needs: 'the value snapshot of 90 days ago (at most 30 days older) and of today by asset class', source: 'WMS' },
};
const CUSTOMER_SRC: Record<string, string> = { complaints_30d: 'CRM', max_same_category_complaints_30d: 'CRM', unresolved_complaints_count: 'CRM', has_recurring_failure_30d: 'WMS', warning_category_count: 'WMS' };

const fromEnt: FtDef[] = ENT_FEATURES.map((f) => ({
  id: f.id, label: f.label, type: TYPE[f.unit], fn: META[f.id]![0], window: f.window, needs: f.needs, level: f.entity === 'customer' ? 'customer' : 'entity', entity: f.entity,
  source: f.entity === 'customer' ? (CUSTOMER_SRC[f.id] ?? null) : (ENT_SRC[f.entity] ?? null), category: f.entity === 'customer' ? META[f.id]![1] : (ENT_CAT[f.entity] ?? META[f.id]![1]), origin: 'ent' as const,
}));
const fromAct: FtDef[] = ACT_FEATURES.map((f) => ({ id: f.id, label: f.label, type: TYPE[f.unit], fn: META[f.id]![0], window: f.window, needs: f.needs, level: 'customer' as const, entity: 'customer', source: f.source, category: META[f.id]![1], origin: 'act' as const }));
const fromBase: FtDef[] = Object.entries(BASE_FUNCTIONS).map(([id]) => { const b = BASE_DEF[id]!; return { id, label: { en: b.en, id: b.id }, type: b.type, fn: META[id]![0], window: b.window, needs: b.needs, level: 'customer' as const, entity: 'customer', source: b.source, category: META[id]![1], origin: 'base' as const }; });
/** The unified catalogue: every feature of `ENT_FEATURES` and of `ACT_FEATURES` exactly once, and the basic features that did not exist. */
export const FEATURES: readonly FtDef[] = [...fromEnt, ...fromAct, ...fromBase];
export const featureById = (id: string): FtDef | undefined => FEATURES.find((f) => f.id === id);
/** The features of the customer level: the ones the editor and the evaluator read in this stage (rule FT-09). */
export const FT_CUSTOMER: readonly FtDef[] = FEATURES.filter((f) => f.level === 'customer');

/** A feature value or why it is not available; `ftNa` makes the second (the rule engine reads the features only through this layer). */
export type FtRes = FV;
export const ftNa = (why: NaWhy): FtRes => na(why);

/** The value of a customer-level feature of one customer, or why it is not available (rule FT-02). An entity-level feature is not a customer value (rule FT-09). */
export function ftValue(def: FtDef, cid: string, c: FtCtx): FV {
  if (def.level !== 'customer') return na('invalid');
  if (def.origin === 'base') return (BASE_FUNCTIONS[def.id] as (cid: string, c: { a: ActData; today?: string }) => FV)(cid, { a: c.act, today: c.today });
  if (def.origin === 'act') return ACT_FEATURES.find((f) => f.id === def.id)!.compute(cid, { a: c.act, today: c.today });
  return (ENT_FEATURES.find((f) => f.id === def.id)!.compute as unknown as (cid: string, x: { d: EntData; today?: string; avail?: FtCtx['avail'] }) => FV)(cid, { d: c.ent, today: c.today, avail: c.avail });
}
