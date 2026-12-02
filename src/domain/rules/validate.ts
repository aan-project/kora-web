// Signal rules, validation and findings (prototype srErr / srContra / srSimilar / srReady / srFindings / srForm / srDirty / srEv / step mapping).
// Pure: the stored rules, data, scenario flags and language are explicit inputs.
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { TODAY, dAdd } from '../data/dates.ts';
import { dfmt } from '../data/format.ts';
import { intView } from '../integration/status.ts';
import type { Product } from '../rx/catalog.ts';
import { RX_F, type RxWeights } from '../rx/weights.ts';
import { FREEZE_KEYS, okDays } from '../freeze/freeze.ts';
import { rcAmountWarn, rcClone, rcErrors, rcRefCode, type RcBlock, type RcError } from './recommendation.ts';
import { isEntityFieldId } from '../features/scope.ts';
import { SR_FLOOD, SR_CAND, SR_DEPTH, SR_ENUM, SR_MAPF, SR_MAXC, SR_OPS, SR_SRC, srClone, srDepth, srFld, srAllowsNeg, srGroups, srScopeErr, srIsDerived, srKind, srLeaves, srNums, srTreeOf, type SrField, type SrGroup, type SrBranch, type SrLeaf, type SrRelBlock, type SrRule, type SrScope, type SrEvent } from './model.ts';
import { srDerivedFacts, srEval, srFacts, srRcBases, type SrData, type SrEval, type SrFx, SR_NOFX } from './eval.ts';

/** What the validators read of the form: the prototype's form object `S` (or a stored rule). */
export interface SrFormLike {
  name?: string; type?: string; why?: string; obj?: string; note?: string; from?: string; to?: string; g: { cool: number; stale: number; cap: number; qp?: Record<string, number> }; w: RxWeights | null; recs: string[] | null;
  tree?: SrGroup; conds?: any[]; mode?: string; miss?: string; cap?: number; /** rules PE-01, PE-05: the scope to an entity and the relation blocks; absent for a customer rule */ scope?: SrScope; relationBlocks?: SrRelBlock[]; /** rule PE-14 */ anyOf?: SrBranch[]; [k: string]: any;
}
/** `scope`: the message of a problem with the scope itself; `ent`: the message of each condition of the scope and of the blocks, by id; `rb`: the message of each relation block, by id (`*` for the number of blocks) (rule PE-05). */
export type SrErrs = { cond?: Record<string, string>; grp?: Record<string, 1>; scope?: string; ent?: Record<string, string>; rb?: Record<string, string>; any?: Record<string, string>; [k: string]: any };

export const srSrcBad = (R: SrFormLike, fx: SrFx = SR_NOFX): string[] =>
  [...new Set(srLeaves(srTreeOf(R)).map((c) => { const k = srFld(c.f); return k ? k[2] : ''; }))].filter((s) => s && fx('srsrc') && s === 'Core Banking');
export const srMapBad = (R: SrFormLike, fx: SrFx = SR_NOFX): string[] => {
  const lf = srLeaves(srTreeOf(R)); return [...new Set(lf.filter((_c, i) => fx('srmap') && i === 0).map((c) => c.f))];
};

/** Rule FT-05: the error of a condition whose value is another field: an unknown field, a side that is not numeric or a kind that does not match, the same field on both sides (a cycle), an operator that is not a comparison (a range), a multiplier that is not a number above 0. */
export function srRefErr(c: SrLeaf, k: SrField): string {
  const r = c.ref as { f: string; k: string }, rf = srFld(r.f), m = r.k === '' ? 1 : Number(r.k);
  if (k[1] !== 'num' || !rf || rf[1] !== 'num' || srKind(r.f) !== srKind(c.f)) return 'sr.v.ref';
  if (r.f === c.f) return 'sr.v.refself';
  if (!['gt', 'gte', 'lt', 'lte', 'eq'].includes(c.op)) return 'sr.v.refop';
  return !Number.isFinite(m) || m <= 0 ? 'sr.v.refk' : '';
}
/** Field-level errors of a rule form. `full` also checks what is needed to submit or publish. */
export function srErr(S: SrFormLike, full: boolean, exId: string | undefined, rules: readonly SrRule[], fx: SrFx = SR_NOFX, cat?: readonly Product[] | null): SrErrs {
  const e: SrErrs = {}, nm = String(S.name || '').trim();
  if (!nm) e.name = 'v.req'; else if (nm.length > 80) e.name = 'v.max'; else if (rules.some((x) => x.id !== exId && x.name.trim().toLowerCase() === nm.toLowerCase()) || fx('srdup')) e.name = 'sr.v.dup';
  if (!SR_CAND[S.type as string]) e.type = 'v.req';
  if (S.why && S.why.length > 200) e.why = 'v.max';
  if (S.obj && S.obj.length > 200) e.obj = 'v.max';
  if (S.note && S.note.length > 500) e.note = 'v.max';
  if (S.from && S.to && S.to < S.from) e.to = 'sr.v.range';
  const g = S.g;
  if (!(Number.isInteger(g.cool) && g.cool >= 0 && g.cool <= 365)) e.cool = 'sr.v.g';
  if (!(Number.isInteger(g.stale) && g.stale >= 1 && g.stale <= 30)) e.stale = 'sr.v.g';
  if (!(Number.isInteger(g.cap) && g.cap >= 1 && g.cap <= 500)) e.cap = 'sr.v.g';
  if (g.qp && !FREEZE_KEYS.every((k) => okDays((g.qp as Record<string, unknown>)[k]))) e.qp = 'fz.range';   // rule FZ-03
  const w = S.w;
  if (w && !(RX_F.every((k) => Number.isInteger(w[k]) && w[k] >= 0 && w[k] <= 100) && RX_F.reduce((n, k) => n + w[k], 0) === 100)) e.w = 'sr.v.w';
  if (S.recs && !S.recs.length) e.recs = 'sr.v.rec';
  if (S.rc) { const er: RcError[] = cat === null || fx('rcnocat') ? [{ item: -1, code: 'nocat' }] : rcErrors(S.rc, cat ?? null);
    if (S.rc.items.length && er.every((x) => x.code !== 'nocat')) {   // the editor scenarios (rule RC-10)
      const c0 = S.rc.items[0] as RcBlock['items'][number], at = Math.min(1, S.rc.items.length - 1);
      if (fx('rcnoprod')) er.push({ item: 0, code: 'produnavail', v: rcRefCode(c0.ref) });
      if (fx('rcnochan')) er.push({ item: 0, code: 'chbad' });
      if (fx('rcdup')) er.push({ item: at, code: 'dup' });
      if (fx('rcamt')) er.push({ item: 0, code: 'amtpct' });
    }
    if (er.length) e.rc = er; }
  const tree = srTreeOf(S), cb = (S.anyOf ?? []).filter((b) => b.lv === 'customer' && b.tree && b.tree.kids), lf = [...srLeaves(tree), ...cb.flatMap((b) => srLeaves(b.tree))], gs = [...srGroups(tree), ...cb.flatMap((b) => srGroups(b.tree))], ce: Record<string, string> = {};   // rule PE-14: the customer branches are customer conditions
  lf.forEach((c) => {
    const k = srFld(c.f); let x = '';
    if (!k) x = isEntityFieldId(c.f) ? 'sr.v.sc.entfld' : 'sr.v.cv';   // rule PE-04
    else if (!SR_OPS[k[1]].includes(c.op)) x = 'sr.v.cv';
    else if (c.ref) x = srRefErr(c, k);
    else if (k[1] === 'enum') { if (c.op === 'in') { const vs = String(c.v).split('|').filter(Boolean); if (!vs.length || !vs.every((v) => (SR_ENUM[c.f] as readonly string[]).includes(v))) x = 'sr.v.cv'; } else if (!(SR_ENUM[c.f] as readonly string[]).includes(c.v)) x = 'sr.v.cv'; }
    else if (k[1] === 'bool') { if (!['true', 'false'].includes(c.v)) x = 'sr.v.cv'; }
    else if (k[1] === 'date') { const ok = (v: unknown): boolean => /^\d{4}-\d{2}-\d{2}$/.test(String(v)); if (!ok(c.v) || (c.op === 'btw' && (!ok(c.v2) || c.v2 < c.v))) x = 'sr.v.dt'; }
    else { const bad = (v: string): boolean => v === '' || !Number.isFinite(Number(v)) || (Number(v) < 0 && !srAllowsNeg(c.f)); if (bad(c.v) || (c.op === 'btw' && bad(c.v2))) x = 'sr.v.num'; else if (c.op === 'btw' && Number(c.v2) < Number(c.v)) x = 'sr.v.rng'; }
    if (x) ce[c.id] = x;
  });
  if (fx('srbadthr') && lf.length && !ce[(lf[0] as SrLeaf).id]) ce[(lf[0] as SrLeaf).id] = 'sr.v.num';
  if (Object.keys(ce).length) e.cond = ce;
  const eg: Record<string, 1> = {}; gs.forEach((x) => { if (!x.n.kids.length && !(S.scope && x.n.id === tree.id)) eg[x.n.id] = 1; });   // rule PE-05: the customer conditions of a scoped rule may be empty (the root group only)
  if (fx('srempgrp') && !Object.keys(eg).length && gs.length) eg[(gs[gs.length - 1] as { n: SrGroup }).n.id] = 1;
  const se = srScopeErr(S);   // rule PE-05
  if (se) { if (se.scope) e.scope = se.scope; if (se.ent) e.ent = se.ent; if (se.rb) e.rb = se.rb; if (se.any) e.any = se.any; if (se.grp) Object.assign(eg, se.grp); }
  if (Object.keys(eg).length) e.grp = eg;
  if (full) {
    if (!String(S.obj || '').trim()) e.obj = 'v.req';
    const nEnt = S.scope ? srLeaves(S.scope.tree).length + (S.relationBlocks ?? []).reduce((n, b) => n + srLeaves(b.tree).length, 0) + (S.anyOf ?? []).reduce((n, b) => n + srLeaves(b.tree).length, 0) : 0;
    if (!lf.length && !nEnt) e.conds = 'sr.v.noc'; else if (lf.length > SR_MAXC) e.conds = 'sr.v.maxc'; else if (srDepth(tree) > SR_DEPTH) e.conds = 'sr.v.depth';
    if (!e.cond && !e.conds && !e.grp) { for (const x of gs) { const f = x.n.kids.filter((k): k is SrLeaf => k.t === 'c').map((c) => c.f + c.op + c.v + c.v2 + (c.ref ? '@' + c.ref.f + '*' + (c.ref.k || '1') : '')); if (new Set(f).size < f.length) { e.conds = 'sr.v.cdup'; break; } } }
    if (srSrcBad(S, fx).length) e.src = 'sr.v.src';
    if (srMapBad(S, fx).length) e.map = 'sr.v.map';
  }
  return e;
}
export const SR_ELBL: Readonly<Record<string, string>> = { name: 'sr.f.name', type: 'sr.f.type', obj: 'sr.f.obj', why: 'sr.f.why', note: 'sr.f.noteA', to: 'sr.f.to', cool: 'sr.f.cool', qp: 'sr.f.qp', stale: 'sr.f.stale', cap: 'sr.f.cap', w: 'sr.s5', recs: 'sr.s4' };

/** Contradictions that can be seen without running the data: inside one AND group the same field cannot satisfy all its conditions. */
export function srContra(tree: SrGroup): { f: string; ids: string[]; gid: string }[] {
  const out: { f: string; ids: string[]; gid: string }[] = [];
  srGroups(tree).forEach(({ n }) => {
    if (n.op !== 'and' || n.not) return;   // rule FT-04: inside a negated group the same field may well be given two conditions
    const by: Record<string, SrLeaf[]> = {}; n.kids.filter((k): k is SrLeaf => k.t === 'c' && !k.ref).forEach((c) => { (by[c.f] = by[c.f] || []).push(c); });
    Object.keys(by).forEach((f) => {
      const cs = by[f] as SrLeaf[], ty = srFld(f)?.[1] ?? 'num'; let bad = false;
      if (ty === 'enum' || ty === 'bool') {
        const is = cs.filter((c) => c.op === 'is'), inn = cs.filter((c) => c.op === 'in'), isn = cs.filter((c) => c.op === 'isnot');
        if (new Set(is.map((c) => c.v)).size > 1) bad = true;
        if (is.length && isn.some((c) => is.some((i) => i.v === c.v))) bad = true;
        if (is.length && inn.some((c) => !String(c.v).split('|').includes((is[0] as SrLeaf).v))) bad = true;
      } else {
        let lo = -Infinity, hi = Infinity, loX = false, hiX = false, eq: any = null; const num = ty === 'date' ? (x: string): any => x : (x: string): any => Number(x);
        cs.forEach((c) => {
          if (c.v === '' || (ty === 'num' && !Number.isFinite(Number(c.v)))) return;
          const v = num(c.v);
          if (c.op === 'gt' && (v > lo || (v === lo && !loX))) { lo = v; loX = true; }
          if (c.op === 'gte' && v > lo) { lo = v; loX = false; }
          if (c.op === 'lt' && (v < hi || (v === hi && !hiX))) { hi = v; hiX = true; }
          if (c.op === 'lte' && v < hi) { hi = v; hiX = false; }
          if (c.op === 'btw' && c.v2 !== '') { if (v > lo) { lo = v; loX = false; } const h = num(c.v2); if (h < hi) { hi = h; hiX = false; } }
          if (c.op === 'eq') { if (eq !== null && eq !== v) bad = true; eq = v; }
        });
        if (eq !== null && (eq < lo || eq > hi || (eq === lo && loX) || (eq === hi && hiX))) bad = true;
        if (lo > hi || (lo === hi && (loX || hiX))) bad = true;
      }
      if (bad) out.push({ f, ids: cs.map((c) => c.id), gid: n.id });
    });
  });
  return out;
}
export const srLeafSigs = (tree: SrGroup): string[] => srLeaves(tree).map((c) => [c.f, c.op, c.v, c.v2].join('|') + (c.ref ? '|@' + c.ref.f + '*' + (c.ref.k || '1') : '')).sort();
/** Other rules that look like this one (same type, same conditions) or share a condition. */
export function srSimilar(R: SrFormLike, exId: string | undefined, rules: readonly SrRule[], fx: SrFx = SR_NOFX): { dup: SrRule[]; ovl: SrRule[] } {
  const mine = srLeafSigs(srTreeOf(R)), dup: SrRule[] = [], ovl: SrRule[] = [];
  rules.forEach((x) => {
    if (x.id === exId || x.type !== R.type || ['archived', 'rejected'].includes(x.status)) return;
    const sig = srLeafSigs(srTreeOf(x)), same = sig.length === mine.length && sig.every((s, i) => s === mine[i]);
    if (same && mine.length) dup.push(x); else if (mine.some((s) => sig.includes(s))) ovl.push(x);
  });
  if (fx('srovl') && !dup.length && !ovl.length) { const x = rules.find((z) => z.id !== exId && z.type === R.type && z.status === 'active') || rules.find((z) => z.id !== exId && z.status === 'active'); if (x) ovl.push(x); }
  return { dup, ovl };
}

export interface SrReadyField { f: string; sf: string; mapped: boolean; cov: number; ev: boolean }
export interface SrReadySrc { name: string; st: 'ok' | 'warn' | 'err'; down: boolean; age: number; fl: SrReadyField[]; sync: string }
export interface SrMsg { lv: 'err' | 'warn' | 'info'; k: string; v: Record<string, string | number> }
export interface SrReady { st: 'ready' | 'warn' | 'blocked'; srcs: SrReadySrc[]; msgs: SrMsg[]; fields: string[] }
/** Data readiness for the fields a rule reads: sources, field mapping, coverage, freshness (all simulated). */
export function srReady(R: SrFormLike, d: SrData, fx: SrFx, lang: Lang): SrReady {
  const lf = srLeaves(srTreeOf(R)), fs = [...new Set(lf.flatMap((c) => (c.ref ? [c.f, c.ref.f] : [c.f])))], bySrc: Record<string, string[]> = {}, msgs: SrMsg[] = [], unm = new Set(srMapBad(R, fx)), lim = Number((R.g || {}).stale) || 2, IV = d.INT ? intView(d.INT, TODAY) : null;
  fs.forEach((f) => { const s = (srFld(f) as { 2: string })[2]; (bySrc[s] = bySrc[s] || []).push(f); });
  const srcs: SrReadySrc[] = Object.keys(bySrc).map((s) => {
    const m = SR_SRC[s] || { age: 1 }, row = IV ? IV[s] : undefined, down = (fx('srsrc') && s === 'Core Banking') || row?.data === 'missing', age = fx('srstale') && s === 'CRM' ? 5 : row ? row.age : m.age;   // rules DI-03, DI-04: the state of the source, when it is given
    const fl: SrReadyField[] = (bySrc[s] as string[]).map((f) => {
      const have = d.CUS.filter((c) => (srIsDerived(f) ? srDerivedFacts(c, [f], d) : srFacts(c, d))[f] != null).length, pct = Math.round(have / d.CUS.length * 100), ev = !!(srFld(f) as { 3?: 1 })[3];
      return { f, sf: SR_MAPF[f] || '—', mapped: !unm.has(f), cov: pct, ev };
    });
    let st: 'ok' | 'warn' | 'err' = 'ok';
    if (down || fl.some((x) => !x.mapped)) st = 'err'; else if (age > lim || fl.some((x) => !x.ev && x.cov < 60)) st = 'warn';
    return { name: s, st, down, age, fl, sync: row?.last ?? dAdd(-1) };
  });
  const T = (k: string): string => translate(lang, k);
  srcs.forEach((s) => {
    if (s.down) msgs.push({ lv: 'err', k: 'sr.rd.down', v: { s: s.name } });
    s.fl.filter((x) => !x.mapped).forEach((x) => msgs.push({ lv: 'err', k: 'sr.rd.unm', v: { f: T('sr.fld.' + x.f), s: s.name } }));
    if (!s.down && s.age > lim) msgs.push({ lv: 'warn', k: 'sr.rd.old', v: { s: s.name, a: s.age, l: lim } });
    s.fl.filter((x) => !x.ev && x.cov < 60 && x.mapped).forEach((x) => msgs.push({ lv: 'warn', k: 'sr.rd.cov', v: { f: T('sr.fld.' + x.f), p: x.cov } }));
  });
  const st = srcs.some((s) => s.st === 'err') ? 'blocked' : srcs.some((s) => s.st === 'warn') ? 'warn' : 'ready';
  return { st, srcs, msgs, fields: fs };
}
export const SR_RI: Readonly<Record<string, string>> = { ready: 'success', warn: 'warning', blocked: 'danger' };

export interface SrFinding { lv: 'err' | 'warn' | 'info'; k: string; v: Record<string, string | number>; at?: string; dr?: string; fk?: string }
export interface SrFindings { items: SrFinding[]; nErr: number; nWarn: number; nInfo: number; E: SrErrs; ev: SrEval; rd: SrReady }
/** All findings for a rule form, classified as blocking errors, warnings and information. */
export function srFindings(R: SrFormLike, exId: string | undefined, ev0: SrEval | null | undefined, ctx: { rules: readonly SrRule[]; d: SrData; fx: SrFx; lang: Lang; cat?: readonly Product[] | null }): SrFindings {
  const { rules, d, fx, lang } = ctx, T = (k: string): string => translate(lang, k);
  const E = srErr(R, true, exId, rules, fx, ctx.cat), L: SrFinding[] = [], tree = srTreeOf(R), nums = srNums(tree), lf = srLeaves(tree);
  Object.keys(E).forEach((k) => {
    if (k === 'cond') lf.forEach((c) => { if ((E.cond as Record<string, string>)[c.id]) L.push({ lv: 'err', k: 'sr.fd.cond', v: { n: nums[c.id] as number, m: T((E.cond as Record<string, string>)[c.id] as string) }, at: c.id }); });
    else if (k === 'grp') Object.keys(E.grp as object).forEach((id) => L.push({ lv: 'err', k: 'sr.v.empg', v: {}, at: id }));
    else if (k === 'scope') L.push({ lv: 'err', k: 'sr.fd.field', v: { f: T('sr.f.scope'), m: T(E.scope as string) } });   // rule PE-05
    else if (k === 'ent') Object.keys(E.ent as object).forEach((id) => L.push({ lv: 'err', k: 'sr.fd.field', v: { f: T('sr.f.scope'), m: T((E.ent as Record<string, string>)[id] as string) }, at: id }));
    else if (k === 'any') Object.keys(E.any as object).forEach((id) => L.push({ lv: 'err', k: 'sr.fd.field', v: { f: T('sr.f.any'), m: T((E.any as Record<string, string>)[id] as string) }, at: id }));   // rule PE-15
    else if (k === 'rb') Object.keys(E.rb as object).forEach((id) => L.push({ lv: 'err', k: 'sr.fd.field', v: { f: T('sr.f.relations'), m: T((E.rb as Record<string, string>)[id] as string) }, at: id }));
    else if (k === 'conds') L.push({ lv: 'err', k: E.conds, v: { m: SR_MAXC } });
    else if (k === 'rc') (E.rc as RcError[]).forEach((x) => L.push({ lv: 'err', k: 'sr.fd.field', v: { f: T('sr.f.rc'), m: T('rc.err.' + x.code).replace('{v}', x.v ?? '') }, fk: 'rc' }));
    else if (k === 'src') L.push({ lv: 'err', k: 'sr.v.src', v: { s: srSrcBad(R, fx).join(', ') }, dr: 'srrd' });
    else if (k === 'map') L.push({ lv: 'err', k: 'sr.v.map', v: { f: srMapBad(R, fx).map((f) => T('sr.fld.' + f)).join(', ') }, dr: 'srrd' });
    else L.push({ lv: 'err', k: 'sr.fd.field', v: { f: SR_ELBL[k] ? T(SR_ELBL[k] as string) : k, m: T(E[k]).replace('{n}', String(R.cap || '')) }, fk: k });
  });
  srContra(tree).forEach((c) => L.push({ lv: 'warn', k: 'sr.fd.contra', v: { f: T('sr.fld.' + c.f), n: c.ids.map((i) => nums[i]).join(', ') }, at: c.ids[0] }));
  if (fx('srcontra') && lf.length) { const c = lf[0] as SrLeaf; L.push({ lv: 'warn', k: 'sr.fd.contra', v: { f: T('sr.fld.' + c.f), n: nums[c.id] + ', ★' }, at: c.id }); }
  const sm = srSimilar(R, exId, rules, fx);
  sm.dup.forEach((x) => L.push({ lv: 'warn', k: 'sr.fd.pdup', v: { id: x.id, n: x.name } }));
  sm.ovl.slice(0, 2).forEach((x) => L.push({ lv: 'warn', k: 'sr.fd.ovl', v: { id: x.id, n: x.name } }));
  const ev = ev0 || srEval(R as SrRule, d, {}, fx);
  if (!lf.length || E.cond || E.grp) { /* no run summary */ } else {
    if (ev.flood) L.push({ lv: 'warn', k: 'sr.fd.flood', v: { p: ev.pct, x: SR_FLOOD.pct } });
    if (!ev.matched && ev.evald) L.push({ lv: 'info', k: 'sr.fd.zero', v: {} });
    if (R.rc && R.rc.items.length) rcAmountWarn(R.rc.items, srRcBases(R as SrRule, ev.rows, d), ctx.cat).forEach((w) => L.push({ lv: 'warn', k: 'rc.warn.amt', v: { i: w.index + 1, c: w.code, n: w.n, of: w.of, p: w.pct, b: T('rc.basis.' + w.basis), a: T('rc.basis.' + w.alt) }, fk: 'rc' }));
    if (ev.neStale) L.push({ lv: 'warn', k: 'sr.fd.stale', v: { n: ev.neStale, d: R.g.stale }, dr: 'srrd' });
    if (ev.neMiss) L.push({ lv: 'info', k: 'sr.fd.ne', v: { n: ev.neMiss } });
    rules.filter((x) => x.status === 'active' && x.id !== exId && x.type === R.type).forEach((x) => { const o = srEval(x, d, {}, fx), ids = new Set(o.rows.map((r) => r.c.id)), n = ev.rows.filter((r) => ids.has(r.c.id)).length; if (n) L.push({ lv: 'warn', k: 'sr.fd.dupo', v: { n, id: x.id } }); });
  }
  if (R.g && R.g.cool === 0) L.push({ lv: 'warn', k: 'sr.fd.cool0', v: {} });
  if (R.g && R.g.cap > 100) L.push({ lv: 'warn', k: 'sr.fd.cap', v: { n: R.g.cap } });
  if (R.miss === 'nm' && lf.some((c) => !(srFld(c.f) as { 3?: 1 })[3])) L.push({ lv: 'info', k: 'sr.fd.nm', v: {} });
  if (R.from && R.from > TODAY) L.push({ lv: 'info', k: 'sr.fd.sched', v: { d: dfmt(R.from, lang) } });
  const rd = srReady(R, d, fx, lang);
  rd.msgs.filter((m) => m.lv === 'warn').forEach((m) => L.push({ lv: 'warn', k: m.k, v: m.v }));
  return { items: L, nErr: L.filter((x) => x.lv === 'err').length, nWarn: L.filter((x) => x.lv === 'warn').length, nInfo: L.filter((x) => x.lv === 'info').length, E, ev, rd };
}

/* ---------------- form helpers ---------------- */
export const srNum = (v: unknown): number => { const s = String(v).trim(); return s === '' ? NaN : Number(s); };
/** The editable form of the Add / Edit page (prototype S). */
export interface SrFormState {
  id: string; status: string; ver: number; newRev: boolean; owner: string; ownerRole: string; name: string; type: string; tree: SrGroup; sev: string; why: string; from: string; to: string;
  cool: string; stale: string; cap: string; /** rule FZ-03: the rule has its own quiet period, and the days per outcome (strings of the fields) */ qpOn: boolean; qpv: Record<string, string>; miss: string; obj: string; tags: string; review: string; wOn: boolean; wv: Record<string, string | number>; recAll: boolean; recSel: string[]; /** Recommendation candidates; set only when the rule has the block */ rc?: RcBlock | null; /** rules PE-01, PE-11: the scope and the relation blocks of the rule, kept as they are while the editor has no picker; set only when the rule has them */ scope?: SrScope; relationBlocks?: SrRelBlock[]; anyOf?: SrBranch[]; note: string; rej: string;
  hist: SrRule['hist']; [k: string]: any;
}
/** The form turned into the shape that is validated and stored. */
export function srForm(S: SrFormState): SrFormLike & Record<string, any> {
  const tree = srClone(S.tree);
  return {
    id: S.id, name: S.name.trim(), type: S.type, tree, conds: srLeaves(tree).map((c) => ({ f: c.f, op: c.op, v: String(c.v).trim() })), mode: tree.op === 'or' ? 'any' : 'all', sev: S.sev, why: S.why.trim(), from: S.from, to: S.to,
    g: { cool: srNum(S.cool), stale: srNum(S.stale), cap: srNum(S.cap), ...(S.qpOn ? { qp: Object.fromEntries(FREEZE_KEYS.map((k) => [k, srNum(S.qpv[k])])) } : {}) }, w: S.wOn ? Object.fromEntries(RX_F.map((k) => [k, srNum(S.wv[k])])) as unknown as RxWeights : null, recs: S.recAll ? null : S.recSel.slice(), miss: S.miss, obj: S.obj.trim(),
    tags: S.tags.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6), review: S.review, note: S.note.trim(), ...(S.rc ? { rc: rcClone(S.rc) } : {}),
    ...(S.areas && S.areas.length && !S.areas.includes('all') ? { areas: [...S.areas] } : {}),
    ...(S.scope ? { scope: srClone(S.scope) } : {}), ...(S.relationBlocks && S.relationBlocks.length ? { relationBlocks: srClone(S.relationBlocks) } : {}), ...(S.anyOf && S.anyOf.length ? { anyOf: srClone(S.anyOf) } : {}),   // rules PE-01, PE-11: kept by the editor
  };
}
export const srDirty = (S: SrFormState & { base: string }): boolean => JSON.stringify(srForm(S)) !== S.base;
const SR_EVK: Readonly<Record<string, string>> = { created: 'draft', saved: 'draft', rev_started: 'draft', duplicated: 'draft' };
/** Appends one event to a rule's (or revision's) history; `today` is the prototype's TODAY. */
export function srEv(r: { ev?: SrEvent[]; ver?: number }, act: string, o: { by: string; role: string; v?: number; note?: string; tm?: string }): void {
  r.ev = (r.ev || []).concat([{ at: TODAY, by: o.by, role: o.role, act, v: o.v != null ? o.v : (r.ver || 0), note: o.note || '', k: SR_EVK[act] ? 'draft' : 'audit', ...(o.tm ? { tm: o.tm } : {}) }]);
}
/** Which stepper step holds which field, and which steps have errors. */
export const SR_STEP_OF: Readonly<Record<string, number>> = { name: 0, obj: 0, type: 0, sev: 0, note: 0, tags: 0, review: 0, from: 0, to: 0, cond: 1, grp: 1, scope: 1, ent: 1, rb: 1, any: 1, conds: 1, src: 1, map: 1, why: 2, recs: 2, rc: 2, w: 3, cool: 4, qp: 4, stale: 4, cap: 4, miss: 4 };
export const srStepErr = (E: SrErrs, sh: boolean): boolean[] => { const a = [false, false, false, false, false]; if (sh) Object.keys(E).forEach((k) => { if (k in SR_STEP_OF) a[SR_STEP_OF[k] as number] = true; }); return a; };
export const srJumpErr = (E: SrErrs): number | null => { const ks = Object.keys(E).filter((k) => k in SR_STEP_OF); return ks.length ? Math.min(...ks.map((k) => SR_STEP_OF[k] as number)) : null; };
