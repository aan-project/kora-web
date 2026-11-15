// What a rule that is scoped to an entity reads (rules PE-01 to PE-05, PE-10; owner decision 2026-10-29, P6c stage 2): the attributes and the features of one kind of entity, the relations between the kinds
// (one hop) and the instances of a customer. This is the only place where the rule engine reads the records of the entities (rule EN-08): the evaluator and the validation import this file, not the entities.
// Pure: the repository (the pack switch, the status of the sources) is an argument; a value that is not there is "not available" with its cause, never 0 or false (DQ-01 to DQ-08).
import type { EntRepo } from '../entities/repo.ts';
import type { Benchmark, Goal, HoldingX, InsurancePolicy, Link, NaWhy, Portfolio, RecurringInstruction, ServiceCase } from '../entities/types.ts';
import { FEATURES } from './catalog.ts';

/** The kinds of entity a rule can be scoped to: a signal is made per instance of one of them. */
export type ScopeKind = 'goals' | 'portfolios' | 'holdings' | 'instructions' | 'policies' | 'cases';
/** The kinds a relation block can reach: the six and the benchmark. */
export type TargetKind = ScopeKind | 'benchmarks';
export const SCOPE_KINDS: readonly ScopeKind[] = ['goals', 'portfolios', 'holdings', 'instructions', 'policies', 'cases'];
export const isScopeKind = (k: string): k is ScopeKind => (SCOPE_KINDS as readonly string[]).includes(k);
export const isTargetKind = (k: string): k is TargetKind => isScopeKind(k) || k === 'benchmarks';
/** The source of P4 each kind reads (rule EN-05); a policy has none. */
export const SCOPE_SOURCE: Readonly<Record<TargetKind, string | null>> = { goals: 'WMS', portfolios: 'WMS', holdings: 'WMS', instructions: 'WMS', policies: 'Insurance System', cases: 'CRM', benchmarks: 'WMS' };

export type EntTy = 'num' | 'enum' | 'bool' | 'date';
/** A field of an entity: an attribute (read from the record) or a feature (computed from it and its relations). `u` is the unit code of the text of a number: `b` amount, `d` days, `p` percent or points. */
/** The label of a field is in the i18n files, `sr.efld.<id>` (rule UI-06); `cat` is the category of a feature (the Badge of the field list), absent for an attribute. */
export interface EntFld { id: string; ty: EntTy; u: 'b' | 'd' | 'p' | ''; values?: readonly string[]; attr: boolean; cat?: string }
export type EntVal = string | number | boolean | null;
const A = (id: string, ty: EntTy, u: EntFld['u'], values?: readonly string[]): EntFld => ({ id, ty, u, values, attr: true });

const ATTRS: Record<TargetKind, readonly (EntFld & { read: (r: any) => EntVal })[]> = {
  goals: [
    { ...A('status', 'enum', '', ['active', 'completed', 'cancelled', 'paused']), read: (r: Goal) => r.status },
    { ...A('goal_kind', 'enum', '', ['retirement', 'education', 'home', 'other']), read: (r: Goal) => r.kind },
    { ...A('target_amount', 'num', 'b'), read: (r: Goal) => r.targetAmount },
    { ...A('funded_amount', 'num', 'b'), read: (r: Goal) => r.fundedAmount },
    { ...A('target_date', 'date', ''), read: (r: Goal) => r.targetDate },
  ],
  portfolios: [
    { ...A('risk_level', 'num', ''), read: (r: Portfolio) => r.risk },
    { ...A('portfolio_value', 'num', 'b'), read: (r: Portfolio) => r.value },
    { ...A('return_30d_pct', 'num', 'p'), read: (r: Portfolio) => r.ret30 },
    { ...A('return_90d_pct', 'num', 'p'), read: (r: Portfolio) => r.ret90 },
    { ...A('policy_limit_equity_pct', 'num', 'p'), read: (r: Portfolio) => r.policyLimitEquityPct },
    { ...A('risk_profile_valid_until', 'date', ''), read: (r: Portfolio) => r.riskProfileValidUntil },
  ],
  holdings: [
    { ...A('asset_class', 'enum', '', ['equity_fund', 'bond', 'deposit', 'money_market', 'other']), read: (r: HoldingX) => r.assetClass },
    { ...A('maturity_date', 'date', ''), read: (r: HoldingX) => r.maturityDate },
    { ...A('maturity_instruction', 'enum', '', ['reinvest', 'redeem', 'none']), read: (r: HoldingX) => r.instruction },
  ],
  instructions: [
    { ...A('instruction_status', 'enum', '', ['active', 'paused', 'cancelled', 'replaced']), read: (r: RecurringInstruction) => r.status },
    { ...A('installment', 'num', 'b'), read: (r: RecurringInstruction) => r.installment },
  ],
  policies: [
    { ...A('policy_kind', 'enum', '', ['life', 'health', 'property', 'other']), read: (r: InsurancePolicy) => r.kind },
    { ...A('policy_type', 'enum', '', ['gadget', 'life', 'health', 'vehicle', 'other']), read: (r: InsurancePolicy) => r.type },
    { ...A('policy_status', 'enum', '', ['active', 'expired', 'cancelled', 'lapsed']), read: (r: InsurancePolicy) => r.status },
    { ...A('end_date', 'date', ''), read: (r: InsurancePolicy) => r.endDate },
    { ...A('renewal_status', 'enum', '', ['none', 'processing', 'confirmed']), read: (r: InsurancePolicy) => r.renewal },
  ],
  cases: [
    { ...A('case_type', 'enum', '', ['complaint', 'claim']), read: (r: ServiceCase) => r.type },
    { ...A('case_channel', 'enum', '', ['phone', 'email', 'branch', 'app']), read: (r: ServiceCase) => r.channel },
    { ...A('case_status', 'enum', '', ['open', 'in_progress', 'resolved', 'closed']), read: (r: ServiceCase) => r.status },
    { ...A('opened', 'date', ''), read: (r: ServiceCase) => r.opened },
    { ...A('sla_days', 'num', 'd'), read: (r: ServiceCase) => r.slaDays },
  ],
  benchmarks: [
    { ...A('benchmark_return_30d_pct', 'num', 'p'), read: (r: Benchmark) => r.ret30 },
    { ...A('benchmark_return_90d_pct', 'num', 'p'), read: (r: Benchmark) => r.ret90 },
  ],
};
const featFlds = (kind: TargetKind): EntFld[] => FEATURES.filter((f) => f.level === 'entity' && f.entity === kind).map((f) => ({ id: f.id, ty: f.type === 'bool' ? 'bool' as const : 'num' as const, u: f.type === 'amount' ? 'b' as const : f.type === 'days' ? 'd' as const : f.type === 'pct' || f.type === 'pts' ? 'p' as const : '' as const, attr: false, cat: f.category }));
/** The fields a condition about this kind of entity can use: its attributes, then its derived features (rule PE-04). */
export const entFields = (kind: TargetKind): readonly EntFld[] => [...ATTRS[kind].map(({ read: _r, ...f }) => f), ...featFlds(kind)];
export const entFld = (kind: string, id: string): EntFld | undefined => (isTargetKind(kind) ? entFields(kind).find((f) => f.id === id) : undefined);
/** True for the id of a field of the customer level (one of the 13 canonical fields or a customer feature): such a field is refused in an entity condition (rule PE-04). */
export const isCustomerFieldId = (id: string, canonical: readonly string[]): boolean => canonical.includes(id) || FEATURES.some((f) => f.level === 'customer' && f.id === id);

/** One-hop relations from a kind (rule PE-03): the kind they lead to and whether they lead to many records. */
export const ENT_RELS: Readonly<Record<ScopeKind, Readonly<Record<string, { to: TargetKind; many: boolean }>>>> = {
  goals: { holdings: { to: 'holdings', many: true }, portfolios: { to: 'portfolios', many: true } },
  portfolios: { goal: { to: 'goals', many: false }, benchmark: { to: 'benchmarks', many: false } },
  holdings: { goal: { to: 'goals', many: false } },
  instructions: { holding: { to: 'holdings', many: false } },
  policies: { cases: { to: 'cases', many: true } },
  cases: { policy: { to: 'policies', many: false } },
};
export const relDef = (kind: string, rel: string): { to: TargetKind; many: boolean } | undefined => (isScopeKind(kind) ? ENT_RELS[kind][rel] : undefined);

export type Rec = { id: string; cid?: string } & Record<string, any>;
export type Inst = { ok: true; v: Rec[] } | { ok: false; why: NaWhy };
/** The instances of a kind that a customer has, ordered by id (rule PE-13), or why they cannot be read (pack off, source missing or old). */
export function entInstances(repo: EntRepo, kind: ScopeKind, cid: string): Inst {
  const r = kind === 'goals' ? repo.goals(cid) : kind === 'portfolios' ? repo.portfolios(cid) : kind === 'holdings' ? repo.holdings(cid) : kind === 'instructions' ? repo.instructions(cid) : kind === 'policies' ? repo.policies(cid) : repo.cases(cid);
  return r.ok ? { ok: true, v: (r.v as Rec[]).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) } : { ok: false, why: r.why };
}
/** The values of the fields of one record: `v` the values (`null` when there is none) and `na` the cause of each missing one. Only the requested ids are read; the features of a record are computed once. */
export interface EntFacts { v: Record<string, EntVal>; na: Record<string, string> }
export function entFacts(repo: EntRepo, kind: TargetKind, rec: Rec, ids: readonly string[]): EntFacts {
  const out: EntFacts = { v: {}, na: {} }, attrs = ATTRS[kind];
  let feats: ReturnType<EntRepo['features']> | null = null;
  for (const id of ids) {
    const a = attrs.find((x) => x.id === id);
    if (a) { const x = a.read(rec); out.v[id] = x ?? null; if (x == null) out.na[id] = a.id === 'sla_days' ? 'sla' : 'missing'; continue; }
    if (!entFld(kind, id)) { out.v[id] = null; out.na[id] = 'unknown'; continue; }
    if (kind === 'benchmarks') { out.v[id] = null; out.na[id] = 'invalid'; continue; }
    feats ??= repo.features(kind, rec.id);
    if (!feats.ok) { out.v[id] = null; out.na[id] = feats.why; continue; }
    const f = feats.v[id]; if (f && f.ok) out.v[id] = f.v; else { out.v[id] = null; out.na[id] = f ? f.why : 'missing'; }
  }
  return out;
}

/** `unk`: some record of the customer has a link that is not available, so a record that could be related is not known (a block that finds no match then cannot be evaluated). */
export type Related = { st: 'established'; to: TargetKind; recs: Rec[]; unk?: boolean } | { st: 'none' } | { st: 'unavailable'; why: NaWhy };
const unav = (repo: EntRepo, kinds: TargetKind[]): Related => { for (const k of kinds) { const a = repo.avail(k); if (!a.ok) return { st: 'unavailable', why: a.why }; } return { st: 'unavailable', why: 'link' }; };
const fromRel = (repo: EntRepo, r: { st: 'established'; to: unknown } | { st: 'none' } | { st: 'unavailable' }, to: TargetKind, kinds: TargetKind[]): Related => (r.st === 'established' ? { st: 'established', to, recs: [r.to as Rec] } : r.st === 'none' ? { st: 'none' } : unav(repo, kinds));
const linkOf = (l: Link, all: readonly Rec[]): { st: 'established'; to: Rec } | { st: 'none' } | { st: 'unavailable' } => (l.k === 'none' ? { st: 'none' } : l.k === 'unavailable' ? { st: 'unavailable' } : ((t) => (t ? { st: 'established' as const, to: t } : { st: 'unavailable' as const }))(all.find((x) => x.id === l.id)));
/** The records related to an instance through one relation (rule PE-03): established with the records, none, or unavailable with the cause. */
export function entRelated(repo: EntRepo, kind: ScopeKind, rec: Rec, rel: string): Related {
  const cid = rec.cid as string;
  if (kind === 'holdings' && rel === 'goal') return fromRel(repo, repo.rel.holdingGoal(rec as unknown as HoldingX), 'goals', ['holdings', 'goals']);
  if (kind === 'portfolios' && rel === 'goal') return fromRel(repo, repo.rel.portfolioGoal(rec as unknown as Portfolio), 'goals', ['portfolios', 'goals']);
  if (kind === 'portfolios' && rel === 'benchmark') return fromRel(repo, repo.rel.portfolioBenchmark(rec as unknown as Portfolio), 'benchmarks', ['portfolios', 'benchmarks']);
  if (kind === 'instructions' && rel === 'holding') return fromRel(repo, repo.rel.instructionHolding(rec as unknown as RecurringInstruction), 'holdings', ['instructions', 'holdings']);
  if (kind === 'policies' && rel === 'cases') { const r = repo.rel.policyCases(rec as unknown as InsurancePolicy); return r.st === 'established' ? { st: 'established', to: 'cases', recs: r.to as unknown as Rec[] } : r.st === 'none' ? { st: 'none' } : unav(repo, ['policies', 'cases']); }
  if (kind === 'cases' && rel === 'policy') { const p = repo.policies(cid); if (!p.ok) return { st: 'unavailable', why: p.why }; const r = linkOf((rec as unknown as ServiceCase).policyLink, p.v as unknown as Rec[]); return r.st === 'established' ? { st: 'established', to: 'policies', recs: [r.to] } : r.st === 'none' ? { st: 'none' } : { st: 'unavailable', why: 'link' }; }
  if (kind === 'goals' && (rel === 'holdings' || rel === 'portfolios')) {   // the other side of a link kept on the holding / the portfolio: the records of the customer that name this goal
    const all = rel === 'holdings' ? repo.holdings(cid) : repo.portfolios(cid); if (!all.ok) return { st: 'unavailable', why: all.why };
    const hit: Rec[] = []; let unk = false;
    for (const x of (all.v as unknown as Rec[]).slice().sort((a, b) => (a.id < b.id ? -1 : 1))) { const r = rel === 'holdings' ? repo.rel.holdingGoal(x as unknown as HoldingX) : repo.rel.portfolioGoal(x as unknown as Portfolio); if (r.st === 'established' && (r.to as Goal).id === rec.id) hit.push(x); else if (r.st === 'unavailable') unk = true; }
    return hit.length ? { st: 'established', to: rel, recs: hit, ...(unk ? { unk: true } : {}) } : unk ? { st: 'unavailable', why: 'link' } : { st: 'none' };
  }
  return { st: 'unavailable', why: 'invalid' };
}
/** True when `id` is the id of a field of some kind of entity (an attribute or a feature): such a field is refused in the customer conditions (rule PE-04). */
export const isEntityFieldId = (id: string): boolean => ([...SCOPE_KINDS, 'benchmarks'] as TargetKind[]).some((k) => entFields(k).some((f) => f.id === id));
