// Signal rules, the editor operations of the evaluation per entity (rules UI-02 to UI-04, owner decision 2026-10-29, P6c stage 3): the scope, the conditions on the instance, the relation blocks and the group "Any of".
// Pure: they change the draft (`SrEditorState`) they are given. The conditions are the ones of the model (`SrLeaf`); the validation is `srErr`, nothing is checked here.
import { ENT_RELS, entFields, entFld, isScopeKind, relDef } from '../features/scope.ts';
import { SR_MAXA, SR_MAXB, SR_OPS, srGroupNew, srLeafNew, srUid, srTy, type SrBranch, type SrGroup, type SrLeaf, type SrRelBlock, type SrScope } from './model.ts';
import type { SrEditorState } from './form.ts';

/** Where a condition is: the scope, a relation block, or a branch of the group "Any of". */
export type SrTg = { w: 'scope' } | { w: 'block' | 'any'; id: string };
type D = Pick<SrEditorState, 'scope' | 'relationBlocks' | 'anyOf'>;
/** The tree a target holds and the kind of entity its conditions are about (`null`: the customer). */
export function srTgInfo(S: D, tg: SrTg): { tree: SrGroup; kind: string | null } | null {
  const sc = S.scope; if (!sc) return null;
  if (tg.w === 'scope') return { tree: sc.tree, kind: sc.kind };
  if (tg.w === 'block') { const b = (S.relationBlocks ?? []).find((x) => x.id === tg.id); const d = b ? relDef(sc.kind, b.rel) : undefined; return b ? { tree: b.tree, kind: d ? d.to : null } : null; }
  const a = (S.anyOf ?? []).find((x) => x.id === tg.id); if (!a) return null;
  if (a.lv === 'customer') return { tree: a.tree, kind: null };
  if (a.lv === 'scope') return { tree: a.tree, kind: sc.kind };
  const d = relDef(sc.kind, a.rel ?? ''); return { tree: a.tree, kind: d ? d.to : null };
}
/** The operators the interface offers for a field: those of its type, without the list ("is one of"). */
export const srOpsFor = (kind: string | null, f: string): readonly string[] => { const ty = kind ? entFld(kind, f)?.ty ?? 'num' : srTy(f); return SR_OPS[ty].filter((o) => o !== 'in'); };
/** A new condition on a kind of entity (the first field of the kind) or on the customer (the first field of the catalogue). */
export function srEntLeafNew(kind: string | null): SrLeaf {
  if (!kind) return srLeafNew('idle_days');
  const f = entFields(kind as never)[0]; if (!f) return { t: 'c', id: srUid('c'), f: '', op: 'is', v: '', v2: '' };
  return reset({ t: 'c', id: srUid('c'), f: f.id, op: '', v: '', v2: '' }, kind);
}
function reset(c: SrLeaf, kind: string | null): SrLeaf {
  const ty = kind ? entFld(kind, c.f)?.ty ?? 'num' : srTy(c.f), vals = kind ? entFld(kind, c.f)?.values : undefined;
  c.op = srOpsFor(kind, c.f)[0] as string; c.v = ty === 'bool' ? 'true' : ty === 'enum' ? (vals ? (vals[0] as string) : '') : ''; c.v2 = ''; delete c.ref; return c;
}

/** Choosing the kind of the scope: '' = a customer rule (the scope, the blocks and the branches go); another kind clears what depended on the old one (rule UI-02). */
export function srSetScopeKind(S: D, kind: string): void {
  if (!kind || !isScopeKind(kind)) { delete S.scope; delete S.relationBlocks; delete S.anyOf; return; }
  if (S.scope && S.scope.kind === kind) return;
  S.scope = { kind, tree: srGroupNew('and') }; delete S.relationBlocks;
  if (S.anyOf) { S.anyOf = S.anyOf.filter((a) => a.lv === 'customer'); if (!S.anyOf.length) delete S.anyOf; }   // a customer branch does not depend on the kind
}
export function srEntAddLeaf(S: D, tg: SrTg): void { const i = srTgInfo(S, tg); if (i) i.tree.kids.push(srEntLeafNew(i.kind)); }
export function srEntDelLeaf(S: D, tg: SrTg, id: string): void { const i = srTgInfo(S, tg); if (i) i.tree.kids = i.tree.kids.filter((k) => k.id !== id); }
const leafOf = (S: D, tg: SrTg, id: string): { c: SrLeaf; kind: string | null } | null => { const i = srTgInfo(S, tg), c = i?.tree.kids.find((k): k is SrLeaf => k.t === 'c' && k.id === id); return i && c ? { c, kind: i.kind } : null; };
export function srEntSetField(S: D, tg: SrTg, id: string, f: string): void { const l = leafOf(S, tg, id); if (!l || l.c.f === f) return; l.c.f = f; reset(l.c, l.kind); }
export function srEntSetOp(S: D, tg: SrTg, id: string, op: string): void { const l = leafOf(S, tg, id); if (!l) return; l.c.op = op; if (op !== 'btw') l.c.v2 = ''; }
export function srEntSetVal(S: D, tg: SrTg, id: string, key: 'v' | 'v2', v: string): void { const l = leafOf(S, tg, id); if (l) l.c[key] = v; }
export function srEntSetGroupOp(S: D, tg: SrTg, op: 'and' | 'or'): void { const i = srTgInfo(S, tg); if (i) i.tree.op = op; }
/** The value of a condition of a customer branch becomes another numeric field times a multiplier, or a value again (rule FT-05, the same as in the main tree). */
export function srEntSetRef(S: D, tg: SrTg, id: string, ref: { f: string; k: string } | null): void {
  const l = leafOf(S, tg, id); if (!l) return;
  if (ref) { l.c.ref = ref; l.c.v = ''; l.c.v2 = ''; if (l.c.op === 'btw') l.c.op = 'gte'; } else { delete l.c.ref; l.c.v = ''; l.c.v2 = ''; }
}

/** The relations of the kind of the scope, in the order of the model. */
export const srRelsOf = (kind: string): string[] => (isScopeKind(kind) ? Object.keys(ENT_RELS[kind]) : []);
export function srBlockAdd(S: D): void {
  const sc = S.scope; if (!sc) return; const bl = S.relationBlocks ?? [], rel = srRelsOf(sc.kind)[0]; if (!rel || bl.length >= SR_MAXB) return;
  const to = relDef(sc.kind, rel)?.to ?? null, g = srGroupNew('and'); g.kids.push(srEntLeafNew(to)); S.relationBlocks = [...bl, { id: srUid('b'), rel, tree: g } as SrRelBlock];
}
export function srBlockRel(S: D, id: string, rel: string): void {
  const sc = S.scope, b = (S.relationBlocks ?? []).find((x) => x.id === id); if (!sc || !b || b.rel === rel || !relDef(sc.kind, rel)) return;
  b.rel = rel; b.tree = srGroupNew('and'); b.tree.kids.push(srEntLeafNew(relDef(sc.kind, rel)?.to ?? null));   // the conditions were about the old kind of record
}
export function srBlockDel(S: D, id: string): void { const r = (S.relationBlocks ?? []).filter((x) => x.id !== id); if (r.length) S.relationBlocks = r; else delete S.relationBlocks; }

export function srAnyAdd(S: D): void {
  if (!S.scope) return; const an = S.anyOf ?? []; if (an.length >= SR_MAXA) return;
  const g = srGroupNew('and'); g.kids.push(srEntLeafNew(null)); S.anyOf = [...an, { id: srUid('a'), lv: 'customer', tree: g } as SrBranch];
}
export function srAnyLv(S: D, id: string, lv: string, rel?: string): void {
  const sc = S.scope, a = (S.anyOf ?? []).find((x) => x.id === id); if (!sc || !a) return;
  const r = lv === 'block' ? rel || srRelsOf(sc.kind)[0] : undefined; if (lv === 'block' && !r) return;
  if (a.lv === lv && (a.rel ?? undefined) === r) return;
  a.lv = lv; if (r) a.rel = r; else delete a.rel;
  const kind = lv === 'customer' ? null : lv === 'scope' ? sc.kind : relDef(sc.kind, r as string)?.to ?? null;
  a.tree = srGroupNew('and'); a.tree.kids.push(srEntLeafNew(kind));
}
export function srAnyDel(S: D, id: string): void { const r = (S.anyOf ?? []).filter((x) => x.id !== id); if (r.length) S.anyOf = r; else delete S.anyOf; }
export type { SrScope };
