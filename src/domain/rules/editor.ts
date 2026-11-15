// Signal rules, editor operations (prototype srPush / srMut / srUndo / srRedo / srAddLeaf / srAddGroup / srDupNode / srMoveStep / srCanDrop / srMoveNode / srDelNode / srSetOp / srSetField,
// srGroupList, srMoveTargets). They change the editor state in place, like the prototype; the ones that refuse an action return the toast to show.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import type { SrEditorState } from './form.ts';
import type { SrData } from './eval.ts';
import { srCatalog, srEval, type SrFx } from './eval.ts';
import {
  SR_DEPTH, SR_FIELDS, SR_MAXC, SR_OPS, srClone, srDepth, srExprText, srFld, srGroupNew, srKind, srLeafNew, srLeaves, srLoc, srRekey, srSig, type SrGroup, type SrNode,
} from './model.ts';
import { srErr, srForm } from './validate.ts';
import type { SrRule } from './model.ts';

export interface EdCtx { rules: readonly SrRule[]; d: SrData; fx: SrFx; lang: Lang }
export interface EdToast { key: string; vars?: Record<string, string | number>; danger: true }
export type EdOut = EdToast | null;

/** srGroupLvl: depth of a group (the root is 1); 0 when not found. */
export const srGroupLvl = (tree: SrNode, gid: string): number => { let l = 0; const w = (n: SrNode, d: number): boolean => { if (n.id === gid) { l = d; return true; } return n.t === 'g' && n.kids.some((k) => w(k, d + 1)); }; w(tree, 1); return l; };

/** srGroupList(S, exclude): every group with its menu label. */
export function srGroupList(S: Pick<SrEditorState, 'tree'>, lang: Lang, exclude?: SrNode | null): { id: string; label: string; n: SrGroup }[] {
  const T = (k: string) => translate(lang, k), out: { id: string; label: string; n: SrGroup }[] = [];
  const walk = (g: SrGroup, path: number[]): void => {
    if (exclude && (g.id === exclude.id || srLoc(exclude, g.id))) return;
    out.push({ id: g.id, label: (g === S.tree ? T('sr.g.root') : fill(T('sr.g.n'), { n: path.join('.') })) + ' · ' + T(g.op === 'or' ? 'sr.g.any' : 'sr.g.all'), n: g });
    let i = 0; g.kids.forEach((c) => { if (c.t === 'g') { i++; walk(c, path.concat(i)); } });
  };
  walk(S.tree, []); return out;
}
/** srMoveTargets: where a node may go from the node menu. */
export function srMoveTargets(S: Pick<SrEditorState, 'tree'>, n: SrNode, parId: string, lang: Lang) {
  const isG = n.t === 'g';
  return srGroupList(S, lang, isG ? n : null).filter((g) => g.id !== parId && (!isG || srGroupLvl(S.tree, g.id) + srDepth(n) <= SR_DEPTH));
}

/** srPush: remember the tree for undo (60 steps). */
export function srPush(S: SrEditorState): void { S.hs = S.hs.slice(0, S.hi + 1); S.hs.push(JSON.stringify(S.tree)); if (S.hs.length > 60) S.hs.shift(); S.hi = S.hs.length - 1; }
/** srQuickEval: customers matched by a tree, or null when it cannot be evaluated. */
export function srQuickEval(S: SrEditorState, tree: SrGroup, c: EdCtx): number | null {
  try {
    const R = Object.assign(srForm(S), { tree: srClone(tree) }), E = srErr(R, true, S.id, c.rules, c.fx);
    if (E.cond || E.grp || (E.conds && E.conds === 'sr.v.noc')) return null;
    return srEval(R as any, c.d, {}, c.fx).matched;
  } catch { return null; }
}
/** srMut: run a change, work out the logic-change / order notice and push the history. */
export function srMut(S: SrEditorState, fn: () => void, c: EdCtx, o: { warn?: boolean; order?: boolean } = {}): void {
  const bTree = srClone(S.tree), bSig = srSig(S.tree), bTxt = srExprText(S.tree, c.lang), m0 = o.warn ? srQuickEval(S, S.tree, c) : null;
  fn(); S.mn = ''; S.fp = null; S.err = '';
  const aSig = srSig(S.tree);
  if (aSig === bSig) { S.logicNote = null; S.orderNote = !!o.order; }
  else if (o.warn) { S.orderNote = false; S.logicNote = { from: bTxt, to: srExprText(S.tree, c.lang), m0, m1: srQuickEval(S, S.tree, c), prev: JSON.stringify(bTree) }; }
  else { S.logicNote = null; S.orderNote = false; }
  srPush(S);
}
export function srUndo(S: SrEditorState): void { if (S.hi <= 0) return; S.hi--; S.tree = JSON.parse(S.hs[S.hi] as string); S.logicNote = null; S.orderNote = false; S.mn = ''; S.fp = null; }
export function srRedo(S: SrEditorState): void { if (S.hi >= S.hs.length - 1) return; S.hi++; S.tree = JSON.parse(S.hs[S.hi] as string); S.logicNote = null; S.orderNote = false; S.mn = ''; S.fp = null; }

const maxc = (): EdToast => ({ key: 'sr.v.maxc', vars: { m: SR_MAXC }, danger: true });
export function srAddLeaf(S: SrEditorState, gid: string, c: EdCtx): EdOut {
  const g = srLoc(S.tree, gid); if (!g || g.n.t !== 'g') return null;
  if (srLeaves(S.tree).length >= SR_MAXC) return maxc();
  const used = new Set(srLeaves(S.tree).map((x) => x.f)), cat = srCatalog(c.d.INT), f = (cat.find((x) => !used.has(x[0])) || cat[0] || SR_FIELDS[0])![0], gn = g.n;
  srMut(S, () => { gn.kids.push(srLeafNew(f)); }, c); return null;
}
export function srAddGroup(S: SrEditorState, gid: string, c: EdCtx): EdOut {
  const g = srLoc(S.tree, gid); if (!g || g.n.t !== 'g') return null;
  if (srGroupLvl(S.tree, gid) + 1 > SR_DEPTH) return { key: 'sr.v.depth', danger: true };
  if (srLeaves(S.tree).length >= SR_MAXC) return maxc();
  const ng = srGroupNew(g.n.op === 'and' ? 'or' : 'and'); ng.kids.push(srLeafNew('aum')); const gn = g.n;
  srMut(S, () => { gn.kids.push(ng); }, c); return null;
}
export function srDupNode(S: SrEditorState, id: string, c: EdCtx): EdOut {
  const l = srLoc(S.tree, id); if (!l || !l.par) return null;
  const n = srRekey(srClone(l.n)), add = srLeaves(n).length;
  if (srLeaves(S.tree).length + add > SR_MAXC) return maxc();
  const par = l.par, i = l.i; srMut(S, () => { par.kids.splice(i + 1, 0, n); }, c); return null;
}
export function srMoveStep(S: SrEditorState, id: string, d: number, c: EdCtx): void {
  const l = srLoc(S.tree, id); if (!l || !l.par) return;
  const j = l.i + d; if (j < 0 || j >= l.par.kids.length) return;
  const a = l.par.kids, i = l.i; srMut(S, () => { [a[i], a[j]] = [a[j] as SrNode, a[i] as SrNode]; }, c, { order: true });
}
export function srCanDrop(S: SrEditorState, id: string, gid: string): boolean {
  const l = srLoc(S.tree, id), dst = srLoc(S.tree, gid);
  if (!l || !l.par || !dst || dst.n.t !== 'g') return false;
  if (l.n.t === 'g' && (l.n.id === gid || srLoc(l.n, gid))) return false;
  if (l.n.t === 'g' && srGroupLvl(S.tree, gid) + srDepth(l.n) > SR_DEPTH) return false;
  return true;
}
export function srMoveNode(S: SrEditorState, id: string, gid: string, idx: number | null, c: EdCtx): EdOut {
  if (!srCanDrop(S, id, gid)) return { key: 'sr.dnd.bad', danger: true };
  const l = srLoc(S.tree, id)!, dst = srLoc(S.tree, gid)!, same = l.par!.id === gid, dg = dst.n as SrGroup;
  srMut(S, () => {
    l.par!.kids.splice(l.i, 1);
    let i = idx == null ? dg.kids.length : idx; if (same && l.i < i) i--;
    i = Math.max(0, Math.min(i, dg.kids.length)); dg.kids.splice(i, 0, l.n);
  }, c, { warn: !same, order: same });
  return null;
}
export function srDelNode(S: SrEditorState, id: string, c: EdCtx): void { const l = srLoc(S.tree, id); if (!l || !l.par) return; const par = l.par, i = l.i; srMut(S, () => { par.kids.splice(i, 1); }, c); }
export function srSetOp(S: SrEditorState, gid: string, op: 'and' | 'or', c: EdCtx): void { const g = srLoc(S.tree, gid); if (!g || (g.n as SrGroup).op === op) return; const gn = g.n as SrGroup; srMut(S, () => { gn.op = op; }, c, { warn: true }); }
export function srSetField(S: SrEditorState, nid: string, f: string, c: EdCtx): void {
  const l = srLoc(S.tree, nid); if (!l || !srFld(f)) return;
  srMut(S, () => {
    const cc = l.n as any, k = srFld(f)!; cc.f = f; if (!(SR_OPS[k[1]] as readonly string[]).includes(cc.op)) cc.op = SR_OPS[k[1]][0]; cc.v = k[1] === 'bool' ? 'true' : ''; cc.v2 = '';
    if (cc.ref && (k[1] !== 'num' || srKind(cc.ref.f) !== srKind(f) || cc.ref.f === f)) delete cc.ref;   // rule FT-05: a reference of another kind (or to itself) does not survive a change of the field
  }, c); S.focus = nid;
}
/** Rule FT-04: negates a group, or takes the negation off. The logic changes, so the notice of the change is made like for a change of AND / OR. */
export function srToggleNot(S: SrEditorState, gid: string, c: EdCtx): void {
  const g = srLoc(S.tree, gid); if (!g || g.n.t !== 'g') return; const gn = g.n;
  srMut(S, () => { if (gn.not) delete gn.not; else gn.not = true; }, c, { warn: true });
}
/** Rule FT-05: the value of a numeric condition becomes a reference to another numeric field of the same kind (the first one the catalogue offers), or goes back to a value. */
export function srSetRefMode(S: SrEditorState, nid: string, on: boolean, c: EdCtx, derived = false): void {
  const l = srLoc(S.tree, nid); if (!l || l.n.t !== 'c') return; const cc = l.n;
  if (on === !!cc.ref || srFld(cc.f)?.[1] !== 'num') return;
  const other = srCatalog(c.d.INT, undefined, derived).find((x) => x[1] === 'num' && x[0] !== cc.f && srKind(x[0]) === srKind(cc.f));
  if (on && !other) return;
  srMut(S, () => { if (on) { cc.ref = { f: (other as { 0: string })[0], k: '' }; cc.v = ''; cc.v2 = ''; if (cc.op === 'btw') cc.op = 'gte'; } else { delete cc.ref; cc.v = ''; cc.v2 = ''; } }, c, { warn: true });
  S.focus = nid;
}
export function srSetRef(S: SrEditorState, nid: string, f: string, c: EdCtx): void {
  const l = srLoc(S.tree, nid); if (!l || l.n.t !== 'c' || !l.n.ref || !srFld(f)) return; const cc = l.n, k = cc.ref!.k;
  srMut(S, () => { cc.ref = { f, k }; }, c, { warn: true }); S.focus = nid;
}
