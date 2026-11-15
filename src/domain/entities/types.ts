// Goal-based investing and insurance entities (P6c stage 1, rules EN-01 to EN-08): canonical records that a client system supplies through an adapter. Kora never creates or edits one.
// Pure types. Amounts are in billions of rupiah (B) like the rest of the engine: Rp500.000.000 = 0.5. Dates are ISO yyyy-mm-dd. No personal data, no medical or claim detail: ids, status, dates, amounts.

/** A one-hop link (rule EN-02): the target id, a relation that really does not exist, or a relation whose data is not available. */
export type Link = { k: 'id'; id: string } | { k: 'none' } | { k: 'unavailable' };
export const L = { id: (id: string): Link => ({ k: 'id', id }), none: { k: 'none' } as Link, na: { k: 'unavailable' } as Link };

export type GoalKind = 'retirement' | 'education' | 'home' | 'other';
export type GoalStatus = 'active' | 'completed' | 'cancelled' | 'paused';
/** `fundedAmount` is what the source reports as funded so far (B). The links to a portfolio and to product holdings are kept on their side (PF.goalLink, HX.goalLink). */
export interface Goal { id: string; cid: string; name: string; kind: GoalKind; targetAmount: number; targetDate: string; startDate: string; status: GoalStatus; fundedAmount: number }

export interface AssetAlloc { equity: number; fixedIncome: number; cash: number; other: number }
/** One snapshot of the history of a portfolio: the date, the risk indicator level (1 to 5) and the equity share (%); a part the source did not report is `null`. */
export interface PfSnap { date: string; risk: number | null; equity: number | null }
/** `ret30` and `ret90` are returns in percent; `risk` is the level now (1 to 5); `policyLimitEquityPct` the equity limit of the portfolio policy (`null`: no limit defined); `cashReserveMinimum` the minimum cash of the portfolio policy in B (`null`: none defined; rule EN-09);
 * `riskProfileValidUntil` the last day the risk profile of the portfolio is valid (`null`: not reported). The cash of the portfolio is `value` x `alloc.cash` / 100. */
export interface Portfolio { id: string; cid: string; goalLink: Link; benchmarkLink: Link; value: number; ret30: number | null; ret90: number | null; risk: number | null; alloc: AssetAlloc | null; snaps: PfSnap[]; policyLimitEquityPct: number | null; cashReserveMinimum: number | null; riskProfileValidUntil: string | null }
export interface Benchmark { id: string; name: string; ret30: number | null; ret90: number | null }

export type MatInstr = 'reinvest' | 'redeem' | 'none';
export type AssetClass = 'equity_fund' | 'bond' | 'deposit' | 'money_market' | 'other';
/** The extension of a product holding (separate from the holdings the golden files use). `maturityDate` / `maturityAmount` are `null` for a product without a maturity; `instruction` is `null` when the source did not report it;
 * `assetClass` and `return30dPct` (percent, `null` when the source does not supply it) are the attributes of rule EN-09. */
export interface HoldingX { id: string; cid: string; productCode: string; goalLink: Link; maturityDate: string | null; maturityAmount: number | null; instruction: MatInstr | null; assetClass: AssetClass; return30dPct: number | null }

export type RiStatus = 'active' | 'paused' | 'cancelled' | 'replaced';
export type FailReason = 'insufficient_funds' | 'technical' | 'other';
/** `reason` is the reason of a failed execution (absent when the source did not report it, and for a successful one). */
export interface RiExec { date: string; ok: boolean; reason?: FailReason }
export interface RecurringInstruction { id: string; cid: string; productCode: string; holdingLink: Link; installment: number; schedule: { freq: 'monthly'; day: number }; status: RiStatus; history: RiExec[] }

export type PolicyKind = 'life' | 'health' | 'property' | 'other';
export type PolicyType = 'gadget' | 'life' | 'health' | 'vehicle' | 'other';
export type PolicyStatus = 'active' | 'expired' | 'cancelled' | 'lapsed';
export type Renewal = 'none' | 'processing' | 'confirmed';
/** `type` is the product type (rule EN-09), `kind` the broad category; `endDate` is `null` when the source did not report it; `renewal` is `null` when the source did not report it; `caseSync` says whether the service cases of the policy are reported (rule EN-02: a policy with no case is `none`, without the data it is `unavailable`). */
export interface InsurancePolicy { id: string; cid: string; kind: PolicyKind; type: PolicyType; status: PolicyStatus; startDate: string; endDate: string | null; renewal: Renewal | null; replacementPolicyId: string | null; caseSync: boolean }

export type CaseStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type CaseChannel = 'phone' | 'email' | 'branch' | 'app';
export type CaseType = 'complaint' | 'claim';
/** `category` is the normalised issue category; `slaDays` is `null` when no SLA is configured. */
export interface ServiceCase { id: string; cid: string; policyLink: Link; type: CaseType; channel: CaseChannel; category: string; status: CaseStatus; opened: string; resolved: string | null; slaDays: number | null }

export interface EntData { goals: Goal[]; portfolios: Portfolio[]; benchmarks: Benchmark[]; holdings: HoldingX[]; instructions: RecurringInstruction[]; policies: InsurancePolicy[]; cases: ServiceCase[] }
export type EntKind = keyof EntData;
export const emptyEnt = (): EntData => ({ goals: [], portfolios: [], benchmarks: [], holdings: [], instructions: [], policies: [], cases: [] });

/** Why a value or an entity is not available (rule EN-03, EN-05; the principle of DQ-01). */
export type NaWhy = 'off' | 'source' | 'stale' | 'history' | 'link' | 'none' | 'missing' | 'invalid' | 'sla' | 'zero' | 'inactive' | 'cash';
export type Res<T> = { ok: true; v: T } | { ok: false; why: NaWhy };
export const ok = <T,>(v: T): Res<T> => ({ ok: true, v });
export const na = (why: NaWhy): Res<never> => ({ ok: false, why });
