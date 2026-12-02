// Signal rules, model (prototype section "Signal rules": constants, canonical fields, condition tree, normal form, stored-shape migration, diff, readable text).
// Pure. The language is an explicit argument wherever text is built. Ids come from a module counter like the prototype's SR_UID.
import { RISK_KEYS } from '../risk/scale.ts';
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { dfmt } from '../data/format.ts';
import { rcClean, rcClone, rcEqual, rcSummary, type RcBlock, type RcRef } from './recommendation.ts';
import { RX_F, type RxWeights } from '../rx/weights.ts';
import { FT_CUSTOMER, featureById, type FtDef } from '../features/catalog.ts';
import { areaName, cleanAreas } from '../areas/areas.ts';
import { FREEZE_KEYS } from '../freeze/freeze.ts';
import { entFld, isScopeKind, relDef } from '../features/scope.ts';

export const SR_KEY = 'srules', SR_CFG_KEY = 'srcfg', SR_TIP_KEY = 'srtips';
/** Version of the stored rule shape, kept beside the rules: 2 added the optional Recommendation candidates block `rc` (rule RC-07); 3 adds the negation of a group (`not`), the reference of a condition to another field (`ref`) and the derived features as fields (rule FT-06); 4 adds the scope to an entity and the relation blocks (rule PE-01); 5 adds the OR across the levels `anyOf` (rule PE-14); 6 (rule RL-04, owner decision 2026-10-30) has no maker-checker: the statuses `changes` and `approved` and the fields `appr` and `reviewer` are gone (`srMig` turns a stored `changes` into `rejected` and `approved` into `proposed`). A rule stored without them stays valid and has the result it had. */
export const SR_SCHEMA_KEY = 'srschema', SR_SCHEMA = 6;
export type SrTy = 'num' | 'enum' | 'bool' | 'date';
/** [key, type, source system, event-field flag]. An event field has no value when the event did not happen. */
export type SrField = readonly [string, SrTy, string, (1 | undefined)?];
export const SR_FIELDS: readonly SrField[] = [['cash_balance', 'num', 'Core Banking'], ['idle_days', 'num', 'Core Banking', 1], ['last_cashin', 'num', 'Core Banking', 1], ['days_since_txn', 'num', 'Transaction System'], ['days_since_contact', 'num', 'CRM'], ['aum', 'num', 'WMS'], ['maturity_days', 'num', 'WMS', 1], ['aum_drop_pct', 'num', 'WMS', 1], ['tenure_years', 'num', 'Customer Master'], ['risk', 'enum', 'Customer Master'], ['segment', 'enum', 'Customer Master'], ['kyc_expired', 'bool', 'Customer Master'], ['kyc_valid_until', 'date', 'Customer Master']];
export const SR_UNIT: Readonly<Record<string, string>> = { cash_balance: 'b', last_cashin: 'b', aum: 'b', idle_days: 'd', days_since_txn: 'd', days_since_contact: 'd', maturity_days: 'd', aum_drop_pct: 'p', tenure_years: 'y', kyc_valid_until: 'dt' };
const ftField = (d: FtDef): SrField => [d.id, d.type === 'bool' ? 'bool' : 'num', d.source ?? ''];
/** Rule FT-03, FT-09: the derived features of the customer level, as fields (the editor offers them only when the entity pack is active). */
export const SR_DERIVED: readonly SrField[] = FT_CUSTOMER.map(ftField);
export const SR_ENUM: Readonly<Record<string, readonly string[]>> = { risk: RISK_KEYS, segment: ['Priority', 'Affluent', 'Mass'], kyc_expired: ['true', 'false'], ...Object.fromEntries(SR_DERIVED.filter((f) => f[1] === 'bool').map((f) => [f[0], ['true', 'false']])) };
export const SR_OPS: Readonly<Record<SrTy, readonly string[]>> = { num: ['gt', 'gte', 'lt', 'lte', 'eq', 'btw'], enum: ['is', 'isnot', 'in'], bool: ['is'], date: ['lt', 'lte', 'gt', 'gte', 'btw'] };
export const SR_CAND: Readonly<Record<string, readonly string[]>> = { investment: ['DEP', 'FIF', 'BND', 'EQF', 'VFY'], maturity: ['RNW', 'RNB', 'FIF', 'MMF', 'VFY'], inactivity: ['VFY', 'MMF', 'CCD', 'PLN'], retention: ['VFY', 'SWT', 'DEP'], campaign: ['INS', 'CMP', 'VFY', 'CCD', 'PLN'] };
/** The asset class of the catalogue each automatic recommendation (a key of `SR_CAND`) belongs to (rule RC-14, owner 2026-11-19): the switches of a rule list EVERY class of the catalogue and, under each, the recommendations the engine makes for it; a class with no key (Stocks, ETF Gold, CASA, FX) says it has none yet and points to the Recommendation candidates. A key that is in no class is under "Other". */
export const SR_CAND_CLASS: Readonly<Record<string, readonly string[]>> = { td: ['DEP', 'RNW'], mf: ['FIF', 'MMF', 'EQF', 'CMP', 'SWT'], bond: ['BND', 'RNB'], casa: [], fx: [], stock: [], gold: [], bancas: ['INS'], credit: ['CCD', 'PLN'] };
export const SR_FLOOD = { pct: 10, min: 5 }, SR_MAXC = 12, SR_DEPTH = 3;
export const SR_STS = ['draft', 'proposed', 'approved', 'rejected', 'scheduled', 'active', 'paused', 'archived'] as const;
export const SR_WF: readonly string[] = ['draft', 'proposed', 'approved', 'rejected'], SR_LV: readonly string[] = ['scheduled', 'active', 'paused', 'archived'];
export const SR_OPSYM: Readonly<Record<string, string>> = { gt: '>', gte: '≥', lt: '<', lte: '≤', eq: '=', is: '=', isnot: '≠', btw: '↔', in: '∈' };
export const SR_SRC: Readonly<Record<string, { kind: string; age: number }>> = { 'Core Banking': { kind: 'core', age: 1 }, 'Transaction System': { kind: 'txn', age: 1 }, CRM: { kind: 'crm', age: 1 }, WMS: { kind: 'wms', age: 2 }, 'Customer Master': { kind: 'cm', age: 1 } };
export const SR_MAPF: Readonly<Record<string, string>> = { cash_balance: 'CBS.CASH_BAL', idle_days: 'CBS.IDLE_DAYS', last_cashin: 'CBS.LAST_CASHIN', days_since_txn: 'TXN.LAST_TXN_DT', days_since_contact: 'CRM.LAST_CONTACT', aum: 'WMS.AUM_TOTAL', maturity_days: 'WMS.MATURITY_IN', aum_drop_pct: 'WMS.AUM_DROP_PCT', tenure_years: 'CM.TENURE_Y', risk: 'CM.RISK_PROFILE', segment: 'CM.SEGMENT', kyc_expired: 'CM.KYC_EXPIRED', kyc_valid_until: 'CM.KYC_VALID_TO' };
export const SR_PRESETS = ['live', 'stale', 'missing'] as const;
export type SrPreset = (typeof SR_PRESETS)[number];

/** `ref` (rule FT-05): the value of the condition is another numeric field or feature times `k` (a number above 0; empty = 1). `v` and `v2` are then empty. */
export interface SrRef { f: string; k: string }
export interface SrLeaf { t: 'c'; id: string; f: string; op: string; v: string; v2: string; ref?: SrRef }
/** `not` (rule FT-04): the group is negated; present only when true. */
export interface SrGroup { t: 'g'; id: string; op: 'and' | 'or'; kids: SrNode[]; not?: true }
export type SrNode = SrLeaf | SrGroup;
/** The scope of a rule (rule PE-01): the kind of entity that makes the signals (one per matching instance) and the conditions on one instance of it. `kind` is a string so that a stored rule with a kind that does not exist can be read and refused by the validation. */
export interface SrScope { kind: string; tree: SrGroup }
/** A relation block (rules PE-03, PE-05): follows one relation of the instance and matches when ANY related record satisfies ALL the conditions of `tree`. */
export interface SrRelBlock { id: string; rel: string; tree: SrGroup; /** a block inside a block is refused (one hop only, rule PE-05); the field exists so that a stored rule that has one is read and refused */ blocks?: SrRelBlock[] }
export const SR_MAXB = 4, SR_MAXA = 4;
/** A branch of the OR across the levels (rule PE-14): the customer conditions (`customer`), the conditions on the instance of the scope (`scope`) or one relation block (`block`, with `rel`). `lv` is a string so that a stored rule with a level that does not exist can be read and refused. */
export interface SrBranch { id: string; lv: string; rel?: string; tree: SrGroup }
/** `qp` (rule FZ-03): the quiet period of this rule after an outcome, days per outcome; absent = the master default */
export interface SrGuard { cool: number; stale: number; cap: number; qp?: Partial<Record<'interested' | 'need_info' | 'follow_up' | 'no_response' | 'not_interested' | 'agreed', number>> }
export interface SrContent {
  name: string; type: string; tree: SrGroup; sev: string; why: string; from: string; to: string; g: SrGuard; w: RxWeights | null; recs: string[] | null; miss: string; obj: string; tags: string[]; review: string; /** Recommendation candidates (rules RC-01, RC-07); absent for a rule without the block */ rc?: RcBlock; /** the scope to an entity and the relation blocks (rules PE-01 to PE-03); absent for a customer rule */ scope?: SrScope; relationBlocks?: SrRelBlock[]; /** rule PE-14: the OR across the levels; absent for a rule without it */ anyOf?: SrBranch[]; /** rules AR-01 to AR-06: the areas the rule applies in (ids of the master data of Core Banking, or `all`); absent means every area */ areas?: string[];
}
/** `tm` (HH:MM, device clock) is written by the workflow for new events and is absent from the seed events: a time is never invented (rule AL-04). */
export interface SrEvent { at: string; by: string; role: string; act: string; v: number; note: string; k: string; tm?: string }
export interface SrHist { v: number; date: string; by: string; au: string; act: string; snap: SrContent & Record<string, unknown>; ap: unknown }
/** A rule (or the open revision of a published rule, which carries `n`). Fields beyond SrContent are workflow bookkeeping. */
export interface SrRule extends SrContent {
  id: string; kind: string; status: string; ver: number; owner: string; ownerRole: string; created: string; updated: string; note: string; rej: string;
  hist: SrHist[]; ev: SrEvent[]; rev: (SrContent & Record<string, any>) | null; conds: { f: string; op: string; v: string }[]; mode: 'all' | 'any';
  /** rule SB-01: the id of the rule of the Administrator this rule is a sub rule of (one Branch Manager, one area); the sub rule replaces its parent in that area once published */ parent?: string; submitted?: { by: string; at: string } | null; /** the rejection of a proposal by an Administrator (rule RL-03): the reason is required; `csig` is the content at that moment (resubmitting it unchanged is refused) */ dec?: { kind: string; by: string; at: string; reason: string; sig?: string; csig?: string } | null;
  [k: string]: any;
}

let UID = 0;
export const srUid = (p: string): string => p + (++UID);
export const srUidGet = (): number => UID;
export const srUidSet = (n: number): void => { UID = n; };
export const srClone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

/** A field of the editor: one of the 13 canonical fields, or a derived feature of the customer level (rule FT-09: never a feature of an entity). */
export const srFld = (k: string): SrField | undefined => SR_FIELDS.find((x) => x[0] === k) ?? ((): SrField | undefined => { const d = featureById(k); return d && d.level === 'customer' ? ftField(d) : undefined; })();
/** True for a derived feature (rule FT-03). */
export const srIsDerived = (k: string): boolean => !SR_FIELDS.some((x) => x[0] === k) && !!srFld(k);
const ftUnit = (k: string): string | undefined => { const d = featureById(k); return !d ? undefined : d.type === 'amount' ? 'b' : d.type === 'days' ? 'd' : d.type === 'pct' || d.type === 'pts' ? 'p' : undefined; };
/** Rule FT-03: a derived feature that measures a change (percent or points) may be compared with a negative number; the 13 fields may not. */
export const srAllowsNeg = (k: string): boolean => { const d = featureById(k); return !!d && d.level === 'customer' && (d.type === 'pct' || d.type === 'pts'); };
/** The unit code of a field: `b` amount, `d` days, `p` percent, `y` years, `dt` date, or none. */
export const srUnitCode = (k: string): string | undefined => SR_UNIT[k] ?? ftUnit(k);
export const srTy = (k: string): SrTy => srFld(k)?.[1] ?? 'num';
export const srKind = (k: string): string => { const u = srUnitCode(k), ty = srTy(k); return u === 'b' ? 'cur' : u === 'd' ? 'days' : u === 'p' ? 'pct' : u === 'y' ? 'yrs' : ty === 'num' ? 'num' : ty; };
export const srGrp = (d: string | number): string => String(d).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const srFmtCur = (v: string | number | null | undefined): string => { if (v === '' || v == null) return ''; const n = Math.round(Number(v) * 1e9); return Number.isFinite(n) ? srGrp(n) : ''; };
export const srBillion = (dg: string): string => (dg ? (Number(dg) / 1e9).toFixed(9).replace(/\.?0+$/, '') : '');

const T = (lang: Lang, k: string): string => translate(lang, k);
export const srUnit = (k: string, v: string | number, lang: Lang): string => {
  const u = srUnitCode(k);
  return u === 'b' ? 'Rp ' + srGrp(Math.round(Number(v) * 1e9)) : u === 'd' ? v + ' ' + T(lang, 'sr.u.d') : u === 'p' ? v + '%' : u === 'y' ? v + ' ' + T(lang, 'sr.u.y') : u === 'dt' ? (v ? dfmt(String(v), lang) : '…') : String(v);
};
export const srDV = (f: string, v: unknown, lang: Lang): string => {
  const ty = srTy(f); if (v === '' || v == null) return '…';
  return ty === 'bool' ? T(lang, 'sr.b.' + v) : ty === 'date' ? dfmt(String(v), lang) : String(v);
};
export const srOpL = (f: string, op: string, lang: Lang): string => (srTy(f) === 'date' ? T(lang, 'sr.opd.' + op) : T(lang, 'sr.op.' + op));
export function srVal(c: { f: string }, x: unknown, lang: Lang): string {
  const k = srFld(c.f);
  return k && k[1] === 'num' && x !== '' && Number.isFinite(Number(x)) ? srUnit(c.f, Number(x), lang) : srDV(c.f, x, lang);
}
/** The right side of a condition that refers to another field (rule FT-05): `2 × Cash balance`, or just the field when the multiplier is 1. */
export const srRefText = (r: SrRef, lang: Lang): string => (r.k !== '' && Number(r.k) !== 1 ? r.k + ' × ' : '') + T(lang, 'sr.fld.' + r.f);
export function srCondText(c: SrLeaf, lang: Lang): string {
  const lab = T(lang, 'sr.fld.' + c.f);
  if (c.ref) return lab + ' ' + SR_OPSYM[c.op] + ' ' + srRefText(c.ref, lang);
  if (c.op === 'btw') return lab + ' ' + SR_OPSYM.btw + ' ' + srVal(c, c.v, lang) + ' – ' + srVal(c, c.v2, lang);
  if (c.op === 'in') return lab + ' ' + SR_OPSYM.in + ' ' + String(c.v).split('|').filter(Boolean).map((x) => srDV(c.f, x, lang)).join(' / ');
  return lab + ' ' + SR_OPSYM[c.op] + ' ' + srVal(c, c.v, lang);
}
/** Natural-language sentence for one condition. */
export function srSumText(c: SrLeaf, lang: Lang): string {
  const lab = T(lang, 'sr.fld.' + c.f), w = T(lang, 'sr.opw.' + (srTy(c.f) === 'date' ? 'd.' : '') + c.op);
  if (c.ref) return lab + ' ' + w + ' ' + srRefText(c.ref, lang);
  if (c.op === 'btw') return lab + ' ' + w + ' ' + srVal(c, c.v, lang) + ' ' + T(lang, 'sr.and') + ' ' + srVal(c, c.v2, lang);
  if (c.op === 'in') return lab + ' ' + w + ' ' + String(c.v).split('|').filter(Boolean).map((x) => srDV(c.f, x, lang)).join(', ');
  return lab + ' ' + w + ' ' + srVal(c, c.v, lang);
}

/* ---------------- condition tree ---------------- */
export const srLeafNew = (f = 'idle_days'): SrLeaf => { const k = srFld(f) as SrField; return { t: 'c', id: srUid('c'), f, op: SR_OPS[k[1]][0] as string, v: k[1] === 'bool' ? 'true' : '', v2: '' }; };
export const srGroupNew = (op: 'and' | 'or' = 'and'): SrGroup => ({ t: 'g', id: srUid('g'), op, kids: [] });
export function srLeaves(n: SrNode, o: SrLeaf[] = []): SrLeaf[] { if (n.t === 'c') o.push(n); else n.kids.forEach((k) => srLeaves(k, o)); return o; }
export function srGroups(n: SrNode, o: { n: SrGroup; depth: number; par: SrGroup | null }[] = [], depth = 0, par: SrGroup | null = null) {
  if (n.t === 'g') { o.push({ n, depth, par }); n.kids.forEach((k) => srGroups(k, o, depth + 1, n)); }
  return o;
}
export function srLoc(n: SrNode, id: string, par: SrGroup | null = null): { n: SrNode; par: SrGroup | null; i: number } | null {
  if (n.id === id) return { n, par, i: par ? par.kids.indexOf(n) : -1 };
  if (n.t === 'g') for (const k of n.kids) { const r = srLoc(k, id, n); if (r) return r; }
  return null;
}
export const srDepth = (n: SrNode): number => (n.t === 'c' ? 0 : 1 + Math.max(0, ...n.kids.map(srDepth)));
export function srRekey<T extends SrNode>(n: T): T { n.id = srUid(n.t === 'c' ? 'c' : 'g'); if (n.t === 'g') n.kids.forEach(srRekey); return n; }
export const srTreeFrom = (conds: { f: string; op: string; v: unknown; v2?: unknown }[] | undefined, mode: string): SrGroup => ({
  t: 'g', id: srUid('g'), op: mode === 'any' ? 'or' : 'and', kids: (conds || []).map((c) => ({ t: 'c', id: srUid('c'), f: c.f, op: c.op, v: String(c.v), v2: c.v2 == null ? '' : String(c.v2) } as SrLeaf)),
});
export const srTreeOf = (R: { tree?: SrGroup; conds?: any[]; mode?: string }): SrGroup => R.tree || srTreeFrom(R.conds, R.mode ?? 'all');
export const srNums = (tree: SrNode): Record<string, number> => { const m: Record<string, number> = {}; srLeaves(tree).forEach((c, i) => { m[c.id] = i + 1; }); return m; };
/** Normal form of the logic: same-operator nesting and single-child wrappers do not change meaning, order never does. */
export function srNorm(n: SrNode): string {
  if (n.t === 'c') return 'c:' + [n.f, n.op, n.v, n.v2].join('|') + (n.ref ? '|@' + n.ref.f + '*' + (n.ref.k || '1') : '');
  const parts: string[] = [];
  const add = (g: SrGroup): void => g.kids.forEach((k) => {
    if (k.t === 'c') parts.push(srNorm(k));
    else if (!k.kids.length) return;
    else if (k.not) parts.push(srNorm(k));   // rule FT-04: a negated group is not merged and not unwrapped
    else if (k.op === g.op || k.kids.length === 1) { if (k.op === g.op) add(k); else parts.push(srNorm(k.kids[0] as SrNode)); }
    else parts.push(srNorm(k));
  });
  add(n); parts.sort();
  const body = parts.length === 1 ? (parts[0] as string) : n.op + '(' + parts.join(',') + ')';
  return n.not ? 'not(' + body + ')' : body;
}
export const srSig = (tree: SrNode): string => srNorm(tree);
export function srExpr(n: SrNode, nums: Record<string, number>, top: boolean, lang: Lang): string {
  if (n.t === 'c') return String(nums[n.id] || '?');
  const k = n.kids.filter((x) => x.t === 'c' || x.kids.length); if (!k.length) return '∅';
  const s = k.map((x) => srExpr(x, nums, false, lang)).join(' ' + T(lang, n.op === 'or' ? 'sr.OR' : 'sr.AND') + ' ');
  if (n.not) return T(lang, 'sr.NOT') + ' (' + s + ')';   // rule FT-04
  return top || k.length === 1 ? s : '(' + s + ')';
}
/** The whole condition tree as one line, using the readable condition text. */
export function srExprText(n: SrNode, lang: Lang, top = true): string {
  if (n.t === 'c') return srCondText(n, lang);
  const k = n.kids.filter((x) => x.t === 'c' || x.kids.length); if (!k.length) return '∅';
  const s = k.map((x) => srExprText(x, lang, false)).join(' ' + T(lang, n.op === 'or' ? 'sr.OR' : 'sr.AND') + ' ');
  if (n.not) return T(lang, 'sr.NOT') + ' (' + s + ')';   // rule FT-04
  return top || k.length === 1 ? s : '(' + s + ')';
}

/** Rule PE-05: the error of one condition on an entity (an attribute or a feature of that kind of entity, a value of its type). */
export function srEntLeafErr(kind: string, c: SrLeaf): string {
  if (c.ref) return 'sr.v.sc.ref';
  if (srFld(c.f)) return 'sr.v.sc.cust';
  const k = entFld(kind, c.f); if (!k) return 'sr.v.sc.fld';
  if (!SR_OPS[k.ty].includes(c.op)) return 'sr.v.cv';
  if (k.ty === 'enum') { const vs = c.op === 'in' ? String(c.v).split('|').filter(Boolean) : [c.v]; return !vs.length || !vs.every((v) => (k.values ?? []).includes(v)) ? 'sr.v.cv' : ''; }
  if (k.ty === 'bool') return ['true', 'false'].includes(c.v) ? '' : 'sr.v.cv';
  if (k.ty === 'date') { const ok = (v: unknown): boolean => /^\d{4}-\d{2}-\d{2}$/.test(String(v)); return !ok(c.v) || (c.op === 'btw' && (!ok(c.v2) || c.v2 < c.v)) ? 'sr.v.dt' : ''; }
  const bad = (v: string): boolean => v === '' || !Number.isFinite(Number(v));   // a gap or a change may be negative (rule PE-04)
  if (bad(c.v) || (c.op === 'btw' && bad(c.v2))) return 'sr.v.num';
  return c.op === 'btw' && Number(c.v2) < Number(c.v) ? 'sr.v.rng' : '';
}
/** Rule PE-05: the errors of the scope and of the relation blocks of a rule; `null` while there is none (and always for a customer rule). */
export function srScopeErr(S: { scope?: SrScope; relationBlocks?: SrRelBlock[]; anyOf?: SrBranch[] }): { scope?: string; ent?: Record<string, string>; rb?: Record<string, string>; grp?: Record<string, 1>; any?: Record<string, string> } | null {
  const sc = S.scope, bl = S.relationBlocks ?? [], an = S.anyOf ?? []; if (!sc && !bl.length && !an.length) return null;
  const E: { scope?: string; ent?: Record<string, string>; rb?: Record<string, string>; grp?: Record<string, 1>; any?: Record<string, string> } = {}, ent: Record<string, string> = {}, rb: Record<string, string> = {}, grp: Record<string, 1> = {}, any: Record<string, string> = {};
  if (!sc || !isScopeKind(sc.kind)) E.scope = 'sr.v.sc.kind';
  const tree = (kind: string, t: SrGroup, ownerKey: 'scope' | string): void => {
    const lf = srLeaves(t); let m = '';
    if (srDepth(t) > SR_DEPTH) m = 'sr.v.sc.depth'; else if (lf.length > SR_MAXC) m = 'sr.v.maxc';
    if (m) { if (ownerKey === 'scope') E.scope ??= m; else rb[ownerKey] ??= m; }
    lf.forEach((c) => { const x = srEntLeafErr(kind, c); if (x) ent[c.id] = x; });
    srGroups(t).forEach((g) => { if (g.n.not) { const l = srLeaves(g.n)[0]; if (l) ent[l.id] ??= 'sr.v.sc.ref'; } if (g.par && !g.n.kids.length) grp[g.n.id] = 1; });   // an empty group inside the tree; the root of the scope may be empty
  };
  if (sc) tree(sc.kind, sc.tree, 'scope');
  if (bl.length > SR_MAXB) rb['*'] = 'sr.v.sc.maxb';
  bl.forEach((b) => {
    const d = sc ? relDef(sc.kind, b.rel) : undefined;
    if (sc && isScopeKind(sc.kind) && !d) rb[b.id] = 'sr.v.sc.rel';
    else if (d && d.to === sc?.kind) rb[b.id] = 'sr.v.sc.cycle';
    if (b.blocks && b.blocks.length) { const back = d && b.blocks.some((n) => relDef(d.to, n.rel)?.to === sc?.kind); rb[b.id] = back ? 'sr.v.sc.cycle' : 'sr.v.sc.depth'; }
    if (!srLeaves(b.tree).length) rb[b.id] ??= 'sr.v.sc.empty';
    else if (d) tree(d.to, b.tree, b.id);
  });
  if (an.length) {   // rules PE-14, PE-15
    if (!sc) any['*'] = 'sr.v.any.noscope'; else if (an.length < 2 || an.length > SR_MAXA) any['*'] = 'sr.v.any.count';
    an.forEach((b) => {
      if (!['customer', 'scope', 'block'].includes(b.lv)) { any[b.id] = 'sr.v.any.lv'; return; }
      if (!srLeaves(b.tree).length) { any[b.id] = 'sr.v.any.empty'; return; }
      if (!sc || !isScopeKind(sc.kind)) return;
      if (b.lv === 'scope') tree(sc.kind, b.tree, b.id);
      else if (b.lv === 'block') { const d = relDef(sc.kind, b.rel ?? ''); if (!d) rb[b.id] = 'sr.v.sc.rel'; else if (d.to === sc.kind) rb[b.id] = 'sr.v.sc.cycle'; else tree(d.to, b.tree, b.id); }
      else if (srDepth(b.tree) > SR_DEPTH) any[b.id] = 'sr.v.sc.depth'; else if (srLeaves(b.tree).length > SR_MAXC) any[b.id] = 'sr.v.maxc';
      srGroups(b.tree).forEach((g) => { if (g.par && !g.n.kids.length) grp[g.n.id] = 1; });
    });
  }
  if (Object.keys(any).length) E.any = any;
  if (Object.keys(ent).length) E.ent = ent; if (Object.keys(rb).length) E.rb = rb; if (Object.keys(grp).length) E.grp = grp;
  return Object.keys(E).length ? E : null;
}

/* ---------------- scope to an entity and relation blocks (rules PE-01, PE-11): readable text ---------------- */
/** The label of a field of an entity (the catalogue of the entity fields has its own English and Indonesian labels). */
export const srEntLabel = (kind: string, f: string, lang: Lang): string => (entFld(kind, f) ? T(lang, 'sr.efld.' + f) : f);   // rule UI-06: the labels are in the i18n files
export function srEntVal(kind: string, f: string, x: unknown, lang: Lang): string {
  const k = entFld(kind, f); if (x === '' || x == null) return '…';
  if (!k) return String(x);
  if (k.ty === 'bool') return T(lang, 'sr.b.' + x);
  if (k.ty === 'enum') return T(lang, 'sr.eval.' + x);   // rule UI-06
  if (k.ty === 'date') return dfmt(String(x), lang);
  if (k.ty === 'num' && Number.isFinite(Number(x))) { const n = Number(x); return k.u === 'b' ? 'Rp ' + srGrp(Math.round(n * 1e9)) : k.u === 'd' ? n + ' ' + T(lang, 'sr.u.d') : k.u === 'p' ? n + '%' : String(n); }
  return String(x);
}
export function srEntCondText(kind: string, c: SrLeaf, lang: Lang): string {
  const lab = srEntLabel(kind, c.f, lang), date = entFld(kind, c.f)?.ty === 'date', sym = SR_OPSYM[c.op] ?? c.op;
  if (c.op === 'btw') return lab + ' ' + sym + ' ' + srEntVal(kind, c.f, c.v, lang) + ' – ' + srEntVal(kind, c.f, c.v2, lang);
  if (c.op === 'in') return lab + ' ' + sym + ' ' + String(c.v).split('|').filter(Boolean).map((x) => srEntVal(kind, c.f, x, lang)).join(' / ');
  return lab + ' ' + (date && c.op !== 'btw' ? T(lang, 'sr.opd.' + c.op) : sym) + ' ' + srEntVal(kind, c.f, c.v, lang);
}
export function srEntExprText(kind: string, n: SrNode, lang: Lang, top = true): string {
  if (n.t === 'c') return srEntCondText(kind, n, lang);
  const k = n.kids.filter((x) => x.t === 'c' || x.kids.length); if (!k.length) return '∅';
  const s = k.map((x) => srEntExprText(kind, x, lang, false)).join(' ' + T(lang, n.op === 'or' ? 'sr.OR' : 'sr.AND') + ' ');
  if (n.not) return T(lang, 'sr.NOT') + ' (' + s + ')';
  return top || k.length === 1 ? s : '(' + s + ')';
}
/** The scope as one line: `Goal: Status = active AND ...` (empty when there is none). */
export const srScopeText = (sc: SrScope | undefined, lang: Lang): string => (sc ? T(lang, 'sr.sc.k.' + sc.kind) + (srLeaves(sc.tree).length ? ': ' + srEntExprText(sc.kind, sc.tree, lang) : '') : '');
/** The relation blocks as one line each: `Goal: Days behind schedule ≥ 30`. */
export function srBlocksText(sc: SrScope | undefined, blocks: readonly SrRelBlock[] | undefined, lang: Lang): string[] {
  return (blocks ?? []).map((b) => { const d = sc ? relDef(sc.kind, b.rel) : undefined; return T(lang, 'sr.sc.r.' + b.rel) + ': ' + (d ? srEntExprText(d.to, b.tree, lang) : srLeaves(b.tree).length + ' ?'); });
}
/** The OR across the levels as one line: the branches joined by OR, each with its level (rule PE-17). */
export function srAnyText(sc: SrScope | undefined, br: readonly SrBranch[] | undefined, lang: Lang): string {
  return (br ?? []).map((b) => { const d = sc && b.lv === 'block' ? relDef(sc.kind, b.rel ?? '') : undefined;
    return b.lv === 'customer' ? T(lang, 'sr.sc.l.customer') + ': ' + srExprText(b.tree, lang) : b.lv === 'scope' && sc ? T(lang, 'sr.sc.l.scope') + ': ' + srEntExprText(sc.kind, b.tree, lang) : d ? T(lang, 'sr.sc.r.' + b.rel) + ': ' + srEntExprText(d.to, b.tree, lang) : srLeaves(b.tree).length + ' ?'; }).join(' ' + T(lang, 'sr.OR') + ' ');
}
const anySig = (o: { anyOf?: SrBranch[] }): string => (o.anyOf ?? []).map((b) => b.lv + '|' + (b.rel ?? '') + '|' + srNorm(b.tree)).sort().join(';');
const scopeSig = (o: { scope?: SrScope }): string => (o.scope ? o.scope.kind + '|' + srNorm(o.scope.tree) : '');
const blocksSig = (o: { relationBlocks?: SrRelBlock[] }): string => (o.relationBlocks ?? []).map((b) => b.rel + '|' + srNorm(b.tree) + (b.blocks && b.blocks.length ? '|+' + b.blocks.length : '')).sort().join(';');

/* ---------------- stored rules: migration of older shapes ---------------- */
function srMigTree(n: any): void {
  if (!n.id) n.id = srUid(n.t === 'c' ? 'c' : 'g');
  if (n.t === 'g') { if (!Array.isArray(n.kids)) n.kids = []; n.kids.forEach(srMigTree); if (n.not !== true) delete n.not; }
  else {
    n.v = String(n.v == null ? '' : n.v); if (n.v2 == null) n.v2 = '';
    // rule FT-05: a reference is kept as {f, k} with strings; a malformed one is dropped (the condition is then an ordinary one)
    if (n.ref !== undefined) { if (n.ref && typeof n.ref === 'object' && typeof n.ref.f === 'string' && n.ref.f) n.ref = { f: n.ref.f, k: n.ref.k == null ? '' : String(n.ref.k) }; else delete n.ref; }
  }
}
export function srDerive(r: { tree: SrGroup; conds?: any; mode?: any }): void { const lf = srLeaves(r.tree); r.conds = lf.map((c) => ({ f: c.f, op: c.op, v: c.v })); r.mode = r.tree.op === 'or' ? 'any' : 'all'; }
function srMigC(x: any): void {
  if (!x.tree) x.tree = srTreeFrom(x.conds, x.mode); else srMigTree(x.tree);
  if (x.miss == null) x.miss = 'ne'; if (x.obj == null) x.obj = ''; if (!Array.isArray(x.tags)) x.tags = []; if (x.review == null) x.review = ''; if (x.rc !== undefined) { const c = rcClean(x.rc); if (c) x.rc = c; else delete x.rc; } if (x.areas !== undefined) { const a = cleanAreas(x.areas); if (a.length && !a.includes('all')) x.areas = a; else delete x.areas; }
  srMigScope(x);
}
/** Rule PE-01: the scope and the blocks are kept when they are well formed (a tree, strings); a malformed value is dropped. A well formed one that is wrong in meaning is kept, so the validation can refuse it. */
function srMigScope(x: any): void {
  const tr = (t: any): boolean => !!t && typeof t === 'object' && t.t === 'g' && (t.kids === undefined || Array.isArray(t.kids));
  const blk = (b: any): boolean => !!b && typeof b === 'object' && typeof b.rel === 'string' && tr(b.tree) && (b.blocks === undefined || (Array.isArray(b.blocks) && b.blocks.every(blk)));
  const fix = (b: any): void => { if (!b.id) b.id = srUid('b'); srMigTree(b.tree); if (b.blocks) b.blocks.forEach(fix); };
  if (x.scope !== undefined) { if (x.scope && typeof x.scope === 'object' && typeof x.scope.kind === 'string' && tr(x.scope.tree)) srMigTree(x.scope.tree); else delete x.scope; }
  if (x.anyOf !== undefined) { const br = (b: any): boolean => !!b && typeof b === 'object' && typeof b.lv === 'string' && tr(b.tree) && (b.rel === undefined || typeof b.rel === 'string'); if (Array.isArray(x.anyOf) && x.anyOf.length && x.anyOf.every(br)) x.anyOf.forEach((b: any) => { if (!b.id) b.id = srUid('a'); srMigTree(b.tree); }); else delete x.anyOf; }
  if (x.relationBlocks !== undefined) { if (Array.isArray(x.relationBlocks) && x.relationBlocks.every(blk) && x.relationBlocks.length) x.relationBlocks.forEach(fix); else delete x.relationBlocks; }
}
/** Rule RL-04: the maker-checker is gone. A stored `changes` (changes requested) is a rejection with a reason (the reason is the decision, or the last event of that kind); a stored `approved` stays approved (RL-02: since 2026-11-19 the Branch Manager approves and the Administrator publishes); the fields of the review are dropped. */
function srMigWork(x: any, events: any[]): void {
  if (x.status === 'changes') {
    x.status = 'rejected';
    const e = [...(events || [])].reverse().find((z: any) => z && z.act === 'changes');
    if (!x.dec || typeof x.dec !== 'object') x.dec = { kind: 'rejected', by: e ? e.by : '', at: e ? e.at : x.updated || '', reason: (e && e.note) || x.rej || '' };
    if (!x.rej) x.rej = x.dec.reason || '';
  }
  if (x.dec && typeof x.dec === 'object' && x.dec.kind === 'changes') x.dec.kind = 'rejected';
  delete x.appr; delete x.reviewer;
}
/** Brings a stored rule to the current shape; throws on something that is not a rule. */
export function srMig(r: any): SrRule {
  if (!r || typeof r !== 'object' || !r.id || !r.name) throw new Error('bad rule');
  srMigC(r); srDerive(r);
  if (!r.g) r.g = { cool: 30, stale: 2, cap: 10 }; if (!Array.isArray(r.ev)) r.ev = []; if (r.rev === undefined) r.rev = null; if (!Array.isArray(r.hist)) r.hist = [];
  srMigWork(r, r.ev);
  if (!(r.status === 'proposed' || (SR_STS as readonly string[]).includes(r.status))) r.status = 'draft';
  r.hist.forEach((h: any) => { if (h.snap) srMigC(h.snap); });
  if (r.rev) { srMigC(r.rev); if (!Array.isArray(r.rev.ev)) r.rev.ev = []; srMigWork(r.rev, r.ev); }
  return r as SrRule;
}
export const srContent = (r: Partial<SrContent> & { tree?: SrGroup; conds?: any[]; mode?: string }): SrContent => srClone({
  name: r.name, type: r.type, tree: srTreeOf(r), sev: r.sev, why: r.why, from: r.from, to: r.to, g: r.g, w: r.w, recs: r.recs, miss: r.miss || 'ne', obj: r.obj || '', tags: r.tags || [], review: r.review || '', ...(r.rc ? { rc: rcClone(r.rc) } : {}), ...(r.scope ? { scope: r.scope } : {}), ...(r.relationBlocks && r.relationBlocks.length ? { relationBlocks: r.relationBlocks } : {}), ...(r.anyOf && r.anyOf.length ? { anyOf: r.anyOf } : {}), ...(r.areas && r.areas.length && !r.areas.includes('all') ? { areas: [...r.areas] } : {}),
}) as SrContent;
/** Copy a content onto a rule or its working copy; a block the content does not have is removed from the target (rule RC-07). */
export function srApply(target: Record<string, any>, c: SrContent): void { Object.assign(target, c); if (!c.rc) delete target.rc; if (!c.scope) delete target.scope; if (!c.relationBlocks) delete target.relationBlocks; if (!c.anyOf) delete target.anyOf; if (!c.areas) delete target.areas; }   // rule PE-11: a part the content does not have is removed from the target
type Differ = SrContent & { tree?: SrGroup };
/** Field-by-field difference of two rule contents. NOTE: the prototype declares a second `srDiff` (word diff) that shadows this one, so its content comparisons show "[object Object]"; see docs/open-questions.md (OQ-M12-1). */
export function srContentDiff(a: Differ, b: Differ, lang: Lang): [string, string, string][] {
  const D: [string, string, string][] = [], add = (k: string, x: unknown, y: unknown): void => { if (String(x) !== String(y)) D.push([k, String(x), String(y)]); };
  const cj = (o: Differ): string => { const tr = srTreeOf(o); return srLeaves(tr).length ? srExprText(tr, lang) : '—'; };
  add('sr.f.name', a.name, b.name); add('sr.f.type', T(lang, 'type.' + a.type), T(lang, 'type.' + b.type));
  if (srSig(srTreeOf(a)) !== srSig(srTreeOf(b))) add('sr.f.conds', cj(a), cj(b));
  if (scopeSig(a) !== scopeSig(b)) add('sr.f.scope', srScopeText(a.scope, lang) || '—', srScopeText(b.scope, lang) || '—');   // rule PE-11
  if (anySig(a) !== anySig(b)) add('sr.f.any', srAnyText(a.scope, a.anyOf, lang) || '—', srAnyText(b.scope, b.anyOf, lang) || '—');   // rule PE-17
  if (blocksSig(a) !== blocksSig(b)) add('sr.f.relations', srBlocksText(a.scope, a.relationBlocks, lang).join(' · ') || '—', srBlocksText(b.scope, b.relationBlocks, lang).join(' · ') || '—');
  add('sr.f.miss', T(lang, 'sr.miss.' + (a.miss || 'ne')), T(lang, 'sr.miss.' + (b.miss || 'ne')));
  add('sr.f.obj', a.obj || '—', b.obj || '—'); add('sr.f.sev', T(lang, 'pri.' + a.sev), T(lang, 'pri.' + b.sev)); add('sr.f.why', a.why || '—', b.why || '—'); add('sr.f.valid', (a.from || '…') + ' – ' + (a.to || '…'), (b.from || '…') + ' – ' + (b.to || '…'));
  if (JSON.stringify(a.areas ?? ['all']) !== JSON.stringify(b.areas ?? ['all'])) { const nm = (l: readonly string[]): string => (l.includes('all') ? T(lang, 'sr.area.all') : l.map(areaName).join(', ')); add('sr.f.area', nm(a.areas ?? ['all']), nm(b.areas ?? ['all'])); }
  if (!rcEqual(a.rc, b.rc)) { const nm = (x: RcRef): string => (x.kind === 'product' ? x.code : x.kind === 'class' ? T(lang, 'pd.cat.' + x.cls) : T(lang, 'rc.cat.' + x.cat)); add('sr.f.rc', rcSummary(a.rc, nm) || '—', rcSummary(b.rc, nm) || '—'); }
  add('sr.f.cool', a.g.cool, b.g.cool); add('sr.f.stale', a.g.stale, b.g.stale); add('sr.f.cap', a.g.cap, b.g.cap);
  { const q = (g: SrGuard): string => (g.qp && Object.keys(g.qp).length ? FREEZE_KEYS.map((k) => g.qp![k] ?? '·').join('/') : T(lang, 'sr.qp.master')); add('sr.f.qp', q(a.g), q(b.g)); }   // rule FZ-03
  const wt = (w: RxWeights | null): string => (w ? RX_F.map((k) => w[k]).join('/') : T(lang, 'sr.w.master')); add('sr.f.w', wt(a.w), wt(b.w));
  const rt = (r: string[] | null): string => (r ? r.map((k) => T(lang, 'sr.cand.' + k)).join(', ') : T(lang, 'sr.rec.all')); add('sr.f.recs', rt(a.recs), rt(b.recs));
  return D;
}

/** Word-level diff of two expressions: the changed middle part of each is returned as `mid` (null when nothing changed there) (prototype srDiff, the one that is in effect). */
export function srWordDiff(a: string, b: string): [{ head: string; mid: string | null; tail: string }, { head: string; mid: string | null; tail: string }] {
  const A = String(a).split(' '), B = String(b).split(' ');
  let i = 0; while (i < A.length && i < B.length && A[i] === B[i]) i++;
  let j = 0; while (j < A.length - i && j < B.length - i && A[A.length - 1 - j] === B[B.length - 1 - j]) j++;
  const f = (X: string[]) => ({ head: X.slice(0, i).join(' '), mid: X.slice(i, X.length - j).length ? X.slice(i, X.length - j).join(' ') : null, tail: X.slice(X.length - j).join(' ') });
  return [f(A), f(B)];
}
