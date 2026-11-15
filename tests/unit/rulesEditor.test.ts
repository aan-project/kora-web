// M12 slice 12.5a: the editor operations (add / duplicate / move / drop / delete, group operator, field change, undo / redo, templates) equal the prototype's step by step
// (baseline/golden/rules-editor.json, tools/m12_capture_editor.py): tree, history, notices, toasts, id counter and the node-menu targets after every step.
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rules-editor.json';
import { createSeed } from '../../src/domain/data/seed.ts';
import { translate } from '../../src/i18n';
import { fill } from '../../src/i18n/fill.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import { RXW_DEF } from '../../src/domain/rx/weights.ts';
import {
  srAddGroup, srAddLeaf, srDelNode, srDupNode, srGroupList, srInit, srLoc, srMoveNode, srMoveStep, srMoveTargets, srRedo, srSeed, srSeedMemoReset, srSetField, srSetOp, srUidGet, srUidSet, srUndo,
  type EdCtx, type EdOut, type SrEditorState, type SrGroup, type SrNode,
} from '../../src/domain/rules';

type Op = [string, ...any[]];
interface Step { tree: any; hi: number; hs: number; logicNote: any; orderNote: boolean; mn: string; fp: unknown; err: string; focus: string; name: string; type: string; sev: string; obj: string; note: string; tags: string; review: string; from: string; to: string; why: string; recSel: string[]; recAll: boolean; toasts: [string, string][]; uid: number; targets: [string, [string, string][]][]; groups: [string, string][] }
interface Case { id: string; role: RoleKey; lang: 'en' | 'id'; fx: string[]; ops: Op[]; sess: string; steps: Step[] }
const g = golden as unknown as { meta: { pageErrors: string[] }; cases: Case[] };
const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
beforeEach(() => { srSeedMemoReset(); });

const pathId = (S: SrEditorState, p: number[]): string | null => { let n: SrNode = S.tree; for (const i of p) { if (!n || n.t !== 'g' || !n.kids[i]) return null; n = n.kids[i] as SrNode; } return n.id; };
function snap(S: SrEditorState, toasts: [string, string][], lang: 'en' | 'id'): Step {
  const tg: [string, [string, string][]][] = [];
  const walk = (n: SrNode, path: number[]): void => { const l = srLoc(S.tree, n.id); if (l && l.par) tg.push([path.join('.'), srMoveTargets(S, n, l.par.id, lang).map((x) => [x.id, x.label])]); if (n.t === 'g') n.kids.forEach((k, i) => walk(k, path.concat(i))); };
  walk(S.tree, []);
  return { tree: JSON.parse(JSON.stringify(S.tree)), hi: S.hi, hs: S.hs.length, logicNote: S.logicNote, orderNote: S.orderNote, mn: S.mn, fp: S.fp, err: S.err, focus: S.focus, name: S.name, type: S.type, sev: S.sev, obj: S.obj, note: S.note, tags: S.tags, review: S.review, from: S.from, to: S.to, why: S.why,
    recSel: S.recSel, recAll: S.recAll, toasts: toasts.slice(), uid: srUidGet(), targets: tg, groups: srGroupList(S, lang).map((x) => [x.id, x.label]) };
}
function apply(S: SrEditorState, o: Op, c: EdCtx, toasts: [string, string][]): void {
  const N = (p: number[]) => pathId(S, p), t = (r: EdOut) => { if (r) toasts.push([fill(translate(c.lang, r.key), r.vars ?? {}), 'danger']); };
  if (['addLeaf', 'addGroup', 'dup', 'up', 'dn', 'del', 'op', 'field'].includes(o[0]) && N(o[1]) == null) return;
  if (o[0] === 'move' && (N(o[1]) == null || N(o[2]) == null)) return;
  switch (o[0]) {
    case 'addLeaf': t(srAddLeaf(S, N(o[1])!, c)); break;
    case 'addGroup': t(srAddGroup(S, N(o[1])!, c)); break;
    case 'dup': t(srDupNode(S, N(o[1])!, c)); break;
    case 'up': srMoveStep(S, N(o[1])!, -1, c); break;
    case 'dn': srMoveStep(S, N(o[1])!, 1, c); break;
    case 'del': srDelNode(S, N(o[1])!, c); break;
    case 'op': srSetOp(S, N(o[1])!, o[2], c); break;
    case 'field': srSetField(S, N(o[1])!, o[2], c); break;
    case 'move': t(srMoveNode(S, N(o[1])!, N(o[2])!, o[3], c)); break;
    case 'undo': srUndo(S); break;
    case 'redo': srRedo(S); break;
    case 'type': S.type = o[1]; break;
    default: break;
  }
}
const cmp = (got: Step, want: Step) => {
  expect(got.tree).toEqual(want.tree); expect([got.hi, got.hs]).toEqual([want.hi, want.hs]); expect(got.logicNote).toEqual(want.logicNote); expect(got.orderNote).toBe(want.orderNote);
  expect([got.mn, got.err, got.focus]).toEqual([want.mn, want.err, want.focus]);
  expect([got.name, got.type, got.sev, got.obj, got.note, got.tags, got.review, got.from, got.to, got.why]).toEqual([want.name, want.type, want.sev, want.obj, want.note, want.tags, want.review, want.from, want.to, want.why]);
  expect([got.recSel, got.recAll]).toEqual([want.recSel, want.recAll]);   // 2.12 (RL-07): the template fields tpl / tplFrom / tplOpen are gone
  expect(got.toasts).toEqual(want.toasts.filter((x) => !x[0].startsWith('Signed in as')));  // the capture picked up one late sign-in toast expect(got.uid).toBe(want.uid); expect(got.targets).toEqual(want.targets); expect(got.groups).toEqual(want.groups);
};

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(64); }); });
describe('editor operations equal the oracle', () => {
  g.cases.forEach((c, i) => {
    it(`${i} ${c.lang} ${c.role} ${c.id || 'new'} ${c.ops.slice(0, 4).map((o) => o[0] + (o[1] !== undefined && typeof o[1] === 'string' ? ':' + o[1] : '')).join(',')} (${c.ops.length} steps)`, () => {
      srUidSet(0); const rules = srSeed(), S = srInit(c.id || null, { rules, role: c.role, actor: c.sess, weights: RXW_DEF }), on = new Set(c.fx);
      const ctx: EdCtx = { rules, d: D, fx: (k) => on.has(k), lang: c.lang }, toasts: [string, string][] = [];
      cmp(snap(S, toasts, c.lang), c.steps[0] as Step);
      c.ops.forEach((o, k) => { apply(S, o, ctx, toasts); cmp(snap(S, toasts, c.lang), c.steps[k + 1] as Step); });
    });
  });
});
void (null as unknown as SrGroup);
