// The `rules/new` and `rules/:id/edit` routes (prototype srRoute() for edit + srHead() + srEditPage() with the srClick / srChange / srInput handlers of the builder and the form, srGoFx, the node menu and the four context drawers).
// The draft (ui.srd) and the save / result commands live in the RulesProvider; the page keeps what only it needs: the node menu, the step direction, the open drawer and the dismissed tips.
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import {
  RC_MAX, SR_CAND, SR_ENUM, SR_STEP_OF, loadTips, srAddGroup, srAddLeaf, srBillion, srDelNode, srDupNode, srFindings, srForm, srKind, srLeaves, srLoc, srCanDrop, srMoveNode, srMoveStep, srMut, srPush, srRedo, srSetField, srSetOp, srSetRef, srSetRefMode, srToggleNot,
  srAnyAdd, srAnyDel, srAnyLv, srBlockAdd, srBlockDel, srBlockRel, srEntAddLeaf, srEntDelLeaf, srEntSetField, srEntSetGroupOp, srEntSetOp, srEntSetRef, srEntSetVal, srSetScopeKind, srTy, srUndo, type EdCtx, type EdOut, type SrEditorState, type SrListCtx,
} from '../../domain/rules';
import { ftPackOn } from '../../domain/features/index.ts';
import { fill } from '../../i18n/fill.ts';
import { RuleEditorHead, RuleEditorView, SrNodePop, type RuleEditorActions } from './RuleEditorView';
import { SrActDrawer, SrDsDrawer, SrRdDrawer, SrTipDrawer } from './RuleEditorDrawers';
import { useSrDnd, type SrDndApi } from './useSrDnd';
import { useRulesOptional } from './RulesProvider';
import { goBack } from '../../app/routing/navHistory';
import { FREEZE_DEFAULT, FREEZE_KEYS } from '../../domain/freeze/freeze.ts';

/** srGoFx: smooth jump to a field with a brief highlight; respects reduced motion. */
function goFx(n: Element | null): void {
  if (!n) return;
  const rm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = (n.hasAttribute('data-nid') ? n : n.closest('.fld') || n.closest('.card') || n) as HTMLElement;
  T.scrollIntoView?.({ behavior: rm ? 'auto' : 'smooth', block: 'center' });
  const i = (n.matches('input,select,textarea,button') ? n : n.querySelector('input,select,.sbfb')) as HTMLElement | null;
  if (i) try { i.focus({ preventScroll: true }); } catch { /* not focusable */ }
  if (rm) return;
  T.classList.remove('sbflash'); void T.offsetWidth; T.classList.add('sbflash');
  T.addEventListener('animationend', () => T.classList.remove('sbflash'), { once: true });
}

export function RuleEditorPage({ id }: { id: string }) {
  const { t } = usePrefs(), { role } = useSession(), { toast } = useToast(), R = useRulesOptional();
  const [menu, setMenu] = useState<{ id: string; top: number; left: number; trigger: HTMLElement } | null>(null), [dir, setDir] = useState<string | null>(null), [drawer, setDrawer] = useState<{ id: string; back?: string } | null>(null), [hidden] = useState(() => loadTips());
  const moved = useRef(false), step = R?.draft?.step ?? 0;
  useEffect(() => { R?.ensureDraft(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps -- once per route; later renders must not re-create the draft
  useEffect(() => { if (!moved.current) return; moved.current = false; window.scrollTo?.(0, 0); (document.querySelector('#srstp [aria-current="step"]') as HTMLElement | null)?.focus(); }, [step]);
  const dnd = useRef<SrDndApi>({ canDrop: () => false, move: () => undefined, step: () => undefined });
  useSrDnd({ canDrop: (a, b) => dnd.current.canDrop(a, b), move: (a, g, i) => dnd.current.move(a, g, i), step: (a, d) => dnd.current.step(a, d) }, true);
  const back = () => { if (R) R.backEditor(); else goBack(id ? '#/rules/' + id : '#/rules'); };   // rule BK-01: unsaved changes first, then the screen the person came from, else the parent
  if (!R) return null;
  const S = R.draft, c = R.ctx();   // an address with an id that is not a rule shows the gone state (the prototype opens an empty new-rule form under that title, OQ-M12-4)
  if (!S) return <RuleEditorHead role={role} id={id} onBack={back} />;
  const ctx: SrListCtx = { rules: R.rules, role, actor: c.actor, fx: c.fx, d: c.d, lang: c.lang }, deny = R.denyOn('signal-rule');
  const msg = (o: NonNullable<EdOut>) => fill(t(o.key), o.vars as Record<string, string | number>);
  /** An editor operation: closes the node menu and the step animation, runs on the draft, shows the refusal toast if there is one. */
  const ed = (fn: (S: SrEditorState, ec: EdCtx) => EdOut | void) => {
    setMenu(null); setDir(null);
    const box: { out?: EdOut | void } = {};
    R.mutate((s) => { box.out = fn(s, R.ec()); });
    if (box.out) toast(msg(box.out), 'danger');
  };
  const plain = (fn: (S: SrEditorState) => void) => { setDir(null); R.mutate(fn); };
  const A: RuleEditorActions = {
    onBack: back,
    onStep: (i) => { const ns = Math.min(Math.max(+i || 0, 0), 4), old = S.step || 0; setMenu(null); if (ns !== old) { setDir(ns > old ? 'f' : 'b'); moved.current = true; } R.mutate((s) => { s.step = ns; s.maxStep = Math.max(s.maxStep || 0, ns); }); },
    onUndo: () => ed((s) => { srUndo(s); }), onRedo: () => ed((s) => { srRedo(s); }),
    onSumToggle: () => plain((s) => { (s as any).sumOpen = !(s as any).sumOpen; }), onLogicDismiss: () => plain((s) => { s.logicNote = null; s.orderNote = false; }),
    onAddLeaf: (gid) => ed((s, e) => srAddLeaf(s, gid, e)), onAddGroup: (gid) => ed((s, e) => srAddGroup(s, gid, e)), onOp: (gid, op) => ed((s, e) => { srSetOp(s, gid, op, e); }),
    onMenu: (nid: string, e: MouseEvent<HTMLElement>) => {
      const l = srLoc(S.tree, nid); if (!l) return;
      if (menu && menu.id === nid) setMenu(null);
      else {
        const r = e.currentTarget.getBoundingClientRect();   // the menu fits itself to the viewport when it opens (useActionMenu)
        setMenu({ id: nid, top: r.bottom + 4, left: r.left, trigger: e.currentTarget });
      }
      setDir(null); R.mutate((s) => { s.fp = null; });
    },
    onFieldOpen: (nid) => { setMenu(null); plain((s) => { const fp = s.fp as { id: string } | null; s.fp = fp && fp.id === nid ? null : { id: nid, q: '', kind: '' }; s.mn = ''; s.focus = nid; }); setTimeout(() => document.getElementById('sbfp-q')?.focus(), 0); },
    onFieldPick: (nid, f) => ed((s, e) => { s.focus = nid; srSetField(s, nid, f, e); }),
    onFieldQuery: (q) => plain((s) => { if (s.fp) (s.fp as { q: string }).q = q; }), onFieldKind: (k) => plain((s) => { if (s.fp) (s.fp as { kind: string }).kind = k; }),
    onFieldClear: () => plain((s) => { if (s.fp) { (s.fp as { q: string; kind: string }).q = ''; (s.fp as { q: string; kind: string }).kind = ''; } }),
    onCond: (nid, key, value) => ed((s, e) => {
      const l = srLoc(s.tree, nid); if (!l || l.n.t !== 'c') return; const n = l.n;
      srMut(s, () => {
        if (key === 'op') { const was = n.op; n.op = value; if (n.f && srTy(n.f) === 'enum') { if (n.op === 'in' && was !== 'in') n.v = n.v ? String(n.v) : ''; if (n.op !== 'in' && was === 'in') n.v = String(n.v).split('|')[0] || ''; } if (n.op !== 'btw') n.v2 = ''; } else n.v = value;
      }, e); s.focus = nid;
    }),
    onVal: (nid, key, raw) => plain((s) => {
      const l = srLoc(s.tree, nid); if (!l || l.n.t !== 'c') return;
      if (srKind(l.n.f) === 'cur') l.n[key] = srBillion(raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15)); else l.n[key] = raw;
      s.focus = nid;
    }),
    onValCommit: (nid) => plain((s) => { srPush(s); s.focus = nid; }),
    onIn: (nid, v) => ed((s, e) => {
      const l = srLoc(s.tree, nid); if (!l || l.n.t !== 'c') return; const n = l.n, cur = String(n.v).split('|').filter(Boolean), i = cur.indexOf(v);
      if (i >= 0) cur.splice(i, 1); else cur.push(v);
      srMut(s, () => { n.v = (SR_ENUM[n.f] as readonly string[]).filter((x) => cur.includes(x)).join('|'); }, e, { warn: false }); s.focus = n.id;
    }),
    onGoto: ({ at, fk, dr }) => {
      const old = S.step || 0; let ns = old;
      if (at) ns = 1; else if (fk && fk in SR_STEP_OF) ns = SR_STEP_OF[fk] as number;
      if (ns !== old) { setDir(ns > old ? 'f' : 'b'); moved.current = true; }
      if (dr) { R.mutate((s) => { s.step = ns; }); setDrawer({ id: dr }); return; }
      R.mutate((s) => { s.step = ns; if (at) s.focus = at; });
      const q = at ? `[data-nid="${at}"]` : fk ? ({ recs: '.srl .chk input, .sec > .chk input', w: '.tw input[type=number]' } as Record<string, string>)[fk] || '#srd-' + fk : '';
      if (q) requestAnimationFrame(() => requestAnimationFrame(() => goFx(document.querySelector(q))));
    },
    onDrawer: (d) => { setMenu(null); setDrawer({ id: d }); },
    onForm: (k, v) => plain((s) => { if (k === 'type') { s.type = v; s.recSel = (SR_CAND[v] as readonly string[]).slice(); s.recAll = true; } else (s as any)[k] = v; }),
    onRec: (k) => plain((s) => { const i = s.recSel.indexOf(k); if (i < 0) s.recSel.push(k); else s.recSel.splice(i, 1); }),
    onRecAll: () => plain((s) => { s.recAll = !s.recAll; if (!s.recAll && !s.recSel.length) s.recSel = (SR_CAND[s.type] as readonly string[]).slice(); }),
    onQpOn: () => plain((s) => { s.qpOn = !s.qpOn; }), onQp: (k, v) => plain((s) => { s.qpv[k] = v; }), onQpReset: () => plain((s) => { s.qpv = Object.fromEntries(FREEZE_KEYS.map((k) => [k, String(FREEZE_DEFAULT[k])])); }),
    onWon: () => plain((s) => { s.wOn = !s.wOn; if (s.wOn && !Object.keys(R.weights).every((k) => s.wv[k] != null)) s.wv = { ...(R.weights as unknown as Record<string, number>) }; }),
    onWReset: () => plain((s) => { s.wv = { ...(R.weights as unknown as Record<string, number>) }; }), onW: (k, v) => plain((s) => { s.wv[k] = v; }),
    rc: {
      cat: c.fx('rcnocat') ? null : c.cat ?? null,
      onDrop: () => plain((s) => { delete s.rc; }),
      onItemSave: (i, item) => plain((s) => { if (!s.rc) s.rc = { items: [] }; if (i == null) { if (s.rc.items.length < RC_MAX) s.rc.items.push(item); } else if (s.rc.items[i]) s.rc.items[i] = item; }),
      onItemRemove: (i) => plain((s) => { if (s.rc) s.rc.items.splice(i, 1); }),
    },
    sc: {   // rules UI-02 to UI-04: the evaluation per entity; they change the draft only (saved with it, like the rest of the content)
      onKind: (k) => plain((s) => { srSetScopeKind(s, k); }), onAdd: (tg) => plain((s) => { srEntAddLeaf(s, tg); }), onDel: (tg, id) => plain((s) => { srEntDelLeaf(s, tg, id); }),
      onField: (tg, id, f) => plain((s) => { srEntSetField(s, tg, id, f); }), onOp: (tg, id, op) => plain((s) => { srEntSetOp(s, tg, id, op); }), onVal: (tg, id, key, raw) => plain((s) => { srEntSetVal(s, tg, id, key, raw); }),
      onGroupOp: (tg, op) => plain((s) => { srEntSetGroupOp(s, tg, op); }), onRef: (tg, id, ref) => plain((s) => { srEntSetRef(s, tg, id, ref); }),
      onBlockAdd: () => plain((s) => { srBlockAdd(s); }), onBlockRel: (id, rel) => plain((s) => { srBlockRel(s, id, rel); }), onBlockDel: (id) => plain((s) => { srBlockDel(s, id); }),
      onAnyAdd: () => plain((s) => { srAnyAdd(s); }), onAnyLv: (id, lv, rel) => plain((s) => { srAnyLv(s, id, lv, rel); }), onAnyDel: (id) => plain((s) => { srAnyDel(s, id); }),
    },
    onNot: (gid) => ed((s, e) => { srToggleNot(s, gid, e); }),
    onRefMode: (nid, on) => ed((s, e) => { srSetRefMode(s, nid, on, e, ftPackOn()); }), onRefPick: (nid, f) => ed((s, e) => { srSetRef(s, nid, f, e); }),
    onRefK: (nid, raw) => plain((s) => { const l = srLoc(s.tree, nid); if (l && l.n.t === 'c' && l.n.ref) { l.n.ref.k = raw.replace(/[^\d.]/g, '').slice(0, 12); s.focus = nid; } }),
    onViewResult: () => { setMenu(null); R.openResultForm(); }, onSave: () => R.saveForm('save'), onSubmit: () => R.saveForm('submit'), onPublish: () => R.saveForm('publish'), 
    onRetry: () => { plain((s) => { s.err = ''; }); R.retryScreen('signal-rule'); }, onReload: () => R.reloadDraft(),
  };
  const menuAct = (act: string, nid: string, to?: string) => {
    const l = srLoc(S.tree, nid);
    if (act === 'srdeln' && l && l.n.t === 'g' && l.n.kids.length) { setMenu(null); R.mutate((s) => { s.mn = ''; }); R.ask('delgrp', nid, { c: srLeaves(l.n).length }); return; }
    ed((s, e) => {
      if (act === 'srdupn') return srDupNode(s, nid, e);
      if (act === 'srnot') { srToggleNot(s, nid, e); return; }
      if (act === 'srup') srMoveStep(s, nid, -1, e); else if (act === 'srdn') srMoveStep(s, nid, 1, e);
      else if (act === 'srmv') { if (srLoc(s.tree, nid) && to) return srMoveNode(s, nid, to, null, e); } else if (act === 'srdeln') srDelNode(s, nid, e);
    });
  };
  dnd.current = { canDrop: (a, b) => srCanDrop(S, a, b), move: (a, g, i) => ed((s, e) => srMoveNode(s, a, g, i, e)), step: (a, d) => ed((s, e) => { srMoveStep(s, a, d, e); }) };
  const ex = S.id ? R.rules.find((x) => x.id === S.id) ?? null : null;
  const F = drawer ? srFindings(srForm(S as never), S.id, undefined, { rules: R.rules, d: c.d, fx: c.fx, lang: c.lang, cat: c.cat }) : null;
  return (
    <>
      <RuleEditorHead role={role} id={id} onBack={back} />
      <RuleEditorView ctx={ctx} S={id && !S.id ? ({ ...S, id } as SrEditorState) : S} weights={R.weights} hidden={hidden} stDir={dir} deny={deny} menuId={menu?.id} A={A} />
      {menu ? <SrNodePop key={menu.id} S={S} m={menu} A={{ onMenuAct: menuAct, onMenuClose: () => setMenu(null) }} /> : null}
      {drawer && F ? (
        drawer.id === 'srrd' ? <SrRdDrawer S={S} F={F} onOpenSources={() => setDrawer({ id: 'srds', back: 'srrd' })} onClose={() => setDrawer(null)} />
        : drawer.id === 'srds' ? <SrDsDrawer S={S} F={F} onBack={() => setDrawer({ id: 'srrd' })} onClose={() => setDrawer(null)} />
        : drawer.id === 'srtp' ? <SrTipDrawer S={S} F={F} hidden={hidden} onClose={() => setDrawer(null)} />
        : <SrActDrawer ex={ex} onClose={() => setDrawer(null)} />) : null}
    </>);
}
