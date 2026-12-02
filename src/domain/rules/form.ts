// Signal rules, editor form state (prototype srInit): the form is built from a stored rule, its open revision, or an empty rule.
import type { RoleKey } from '../roles/roles.ts';
import type { RxWeights } from '../rx/weights.ts';
import { SR_CAND, srClone, srGroupNew, srLeafNew, type SrRule } from './model.ts';
import { defaultAreas } from '../areas/areas.ts';
import { FREEZE_DEFAULT, FREEZE_KEYS } from '../freeze/freeze.ts';
import { srForm, type SrFormState } from './validate.ts';
import { srWork } from './workflow.ts';

export interface SrEditorState extends SrFormState {
  touched: boolean; full: boolean; err: string; busy: boolean; done: string; flood: boolean; conflict: boolean; hs: string[]; hi: number; base: string; note2: string; logicNote: unknown; orderNote: boolean; mn: string;
  fp: unknown; ctx: { tips: boolean; act: boolean; int: boolean; chk: boolean }; focus: string; tipsAll: boolean; rdy: boolean; step?: number; dupOf?: string; maxStep?: number;
}
/** The editor state for `id` (a rule) or a new rule when `id` is empty. `weights` are the master scoring weights. */
export function srInit(id: string | null, c: { rules: readonly SrRule[]; role: RoleKey; actor: string; weights: RxWeights }): SrEditorState {
  const r = id ? c.rules.find((x) => x.id === id) ?? null : null, w = r ? srWork(r) : null, src = w && w !== r ? w : r;
  const b: any = r ? srClone(src) : { id: '', name: '', type: 'investment', status: 'draft', ver: 0, tree: Object.assign(srGroupNew('and'), { kids: [] }), sev: 'medium', why: '', from: '', to: '', g: { cool: 30, stale: 2, cap: 10 }, w: null, recs: null, miss: 'ne', obj: '', tags: [], review: '', note: '', rej: '', hist: [], owner: c.actor, ownerRole: c.role };
  if (!r) b.tree.kids = [srLeafNew('idle_days')];
  const S: any = {
    id: r ? r.id : '', status: w ? w.status : 'draft', ver: r ? r.ver : 0, newRev: !!(r && !w && ['active', 'paused'].includes(r.status)), owner: r ? (w ? w.owner : r.owner) : b.owner, ownerRole: r ? (w ? w.ownerRole : r.ownerRole) : b.ownerRole,
    name: b.name, type: b.type, tree: b.tree, sev: b.sev, why: b.why, from: b.from, to: b.to, cool: String(b.g.cool), stale: String(b.g.stale), cap: String(b.g.cap), qpOn: !!(b.g.qp && Object.keys(b.g.qp).length), qpv: Object.fromEntries(FREEZE_KEYS.map((k) => [k, String(b.g.qp?.[k] ?? FREEZE_DEFAULT[k])])), miss: b.miss || 'ne', obj: b.obj || '', tags: (b.tags || []).join(', '), review: b.review || '',
    wOn: !!b.w, wv: b.w ? Object.assign({}, b.w) : Object.assign({}, c.weights), recAll: !b.recs, recSel: b.recs ? b.recs.slice() : (SR_CAND[b.type] as readonly string[]).slice(), note: (w ? w.note : b.note) || '', rej: (w ? w.rej : b.rej) || '', hist: r ? r.hist : [],
    touched: false, full: false, err: '', busy: false, done: '', flood: false, conflict: false,
    hs: [], hi: -1, note2: '', logicNote: null, orderNote: false, mn: '', fp: null, ctx: { tips: true, act: true, int: true, chk: true }, focus: '', tipsAll: false, rdy: false,
  };
  S.areas = b.areas && b.areas.length ? [...b.areas] : (r ? ['all'] : defaultAreas(c.role, c.actor));   // rule AR-02: a new rule of an RM or a Branch Manager is in their area, of the Administrator in every area
  if (b.rc) S.rc = srClone(b.rc);
  if (b.scope) S.scope = srClone(b.scope); if (b.relationBlocks) S.relationBlocks = srClone(b.relationBlocks); if (b.anyOf) S.anyOf = srClone(b.anyOf);   // rules PE-01, PE-11
  S.hs = [JSON.stringify(S.tree)]; S.hi = 0; S.base = JSON.stringify(srForm(S));
  return S as SrEditorState;
}
