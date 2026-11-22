// Signal rules, evaluation (prototype srFacts / srLeaf / srNode / srEval / srVO / srRecs / srWhy): canonical facts of a customer, three-state evaluation of a
// condition tree (pass / fail / cannot be evaluated), the daily-run summary with flood, cooldown and per-RM cap, and the recommendations of a matched customer.
// Pure: customers, opportunities, transactions, the scenario flags and the data preset are explicit inputs.
import { custArea, inAreas, ruleAreas } from '../areas/areas.ts';
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { TODAY, dAdd, diff } from '../data/dates.ts';
import { isActive } from '../data/derive.ts';
import { holdings } from '../data/seed.ts';
import type { Customer, Opportunity, Transaction } from '../data/types.ts';
import { rcBases, rcBuild, type RcBases, type RcBlock } from './recommendation.ts';
import { intView, type IntState } from '../integration/status.ts';
import { kyc, rxCtx, rxRun, type RxEnv, type RxResult } from '../rx/engine.ts';
import { featureById, ftNa, ftValue, type FtCtx, type FtRes } from '../features/catalog.ts';
import { SCOPE_SOURCE, entFacts, entFld, entInstances, entRelated, isScopeKind, relDef, type EntFacts, type EntVal, type ScopeKind, type TargetKind } from '../features/scope.ts';
import type { EntRepo } from '../features/index.ts';
import { SR_DERIVED, SR_FIELDS, SR_OPS, srFld, srIsDerived, srKind, srLeaves, srTreeOf, srUnit, SR_FLOOD, srEntVal, srScopeErr, type SrField, type SrGroup, type SrLeaf, type SrNode, type SrPreset, type SrRelBlock, type SrRule, type SrScope } from './model.ts';
import type { SrBranch } from './model.ts';

/** Scenario flag lookup for the Rules screens (prototype srFx). */
export type SrFx = (k: string) => boolean;
export const SR_NOFX: SrFx = () => false;
/** `INT` is the state of the source systems (rules DI-01 to DI-04): where it is given, the age and the availability of the data come from it; without it the old constants apply. */
/** `FT` is what the derived features read (rule FT-03): the activity data and the entity data; absent while the entity pack is off, and then a feature has no value (`missing`). */
/** `ENT` is the repository of the entities (rule PE-10): a rule scoped to an entity reads its instances from it; the application passes it only while the entity pack is active, and without it such a rule cannot be evaluated (cause `off`). */
export interface SrData { CUS: readonly Customer[]; OPPS: readonly Opportunity[]; TXN: readonly Transaction[]; INT?: IntState; FT?: FtCtx; ENT?: EntRepo }
export type SrFacts = Record<string, any>;

/** The date a customer's data is as of: the scenario ages every second customer to 5 days. */
export const srAsof = (c: Customer, d: SrData, fx: SrFx = SR_NOFX): string => (fx('srstale') && d.CUS.indexOf(c) % 2 === 0 ? dAdd(-5) : kyc(d.CUS.indexOf(c)).asof);

/** Canonical fields derived from the demo data. */
export function srFacts(c: Customer, d: SrData): SrFacts {
  const i = d.CUS.indexOf(c), o = d.OPPS[i], h = holdings(c, d.OPPS), cash = (h.find((x) => x[0] === 'Cash') || ['', 0])[1] as number;
  const tx = d.TXN.filter((x) => x.cid === c.id).sort((a, b) => (a.date < b.date ? 1 : -1)), ci = tx.find((x) => x.type === 'cash_in'), ky = kyc(i);
  return {
    cash_balance: cash, idle_days: ci && cash > 0 ? -diff(ci.date) : null, last_cashin: ci ? ci.amt : null, days_since_txn: tx.length ? -diff((tx[0] as Transaction).date) : null,
    days_since_contact: -diff(c.last), aum: c.aum, maturity_days: o && o.type === 'maturity' ? o.b : null, aum_drop_pct: o && o.type === 'retention' ? o.b : null,
    tenure_years: c.ten, risk: c.risk, segment: c.seg, kyc_expired: ky.valid < TODAY, kyc_valid_until: ky.valid,
  };
}

/** The derived features a tree reads, on either side of a condition (rule FT-03). */
export const srDerivedIds = (tree: SrGroup): string[] => [...new Set(srLeaves(tree).flatMap((l) => [l.f, l.ref?.f ?? '']).filter((f) => f && srIsDerived(f)))];
/** The value of each derived feature of a customer, `null` with the cause under `~na:<id>` when it has none (rules FT-02, FT-09). Nothing is computed for a rule that reads none. */
export function srDerivedFacts(c: Customer, ids: readonly string[], d: SrData): SrFacts {
  const out: SrFacts = {};
  ids.forEach((id) => { const def = featureById(id), r: FtRes = def && d.FT ? ftValue(def, c.id, d.FT) : ftNa('missing'); out[id] = r.ok ? r.v : null; if (!r.ok) out['~na:' + id] = r.why; });
  return out;
}
const naWhy = (F: SrFacts, id: string): string => (F['~na:' + id] as string | undefined) ?? 'missing';

export type SrSt = 'pass' | 'fail' | 'na';
/** `rv` is the value of the other side of a condition that refers to a field (rule FT-05). */
export interface SrLeafRes { st: SrSt; why?: string; v?: unknown; rv?: unknown; nm?: 1 }
export interface SrNodeRes { n: SrNode; st: SrSt; kids?: SrNodeRes[]; why?: string; v?: unknown; rv?: unknown; nm?: 1 }
export interface SrMissX { miss: ReadonlySet<string> }

/** Rule FT-05: a condition whose value is another numeric field times a multiplier. Both sides are rounded to the rupiah (9 decimals) so a boundary is exact. */
function srRefLeaf(cd: SrLeaf, k: SrField, v: number, F: SrFacts): SrLeafRes {
  const r = cd.ref as { f: string; k: string }, rf = srFld(r.f), m = r.k === '' ? 1 : Number(r.k);
  if (!rf || rf[1] !== 'num' || k[1] !== 'num' || r.f === cd.f || srKind(r.f) !== srKind(cd.f) || !['gt', 'gte', 'lt', 'lte', 'eq'].includes(cd.op) || !Number.isFinite(m) || m <= 0) return { st: 'na', why: 'invalid', v };
  const rv = F[r.f]; if (rv == null) return { st: 'na', why: naWhy(F, r.f), v, rv: null };
  const q = (x: number): number => Math.round(x * 1e9) / 1e9, a = q(v), b = q(rv * m);
  const ok = cd.op === 'gt' ? a > b : cd.op === 'gte' ? a >= b : cd.op === 'lt' ? a < b : cd.op === 'lte' ? a <= b : Math.abs(a - b) < 1e-9;
  return { st: ok ? 'pass' : 'fail', v, rv };
}
/** The comparison of a value that is there with the value of a condition, by the type of the field (shared by the customer conditions and the conditions on an entity). */
export function srCmp(cd: SrLeaf, ty: string, v: any): SrLeafRes {
  if (ty === 'enum') { if (cd.op === 'in') return { st: String(cd.v).split('|').includes(v) ? 'pass' : 'fail', v }; return { st: (cd.op === 'is' ? v === cd.v : v !== cd.v) ? 'pass' : 'fail', v }; }
  if (ty === 'bool') return { st: String(v) === cd.v ? 'pass' : 'fail', v };
  if (ty === 'date') {
    if (!cd.v) return { st: 'na', why: 'invalid', v };
    const r = cd.op === 'lt' ? v < cd.v : cd.op === 'lte' ? v <= cd.v : cd.op === 'gt' ? v > cd.v : cd.op === 'gte' ? v >= cd.v : (v >= cd.v && v <= cd.v2);
    return { st: r ? 'pass' : 'fail', v };
  }
  const n = Number(cd.v); if (cd.v === '' || !Number.isFinite(n)) return { st: 'na', why: 'invalid', v };
  if (cd.op === 'btw') { const h = Number(cd.v2); if (cd.v2 === '' || !Number.isFinite(h)) return { st: 'na', why: 'invalid', v }; return { st: v >= n && v <= h ? 'pass' : 'fail', v }; }
  const r = cd.op === 'gt' ? v > n : cd.op === 'gte' ? v >= n : cd.op === 'lt' ? v < n : cd.op === 'lte' ? v <= n : Math.abs(v - n) < 1e-9;
  return { st: r ? 'pass' : 'fail', v };
}
export function srLeaf(cd: SrLeaf, F: SrFacts, X: SrMissX | null): SrLeafRes {
  const k = srFld(cd.f); if (!k) return { st: 'na', why: 'unknown' };
  // rule DQ-03: an operator the field type does not have is "cannot be evaluated" (cause `op`), never read as "=" or "is not"; the editor validation refuses it too (`srErr`)
  if (!SR_OPS[k[1]].includes(cd.op)) return { st: 'na', why: 'op', v: F[cd.f] };
  if (X && X.miss && X.miss.has(cd.f)) return { st: 'na', why: 'missing', v: null };
  const v = F[cd.f];
  if (v == null) return k[3] ? { st: 'fail', why: 'event', v } : { st: 'na', why: naWhy(F, cd.f), v };
  if (cd.ref) return srRefLeaf(cd, k, v, F);
  return srCmp(cd, k[1], v);
}
export function srNode(n: SrNode, F: SrFacts, miss: string, X: SrMissX | null, lf?: (c: SrLeaf) => SrLeafRes): SrNodeRes {
  if (n.t === 'c') { const r = (lf ? lf(n) : srLeaf(n, F, X)) as SrNodeRes; if (r.st === 'na' && miss === 'nm' && r.why !== 'op') { r.st = 'fail'; r.nm = 1; } return Object.assign({ n }, r); }
  // rule FT-04: under a negated group the option "missing = no match" does not apply, so NOT never turns a missing value into a match
  const kids = n.kids.map((k) => srNode(k, F, n.not ? 'ne' : miss, X, lf));
  let st: SrSt;
  if (!kids.length) st = 'na';
  else if (n.op === 'or') st = kids.some((k) => k.st === 'pass') ? 'pass' : kids.some((k) => k.st === 'na') ? 'na' : 'fail';
  else st = kids.some((k) => k.st === 'fail') ? 'fail' : kids.some((k) => k.st === 'na') ? 'na' : 'pass';
  if (n.not) st = st === 'pass' ? 'fail' : st === 'fail' ? 'pass' : 'na';   // NOT(pass) = fail, NOT(fail) = pass, NOT(cannot be evaluated) = cannot be evaluated
  return { n, st, kids };
}

/** Rule DQ-03, FT-02: does a condition of the evaluated tree have this cause of "cannot be evaluated"? */
const hasWhy = (r: SrNodeRes, w: string): boolean => (r.kids ? r.kids.some((k) => hasWhy(k, w)) : r.st === 'na' && r.why === w);

/** Rule PE-08: what a relation block found for an instance: the relation, the related record that satisfied it with its values, or the cause. */
export interface SrEntBlk { id: string; rel: string; st: SrSt; to?: TargetKind; rid?: string; v?: Record<string, EntVal>; na?: Record<string, string>; why?: string }
/** Rule PE-08: the evidence of one instance of a scoped rule: its kind and id, the values of the fields the rule reads (and of the ones its "Why?" names), the cause of each one it has no value for, and its relation blocks. */
/** Rule PE-16: a branch of the OR across the levels with its state, and the ids of the ones that held. */
export interface SrEntAny { passed: string[]; branches: { id: string; lv: string; rel?: string; st: SrSt; to?: TargetKind; rid?: string; v?: Record<string, EntVal>; na?: Record<string, string>; why?: string }[] }
export interface SrEntEv { kind: ScopeKind; id: string; v: Record<string, EntVal>; na: Record<string, string>; blocks: SrEntBlk[]; any?: SrEntAny }
export interface SrRow {
  c: Customer; F: SrFacts; st: 'match' | 'nomatch' | 'ne'; why: string; age: number; res: SrNodeRes | null; ex?: Opportunity | null; cool?: boolean; def?: boolean; /** rule PE-02: the instance a row of a scoped rule is about */ ent?: SrEntEv;
}
export interface SrEval {
  all: SrRow[]; rows: SrRow[]; matched: number; nomatch: number; ne: number; neStale: number; neMiss: number; /** rule DQ-03: customers not evaluated because a condition has an unknown operator; absent while there is none */ neOp?: number; /** rule FT-02: customers not evaluated because the history of a derived feature does not cover its window (they are counted in `neMiss` too); absent while there is none */ neHist?: number; basis: number; evald: number; stale: number;
  nNew: number; nEx: number; nCool: number; nDef: number; flood: boolean; pct: number; preset: SrPreset; ms: number;
  /** the sources the rule reads that are not available (`down`) or too old for its limit (`stale`); absent while every source is fine (rules DI-03, DI-04) */
  srcs?: { down: string[]; stale: string[] };
  /** rule PE-09: the numbers of a rule scoped to an entity, in instances (a customer whose instances cannot be read counts once, as not evaluable); absent for a customer rule */
  ent?: { kind: string; evaluated: number; matched: number; nomatch: number; ne: number };
}
/** Rule DI-03: the fields the editor offers. A field of a disconnected source is not offered; without a state every field is. */
/** Rule FT-03: with `derived` the derived features of the customer level follow the 13 fields (the editor passes it only when the entity pack is active); a feature of a disconnected source is not offered either. */
export const srCatalog = (INT: IntState | undefined, today: string = TODAY, derived = false): readonly SrField[] => {
  const v = INT ? intView(INT, today) : null, ok = !v ? SR_FIELDS : SR_FIELDS.filter((f) => v[f[2]]?.data !== 'missing'), base = ok.length === SR_FIELDS.length ? SR_FIELDS : ok;
  return derived ? [...base, ...SR_DERIVED.filter((f) => !v || v[f[2]]?.data !== 'missing')] : base;
};
/** Rule PE-10: the sources a rule reads: those of its conditions and, for a scoped rule, those of its kind of entity, of the kinds its blocks reach (the policy has none). */
export const srRuleSources = (R: { scope?: SrScope; relationBlocks?: SrRelBlock[]; anyOf?: SrBranch[] }, tree: SrGroup): string[] => {
  const u = new Set(srSources(tree));
  (R.anyOf ?? []).forEach((b) => { if (b.lv === 'customer') srSources(b.tree).forEach((x) => u.add(x)); else if (b.lv === 'block' && R.scope) { const d = relDef(R.scope.kind, b.rel ?? ''), x = d ? SCOPE_SOURCE[d.to] : null; if (x) u.add(x); } });   // rule PE-14
  if (R.scope && isScopeKind(R.scope.kind)) { const k = SCOPE_SOURCE[R.scope.kind]; if (k) u.add(k); (R.relationBlocks ?? []).forEach((b) => { const d = relDef(R.scope!.kind, b.rel), x = d ? SCOPE_SOURCE[d.to] : null; if (x) u.add(x); }); }
  return [...u];
};
/** The sources a rule reads, in the order of the source list. */
export const srSources = (tree: SrGroup): string[] => { const u = new Set(srLeaves(tree).flatMap((l) => [srFld(l.f)?.[2], l.ref ? srFld(l.ref.f)?.[2] : undefined]).filter((x): x is string => !!x)); return [...u]; };
/* ---------------- rules scoped to an entity (rules PE-01 to PE-10) ---------------- */
const whys = (r: SrNodeRes): string[] => (r.kids ? r.kids.flatMap(whys) : r.st === 'na' ? [r.why ?? 'missing'] : []);
/** The evaluation of one condition on an entity: the field of that kind, the operator of its type, the value of the record (rule PE-02, PE-04). */
function entLeaf(kind: string, f: EntFacts): (c: SrLeaf) => SrLeafRes {
  return (cd) => {
    const k = entFld(kind, cd.f); if (!k) return { st: 'na', why: 'unknown' };
    if (cd.ref || !SR_OPS[k.ty].includes(cd.op)) return { st: 'na', why: 'op', v: f.v[cd.f] };
    const v = f.v[cd.f]; if (v == null) return { st: 'na', why: f.na[cd.f] ?? 'missing', v: null };
    return srCmp(cd, k.ty, v);
  };
}
const ids = (t: SrGroup): string[] => [...new Set(srLeaves(t).map((l) => l.f))];
/** One relation block for one instance (rule PE-03): ANY related record that satisfies ALL the conditions of the block, on the same record. */
function blockEval(repo: EntRepo, kind: ScopeKind, rec: { id: string; cid?: string } & Record<string, any>, b: SrRelBlock, miss: string, extra: readonly string[]): SrEntBlk {
  const base = { id: b.id, rel: b.rel }, rt = entRelated(repo, kind, rec, b.rel);
  if (rt.st === 'unavailable') return { ...base, st: 'na', why: rt.why };
  if (rt.st === 'none') return { ...base, st: 'fail', why: 'none' };
  const need = ids(b.tree); let cause: string | undefined;
  for (const t of rt.recs) {
    const f = entFacts(repo, rt.to, t, need), r = srNode(b.tree, {}, miss, null, entLeaf(rt.to, f));
    if (r.st === 'pass') { const more = entFacts(repo, rt.to, t, extra.filter((x) => !need.includes(x))); return { ...base, st: 'pass', to: rt.to, rid: t.id, v: { ...f.v, ...more.v }, na: { ...f.na, ...more.na } }; }
    if (r.st === 'na') cause ??= whys(r)[0] ?? 'missing';
  }
  if (rt.unk) cause ??= 'link';
  return cause ? { ...base, st: 'na', to: rt.to, why: cause } : { ...base, st: 'fail', to: rt.to };
}
/** Rules PE-02, PE-06, PE-08, PE-10: the rows of one customer for a rule scoped to an entity, one per instance, or one "cannot be evaluated" row with the cause when the instances cannot be read. */
function scopedRows(R: { scope?: SrScope; relationBlocks?: SrRelBlock[]; anyOf?: SrBranch[]; why?: string }, c: Customer, F: SrFacts, age: number, d: SrData, miss: string, tree: SrGroup, X: SrMissX | null): SrRow[] {
  const ne = (why: string): SrRow[] => [{ c, F, st: 'ne', why, age, res: null }], sc = R.scope as SrScope, bl = R.relationBlocks ?? [], repo = d.ENT;
  if (srScopeErr(R) || !isScopeKind(sc.kind)) return ne('invalid');
  const kind = sc.kind as ScopeKind;
  if (!repo || !repo.on) return ne('off');
  const av = repo.avail(kind); if (!av.ok) return ne(av.why);
  const inst = entInstances(repo, kind, c.id); if (!inst.ok) return ne(inst.why);
  const keys = [...String(R.why || '').matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string);   // the fields the "Why?" names (rule PE-08)
  const an = R.anyOf ?? [], scIds = [...new Set([...ids(sc.tree), ...an.filter((b) => b.lv === 'scope').flatMap((b) => ids(b.tree)), ...keys.filter((k) => entFld(kind, k))])];
  const hasCust = srLeaves(tree).length > 0, cust = hasCust ? srNode(tree, F, miss, X) : null;
  const custBr = new Map(an.filter((b) => b.lv === 'customer').map((b) => [b.id, srNode(b.tree, F, miss, X)] as const));   // the customer branches of the OR hold for all the instances: evaluated once
  return inst.v.map((rec): SrRow => {
    const ent: SrEntEv = { kind, id: rec.id, v: {}, na: {}, blocks: [] };
    if (cust && cust.st === 'fail') return { c, F, st: 'nomatch', why: '', age, res: cust, ent };
    const f = entFacts(repo, kind, rec, scIds), eres = srLeaves(sc.tree).length ? srNode(sc.tree, {}, miss, null, entLeaf(kind, f)) : null;
    ent.v = f.v; ent.na = f.na;
    let parts: SrSt[] = [...(cust ? [cust.st] : []), ...(eres ? [eres.st] : [])], causes = [...(cust ? whys(cust) : []), ...(eres ? whys(eres) : [])];
    if (!(eres && eres.st === 'fail')) for (const b of bl) {
      const dd = relDef(kind, b.rel), pre = b.rel + '_', extra = dd ? keys.filter((k) => k.startsWith(pre) && entFld(dd.to, k.slice(pre.length))).map((k) => k.slice(pre.length)) : [];
      const r = blockEval(repo, kind, rec, b, miss, extra); ent.blocks.push(r); parts.push(r.st); if (r.st === 'na') causes.push(r.why ?? 'missing');
      if (r.st === 'fail') break;
    }
    if (an.length && !parts.includes('fail')) {   // rules PE-14, PE-16: the OR across the levels, three-valued; the branches that held are kept
      const br: SrEntAny['branches'] = an.map((b) => {
        if (b.lv === 'customer') { const r = custBr.get(b.id) as SrNodeRes; return { id: b.id, lv: b.lv, st: r.st, ...(r.st === 'na' ? { why: whys(r)[0] ?? 'missing' } : {}) }; }
        if (b.lv === 'scope') { const r = srNode(b.tree, {}, miss, null, entLeaf(kind, f)); return { id: b.id, lv: b.lv, st: r.st, ...(r.st === 'na' ? { why: whys(r)[0] ?? 'missing' } : {}) }; }
        const dd = relDef(kind, b.rel ?? ''), pre = (b.rel ?? '') + '_', extra = dd ? keys.filter((k) => k.startsWith(pre) && entFld(dd.to, k.slice(pre.length))).map((k) => k.slice(pre.length)) : [];
        const x = blockEval(repo, kind, rec, { id: b.id, rel: b.rel ?? '', tree: b.tree }, miss, extra);
        return { id: b.id, lv: b.lv, rel: b.rel, st: x.st, ...(x.to ? { to: x.to } : {}), ...(x.rid ? { rid: x.rid } : {}), ...(x.v ? { v: x.v } : {}), ...(x.na ? { na: x.na } : {}), ...(x.why ? { why: x.why } : {}) };
      });
      const passed = br.filter((x) => x.st === 'pass').map((x) => x.id), ast: SrSt = passed.length ? 'pass' : br.some((x) => x.st === 'na') ? 'na' : 'fail';
      ent.any = { passed, branches: br }; parts.push(ast); if (ast === 'na') br.filter((x) => x.st === 'na').forEach((x) => causes.push(x.why ?? 'missing'));
    }
    const st: SrSt = parts.includes('fail') ? 'fail' : parts.includes('na') ? 'na' : parts.length ? 'pass' : 'na';
    const ev: Record<string, { k: string; f: string; v: EntVal }> = {};
    scIds.forEach((k) => { ev[k] = { k: kind, f: k, v: f.v[k] ?? null }; });
    ent.blocks.forEach((r) => { const dd = relDef(kind, r.rel); if (r.v && dd) Object.keys(r.v).forEach((k) => { ev[r.rel + '_' + k] = { k: dd.to, f: k, v: r.v![k] ?? null }; }); });
    (ent.any?.branches ?? []).forEach((r) => { const dd = relDef(kind, r.rel ?? ''); if (r.st === 'pass' && r.lv === 'block' && r.v && dd) Object.keys(r.v).forEach((k) => { ev[(r.rel ?? '') + '_' + k] ??= { k: dd.to, f: k, v: r.v![k] ?? null }; }); });
    const why = st !== 'na' ? '' : causes.includes('op') ? 'op' : causes.includes('history') ? 'history' : causes[0] ?? 'missing';
    return { c, F: { ...F, '~ev': ev }, st: st === 'pass' ? 'match' : st === 'fail' ? 'nomatch' : 'ne', why, age, res: cust, ent };
  });
}
/** The dry run of a rule over every customer. `ms` is the prototype's measured run time; callers that compare results ignore it. */
export function srEval(R: Pick<SrRule, 'type' | 'miss' | 'g'> & { tree?: SrGroup; conds?: any[]; mode?: string; areas?: string[]; scope?: SrScope; relationBlocks?: SrRelBlock[]; anyOf?: SrBranch[]; why?: string }, d: SrData, opt: { preset?: SrPreset } = {}, fx: SrFx = SR_NOFX): SrEval {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const g = R.g || ({} as SrRule['g']), tree = srTreeOf(R), pre = opt.preset || 'live', all: SrRow[] = [], X: { miss: Set<string> } = { miss: new Set() }, miss = R.miss || 'ne', lim = Number(g.stale) || 2;
  const first = srLeaves(tree)[0];
  // rules DI-03, DI-04: the state of the sources the rule reads. Unavailable: nothing can be evaluated. Older than the rule's limit: every customer is stale.
  const IV = d.INT ? intView(d.INT, TODAY) : null, used = IV ? srRuleSources(R, tree) : [], down = used.filter((n) => IV?.[n]?.data === 'missing'), srcAge = used.reduce((m, n) => (down.includes(n) ? m : Math.max(m, IV?.[n]?.age ?? 0)), 0);
  const staleSrc = used.filter((n) => !down.includes(n) && (IV?.[n]?.age ?? 0) > lim);
  if ((pre === 'missing' || fx('srmiss')) && first) X.miss.add(first.f);
  let neStale = 0, neMiss = 0, neOp = 0, neHist = 0;
  const dIds = [...new Set([tree, ...(R.anyOf ?? []).filter((b) => b.lv === 'customer').map((b) => b.tree)].flatMap(srDerivedIds))];   // rule FT-03: the derived features are computed only for a rule that reads one
  const areas = ruleAreas(R as { areas?: string[] });   // rule AR-03: a customer out of the areas of the rule is not evaluated at all
  d.CUS.forEach((c, ci) => {
    if (!inAreas(areas, custArea(c))) return;
    const F = dIds.length ? { ...srFacts(c, d), ...srDerivedFacts(c, dIds, d) } : srFacts(c, d); let age = -diff(srAsof(c, d, fx)); if (pre === 'stale' && ci % 2 === 0) age = Math.max(age, 5);
    if (down.length) { neMiss++; all.push({ c, F, st: 'ne', why: 'missing', age, res: null }); return; }
    const old = Math.max(age, srcAge);
    if (old > lim) { neStale++; all.push({ c, F, st: 'ne', why: 'stale', age: old, res: null }); return; }
    if (R.scope) {   // rules PE-02, PE-10: one row per instance of the entity
      scopedRows(R, c, F, age, d, miss, tree, X).forEach((x) => {
        all.push(x); if (x.st !== 'ne') return;
        if (x.why === 'stale') neStale++; else if (x.why === 'op') neOp++; else { neMiss++; if (x.why === 'history') neHist++; }
      });
      return;
    }
    const res = srNode(tree, F, miss, X), st = !srLeaves(tree).length ? 'ne' : res.st === 'pass' ? 'match' : res.st === 'fail' ? 'nomatch' : 'ne';
    const bad = st === 'ne' && !!res && hasWhy(res, 'op'), hist = st === 'ne' && !bad && !!res && hasWhy(res, 'history');   // causes: an unknown operator (DQ-03), then a history that does not cover the window (FT-02)
    if (st === 'ne') { if (bad) neOp++; else { neMiss++; if (hist) neHist++; } }
    all.push({ c, F, st, why: st === 'ne' ? (bad ? 'op' : hist ? 'history' : 'missing') : '', age, res });
  });
  if (fx('srnores')) all.forEach((x) => { if (x.st === 'match') x.st = 'nomatch'; });
  all.forEach((x) => {
    if (x.st !== 'match') return;
    x.ex = d.OPPS.find((o) => o.cid === x.c.id && o.type === R.type && isActive(o)) || null;
    x.cool = !x.ex && d.OPPS.some((o) => o.cid === x.c.id && o.type === R.type && -diff(o.created) < (Number(g.cool) || 0));
    x.def = false;
  });
  const cap = Number(g.cap) || 10, by: Record<string, number> = {}, over = new Map<string, boolean>();   // rule PE-06: a customer counts once for the cap of its RM, whatever its number of instances
  all.filter((x) => x.st === 'match' && !x.ex && !x.cool).forEach((x) => { if (!over.has(x.c.id)) { by[x.c.rm] = (by[x.c.rm] || 0) + 1; over.set(x.c.id, (by[x.c.rm] as number) > cap); } if (over.get(x.c.id)) x.def = true; });
  const rows = all.filter((x) => x.st === 'match'), nm = all.filter((x) => x.st === 'nomatch').length, evald = rows.length + nm, ne = all.length - evald;
  const flood = fx('srflood') || (evald > 0 && rows.length / evald * 100 > SR_FLOOD.pct && rows.length >= SR_FLOOD.min);
  return {
    all, rows, matched: rows.length, nomatch: nm, ne, neStale, neMiss, basis: d.CUS.length, evald, stale: neStale, ...(neOp ? { neOp } : {}), ...(neHist ? { neHist } : {}), nNew: rows.filter((r) => !r.ex && !r.cool && !r.def).length, nEx: rows.filter((r) => r.ex).length,
    nCool: rows.filter((r) => r.cool).length, nDef: rows.filter((r) => r.def).length, flood, pct: evald ? Math.round(rows.length / evald * 100) : 0, preset: pre,
    ...(down.length || staleSrc.length ? { srcs: { down, stale: staleSrc } } : {}),
    ...(R.scope ? { ent: { kind: R.scope.kind, evaluated: evald, matched: rows.length, nomatch: nm, ne } } : {}),
    ms: typeof performance !== 'undefined' ? Math.max(1, Math.round(performance.now() - t0)) : 1,
  };
}

/** The opportunity a matched customer would get: their real one of this type, or a simulated one (id SIM-...). */
export function srVO(R: Pick<SrRule, 'type'>, row: Pick<SrRow, 'c' | 'F'>, d: SrData): Opportunity {
  const c = row.c, F = row.F, o = d.OPPS.find((z) => z.cid === c.id && z.type === R.type);
  if (o) return Object.assign({}, o, { id: 'SIM-' + c.id.slice(4) });
  const h = holdings(c, d.OPPS), hv = (n: string): number => (h.find((x) => x[0] === n) || ['', 0])[1] as number;
  return {
    id: 'SIM-' + c.id.slice(4), cid: c.id, type: R.type, pri: 'medium', score: 0, status: 'new', created: TODAY, expiry: dAdd(30), due: TODAY,
    product: ({ investment: 'Fixed Income', maturity: 'Time Deposit', inactivity: 'Mutual Fund', retention: 'Mutual Fund', campaign: 'Mutual Fund' } as Record<string, string>)[R.type],
    a: R.type === 'investment' ? Math.round(hv('Cash') * 10) / 10 : R.type === 'maturity' ? Math.round(hv('Time Deposit') * 10) / 10 : 0,
    b: R.type === 'investment' ? (F.idle_days || 0) : R.type === 'maturity' ? (F.maturity_days || 0) : R.type === 'retention' ? (F.aum_drop_pct || 0) : R.type === 'inactivity' ? (F.days_since_txn || 0) : 0,
    ch: 'phone', rm: c.rm,
  } as Opportunity;
}
/** Ranked recommendations for a matched customer; the rule's own weights and candidate set apply. */
export function srRecs(R: Pick<SrRule, 'type' | 'w' | 'recs'> & { id?: string; rc?: RcBlock; ver?: number; name?: string; sev?: string }, row: Pick<SrRow, 'c' | 'F'>, d: SrData, env: RxEnv): RxResult {
  const o = srVO(R, row, d);
  if (R.rc) o.src = { run: '', date: '', signals: [], F: row.F as never };   // the facts the amount presets read (rule RC-08)
  const x = rxCtx(o, env);
  x.srKeys = R.recs && R.recs.length ? R.recs : null; x.srW = !!R.w; x.srRule = R.id || '';
  if (R.rc) x.rcCands = rcBuild(R.rc.items, { rule: R.id || '', ver: R.ver || 0, name: R.name || '', sev: (R.sev || 'medium') as 'high' }, x, env.catalog).cands;
  return rxRun(x, env, R.w || env.weights);
}
/** The amount bases of the matching customers of a rule, for the warning of rule RC-13 (no environment needed: the base is the verified amount or the cash holding, as `rxCtx` has it). */
export function srRcBases(R: Pick<SrRule, 'type'>, rows: readonly Pick<SrRow, 'c' | 'F'>[], d: SrData): RcBases[] {
  return rows.map((row) => {
    const o = srVO(R, row, d); o.src = { run: '', date: '', signals: [], F: row.F as never };
    const verified = o.type === 'investment' || o.type === 'maturity', cash = (holdings(row.c, d.OPPS).find((h) => h[0] === 'Cash') || ['', 0])[1] as number;
    return rcBases({ o, amtBase: verified ? o.a : cash });
  });
}
/** The "why" text of a rule filled with a customer's real values (masked for roles without customer data). */
export function srWhy(R: { why?: string }, F: SrFacts, mask: boolean, lang: Lang): string {
  const s = R.why || translate(lang, 'sr.whyDef');
  return s.replace(/\{(\w+)\}/g, (m, k: string) => {
    const f = srFld(k); if (!f) { const e = F['~ev']?.[k] as { k: string; f: string; v: EntVal } | undefined; return !e ? m : mask ? '•••' : e.v == null ? '—' : srEntVal(e.k, e.f, e.v, lang); }   // rule PE-08: a field of the instance or of a block
    if (mask) return '•••';
    const v = F[k]; return v == null ? '—' : (f[1] === 'num' ? srUnit(k, v, lang) : f[1] === 'bool' ? translate(lang, 'sr.b.' + v) : v);
  });
}
