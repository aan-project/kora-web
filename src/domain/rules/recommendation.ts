// Recommendation candidates of a Signal rule (rules RC-01..RC-11). Pure: no React, no storage. The block says WHAT is offered; eligibility (rxEval) and score (rxScore) stay separate layers.
import { RANK } from '../data/derive.ts';
import type { Opportunity, Priority } from '../data/types.ts';
import { infoOf } from '../products/directory.ts';
import type { Product } from '../rx/catalog.ts';
import { fl10, rxCtx, rxRun, type Cand, type Rec, type RxCtx, type RxEnv } from '../rx/engine.ts';

export type RcBasis = 'idle' | 'inflow' | 'maturity' | 'fixed';
export const RC_BASES: readonly RcBasis[] = ['idle', 'inflow', 'maturity', 'fixed'];
export const RC_CHANNELS: readonly string[] = ['phone', 'whatsapp', 'email', 'meeting'];
export const RC_MAX = 5;
export const RC_TP_MAX = 200;

export interface RcAmount { basis: RcBasis; pct?: number; fixed?: number; min?: number; max?: number }
/** What a candidate offers: one product, every product of an asset class of the catalogue (`class`, DK-31) or, in rules stored before, every product of an engine category (`cat`). */
export type RcRef = { kind: 'product'; code: string } | { kind: 'class'; cls: string } | { kind: 'cat'; cat: string };
export const rcRefCode = (r: RcRef): string => (r.kind === 'product' ? r.code : r.kind === 'class' ? r.cls : r.cat);
/** One candidate: what (product or category), how to reach (ordered channels), how much (preset, never a free formula) and what to say. */
export interface RcItem { id: string; ref: RcRef; ch: string[]; amt: RcAmount | null; tp: string }
export interface RcBlock { items: RcItem[] }
/** Where a candidate came from; carried on the Cand so the score reason and the detail can name the rule (rule RC-04, RC-09). */
export interface RcOrigin { rule: string; ver: number; name: string; sev: Priority }

export type RcErrCode = 'empty' | 'max' | 'dup' | 'prodmissing' | 'produnavail' | 'catmissing' | 'chnone' | 'chbad' | 'chdup' | 'amtbasis' | 'amtpct' | 'amtfixed' | 'amtrange' | 'tplong' | 'nocat';
export interface RcError { item: number; code: RcErrCode; v?: string }

const ACT: Record<string, string> = { dep: 'offer', bond: 'buy', mm: 'subscribe', fif: 'subscribe', bal: 'subscribe', eq: 'subscribe', ins: 'offer0', cc: 'offer0', loan: 'offer0' };
const num = (v: unknown): v is number => typeof v === 'number' && isFinite(v);

/** Products an item refers to that exist in the catalogue (a category expands to every product of it). */
export const rcProducts = (it: RcItem, cat: readonly Product[]): Product[] => {
  const r = it.ref;
  return r.kind === 'product' ? cat.filter((p) => p.code === r.code) : r.kind === 'class' ? cat.filter((p) => infoOf(p.code)?.category === r.cls) : cat.filter((p) => p.cat === r.cat);
};
const refKey = (r: RcRef): string => (r.kind === 'product' ? 'p:' : r.kind === 'class' ? 'k:' : 'c:') + rcRefCode(r);
/** The asset class of the catalogue a candidate is about (a legacy category gives the class of its products). */
export const rcClassOf = (r: RcRef, cat: readonly Product[] = []): string => r.kind === 'class' ? r.cls : r.kind === 'product' ? infoOf(r.code)?.category ?? '' : infoOf(cat.find((p) => p.cat === r.cat)?.code ?? '')?.category ?? '';

/** Validation of a block against the catalogue. Blocking on submit and publish (rule RC-05). `strict:false` skips availability (used for stored rules at load). */
export function rcErrors(b: RcBlock | null | undefined, cat: readonly Product[] | null, avail = true): RcError[] {
  const E: RcError[] = [];
  if (!b) return E;
  if (!b.items.length) { E.push({ item: -1, code: 'empty' }); return E; }
  if (b.items.length > RC_MAX) E.push({ item: -1, code: 'max' });
  const seen = new Set<string>();
  b.items.forEach((it, i) => {
    const k = refKey(it.ref);
    if (seen.has(k)) E.push({ item: i, code: 'dup' }); seen.add(k);
    if (cat) {
      const ps = rcProducts(it, cat);
      if (!ps.length) E.push({ item: i, code: it.ref.kind === 'product' ? 'prodmissing' : 'catmissing', v: rcRefCode(it.ref) });
      else if (avail && !ps.some((p) => p.avail)) E.push({ item: i, code: 'produnavail', v: ps.map((p) => p.code).join(', ') });
    }
    if (!it.ch.length) E.push({ item: i, code: 'chnone' });
    if (it.ch.some((c) => !RC_CHANNELS.includes(c))) E.push({ item: i, code: 'chbad' });
    if (new Set(it.ch).size !== it.ch.length) E.push({ item: i, code: 'chdup' });
    const a = it.amt;
    if (a) {
      if (!RC_BASES.includes(a.basis)) E.push({ item: i, code: 'amtbasis' });
      else if (a.basis === 'fixed') { if (!num(a.fixed) || !(a.fixed > 0)) E.push({ item: i, code: 'amtfixed' }); }
      else if (!num(a.pct) || !(a.pct > 0) || a.pct > 100) E.push({ item: i, code: 'amtpct' });
      if ((a.min != null && (!num(a.min) || a.min < 0)) || (a.max != null && (!num(a.max) || !(a.max > 0))) || (num(a.min) && num(a.max) && a.min > a.max)) E.push({ item: i, code: 'amtrange' });
    }
    if (it.tp.length > RC_TP_MAX) E.push({ item: i, code: 'tplong' });
  });
  return E;
}

/** Clean copy of a stored block, or null when its shape is not valid (stored rules are migrated through this, rule RC-07). */
export function rcClean(v: unknown): RcBlock | null {
  if (!v || typeof v !== 'object' || !Array.isArray((v as RcBlock).items)) return null;
  const items: RcItem[] = [];
  for (const raw of (v as RcBlock).items as unknown[]) {
    const it = raw as Partial<RcItem> | null;
    if (!it || typeof it !== 'object' || !it.ref || typeof it.ref !== 'object') return null;
    const rr = it.ref as { kind?: unknown; code?: unknown; cls?: unknown; cat?: unknown };
    const ref: RcRef | null = rr.kind === 'product' && typeof rr.code === 'string' ? { kind: 'product', code: rr.code } : rr.kind === 'class' && typeof rr.cls === 'string' ? { kind: 'class', cls: rr.cls } : rr.kind === 'cat' && typeof rr.cat === 'string' ? { kind: 'cat', cat: rr.cat } : null;
    if (!ref || !Array.isArray(it.ch) || it.ch.some((c) => typeof c !== 'string')) return null;
    let amt: RcAmount | null = null;
    if (it.amt) {
      const a = it.amt as RcAmount;
      amt = { basis: a.basis, ...(a.pct != null ? { pct: a.pct } : {}), ...(a.fixed != null ? { fixed: a.fixed } : {}), ...(a.min != null ? { min: a.min } : {}), ...(a.max != null ? { max: a.max } : {}) };
    }
    items.push({ id: typeof it.id === 'string' ? it.id : 'RC' + (items.length + 1), ref, ch: [...it.ch], amt, tp: typeof it.tp === 'string' ? it.tp : '' });
  }
  const b = { items };
  return rcErrors(b, null).length ? null : b;
}
export const rcClone = (b: RcBlock): RcBlock => JSON.parse(JSON.stringify(b)) as RcBlock;
export const rcEqual = (a: RcBlock | null | undefined, b: RcBlock | null | undefined): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** A new empty candidate for the editor: the first available product that no other candidate uses, phone first, 10% of idle cash. */
export function rcNewItem(n: number, used: readonly RcItem[] = []): RcItem {
  const taken = new Set(used.map((i) => refKey(i.ref))), codes = ['TD-01M', 'RDPU-D01', 'RDPT-D02', 'TD-03M', 'RDC-D03', 'SBR-D25', 'RDS-D04'], code = codes.find((c) => !taken.has('p:' + c)) ?? 'TD-01M';
  return { id: 'RC' + n, ref: { kind: 'product', code }, ch: ['phone'], amt: { basis: 'idle', pct: 10 }, tp: '' };
}

/** Facts an amount preset reads from the opportunity (all in Rp billions). */
export interface RcBases { idle: number; inflow: number; maturity: number }
export function rcBases(x: Pick<RxCtx, 'o' | 'amtBase'>): RcBases {
  const o = x.o, F = o.src?.F ?? {}, ci = F.last_cashin;
  return { idle: x.amtBase, inflow: typeof ci === 'number' ? ci : o.type === 'investment' ? o.a : 0, maturity: o.type === 'maturity' ? o.a : 0 };
}
/** The amount of one preset: percent of the base (or the fixed amount), clamped to min/max, floored to Rp0.1B; also capped by the product limit (rule RC-01). */
export function rcAmount(a: RcAmount, B: RcBases, p: Product | null): number | null {
  let v = a.basis === 'fixed' ? (a.fixed ?? 0) : ((a.basis === 'idle' ? B.idle : a.basis === 'inflow' ? B.inflow : B.maturity) * (a.pct ?? 0)) / 100;
  if (a.min != null) v = Math.max(v, a.min);
  if (a.max != null) v = Math.min(v, a.max);
  if (p?.max != null) v = Math.min(v, p.max);
  v = fl10(v);
  return v > 0 ? v : null;
}

/** Candidates of one rule block for one opportunity. Unavailable or missing products are skipped (and reported), never an error (rule RC-06). */
export function rcBuild(items: readonly RcItem[], rule: RcOrigin, x: Pick<RxCtx, 'o' | 'amtBase'>, cat: readonly Product[]): { cands: Cand[]; skipped: { id: string; code: string }[] } {
  const B = rcBases(x), cands: Cand[] = [], skipped: { id: string; code: string }[] = [];
  items.forEach((it, i) => {
    const all = rcProducts(it, cat), ok = all.filter((p) => p.avail);
    if (!ok.length) { skipped.push({ id: it.id, code: rcRefCode(it.ref) }); return; }
    ok.forEach((p) => {
      const amt = it.amt && !p.credit && p.cat !== 'ins' ? rcAmount(it.amt, B, p) : null;
      cands.push({ key: 'RC' + (i + 1) + (it.ref.kind !== 'product' ? '.' + p.code : ''), p, act: ACT[p.cat] ?? 'offer', amt, basis: amt != null && it.amt ? 'rc' + it.amt.basis : '', ch: it.ch[0], rc: rule, pct: it.amt?.pct, tp: it.tp || undefined });
    });
  });
  return { cands, skipped };
}

/** The items of a block that can be offered now (a product exists and is available); the others are reported, never an error (rule RC-06). */
export function rcLive(items: readonly RcItem[], cat: readonly Product[]): { keep: RcItem[]; skipped: { id: string; code: string }[] } {
  const keep: RcItem[] = [], skipped: { id: string; code: string }[] = [];
  items.forEach((it) => { if (rcProducts(it, cat).some((p) => p.avail)) keep.push(it); else skipped.push({ id: it.id, code: rcRefCode(it.ref) }); });
  return { keep, skipped };
}

/** Merge of the candidates of several rules: union, one per product, higher severity wins the amount, ties by lower rule id (rule RC-04). Order follows the rules, then the position in the rule. */
export function rcMerge(parts: readonly Cand[][]): Cand[] {
  const by = new Map<string, Cand>(), order: string[] = [];
  parts.flat().forEach((c) => {
    const k = c.p ? c.p.code : c.key, cur = by.get(k);
    if (!cur) { by.set(k, c); order.push(k); return; }
    const a = RANK[(c.rc as RcOrigin).sev] ?? 0, b = RANK[(cur.rc as RcOrigin).sev] ?? 0;
    if (a > b || (a === b && (c.rc as RcOrigin).rule < (cur.rc as RcOrigin).rule)) by.set(k, c);
  });
  return order.map((k) => by.get(k) as Cand);
}

/** The block of a stored signal ref, as the opportunity detail needs it (rule RC-09). */
export const rcRefOf = (o: Opportunity): { rule: string; ver: number; name: string; sev: Priority; items: RcItem[] }[] =>
  (o.src?.signals ?? []).filter((s) => s.rc && s.rc.length).map((s) => ({ rule: s.rule, ver: s.ver, name: s.name, sev: s.sev, items: s.rc as RcItem[] }));

/** Candidates of a run opportunity from the snapshot on its signals; null when no signal carries a block (old behaviour, rule RC-03). */
export function rcFromSource(x: Pick<RxCtx, 'o' | 'amtBase'>, cat: readonly Product[]): Cand[] | null {
  const refs = rcRefOf(x.o);
  if (!refs.length) return null;
  const parts = refs.map((r) => rcBuild(r.items, { rule: r.rule, ver: r.ver, name: r.name, sev: r.sev }, x, cat).cands);
  const L = rcMerge(parts);
  return L.length ? L : null;
}

/** Example recommendations of a rule block for one opportunity, from the same pure function as the run (rule RC-08): the top 1 to 3 that pass eligibility and the excluded ones with their reasons. */
export function rcExamples(items: readonly RcItem[], rule: RcOrigin, o: Opportunity, env: RxEnv): { top: Rec[]; excluded: Rec[]; skipped: { id: string; code: string }[] } {
  const x = rxCtx(o, env), B = rcBuild(items, rule, x, env.catalog);
  x.rcCands = B.cands;
  const R = rxRun(x, env, env.weights);
  return { top: R.ranked.filter((r) => r.rc).slice(0, 3), excluded: R.excluded.filter((r) => r.rc), skipped: B.skipped };
}

/** Rule RC-13: a candidate whose amount preset gives no amount for MORE than half of the matching customers. */
export const RC_WARN_SHARE = 0.5;
export interface RcWarn { item: string; index: number; code: string; n: number; of: number; pct: number; basis: RcBasis; alt: RcBasis }
/** Pure: `bases` has one entry per matching customer. A fixed amount never warns; nothing matched, no warning (exactly 50% does not warn). `alt` is the other preset with the fewest customers without an amount (the fixed amount when none is better). */
export function rcAmountWarn(items: readonly RcItem[], bases: readonly RcBases[], cat: readonly Product[] | null | undefined): RcWarn[] {
  const W: RcWarn[] = [];
  if (!bases.length) return W;
  items.forEach((it, index) => {
    const a = it.amt;
    if (!a || a.basis === 'fixed') return;
    const p = (cat ? rcProducts(it, cat).filter((z) => z.avail)[0] : null) ?? null;
    const no = (basis: RcBasis): number => bases.filter((B) => rcAmount({ ...a, basis }, B, p) == null).length;
    const n = no(a.basis);
    if (!(n / bases.length > RC_WARN_SHARE)) return;
    const others = (['idle', 'inflow', 'maturity'] as RcBasis[]).filter((b) => b !== a.basis).map((b) => [b, no(b)] as [RcBasis, number]).sort((x, y) => x[1] - y[1]);
    const best = others[0];
    W.push({ item: it.id, index, code: rcRefCode(it.ref), n, of: bases.length, pct: Math.round((n / bases.length) * 100), basis: a.basis, alt: best && best[1] < n ? best[0] : 'fixed' });
  });
  return W;
}

/** One-line text of a block for diffs and summaries: "Time Deposit 1 month (phone, 30% idle cash)". Names come from the catalogue when given. */
export function rcSummary(b: RcBlock | null | undefined, name: (r: RcRef) => string): string {
  if (!b || !b.items.length) return '';
  return b.items.map((it) => { const a = it.amt, am = !a ? '' : a.basis === 'fixed' ? a.fixed + 'B' : (a.pct ?? 0) + '% ' + a.basis; return name(it.ref) + ' [' + it.ch.join('>') + (a ? '; ' + am + (a.min != null ? ' min ' + a.min : '') + (a.max != null ? ' max ' + a.max : '') : '') + ']'; }).join(' | ');
}

/** Findings for the Monitoring page: live rules whose block refers to a product that is missing or unavailable (rule RC-06). */
export interface RcFinding { rule: string; ver: number; item: string; code: string; kind: 'missing' | 'unavail' }
export function rcFindings(rules: readonly { id: string; status: string; ver: number; rc?: RcBlock }[], cat: readonly Product[]): RcFinding[] {
  const F: RcFinding[] = [];
  rules.filter((r) => r.status === 'active' && r.rc).forEach((r) => (r.rc as RcBlock).items.forEach((it) => {
    const ps = rcProducts(it, cat), code = rcRefCode(it.ref);
    if (!ps.length) F.push({ rule: r.id, ver: r.ver, item: it.id, code, kind: 'missing' });
    else if (!ps.some((p) => p.avail)) F.push({ rule: r.id, ver: r.ver, item: it.id, code, kind: 'unavail' });
  }));
  return F;
}
