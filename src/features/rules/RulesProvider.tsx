// Signal-rules host (prototype SR state with srSave, srPublish / srReject / srToggle / srActivate / srArchive / srDiscard / srWithdraw / srRestore / srDup / srReset / srRowAct / srAsk / srCfOk). The maker-checker and its governance switches are gone (rules RL-02, RL-03).
// The rules live in `HD.rules` (shared with the recommendation engine) and change in place; every successful command is written to the browser, bumps the readers and records its activity-log entries.
// Pages call `useRulesOptional()`; the confirmation dialog lives here, above the routes. The result drawer lives here too, so the list, the detail page and the editor open the same one.
import { currentOrg } from '../../domain/org/store.ts';
import { clearLeave, emptyLeave } from '../../domain/handover/leave.ts';
import { hoRestore, hoLogs, hoRun } from '../../domain/handover/plan.ts';
import type { Handover } from '../../domain/handover/leave.ts';
import { rxPerf } from '../../domain/home/data.ts';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useFreezeOptional } from '../../app/providers/FreezeProvider';
import { freezeIn, qpFromRules } from '../../domain/freeze/freeze';
import { useToast } from '../../app/providers/ToastProvider';
import { loadUsers } from '../../domain/admin/usersState.ts';
import { createHomeData } from '../../domain/home/data.ts';
import { can, inScope, roleHas } from '../../domain/roles/access.ts';
import { runCan as runCanRole } from '../../domain/rules';
import { dfmt } from '../../lib/dateFormat';
import { rxCtx, rxRun, type RxEnv } from '../../domain/rx/engine.ts';
import type { Customer, Opportunity } from '../../domain/data/types.ts';
import { BASE_TODAY, setToday, TODAY } from '../../domain/time.ts';
import { FT_PACK_PERM, ftApplyPack, ftData, ftPackOn, ftRepo } from '../../domain/features/index.ts';
import { writeRunRaw } from '../../domain/rules/runStore.ts';
import type { RxWeights } from '../../domain/rx/weights.ts';
import {
  srPackDelete, srPackLoad, srPackRules, srScopedRules, clearRules, clearRunState, emptyRunState, PERF_DEFAULTS, PERF_TH_KEYS, perfCfgOf, perfImpact, runThSig, runThresholdsApply, runAdvance, runConfirm, runExternal, runDefaultScore, runEvents, runIgnore, runApplySim, runOverlayOf, runPerf, runPerfStep, runSimulate, runToday, loadRunState, saveRunState, dropOldCfg, saveRules, saveTips, srGone, srActivate, srArchive, srRejectApply, srApproveCheck, srApproveApply, srRejectCheck, srDiscard, srDelete, srDup, srSub, srPublishApply, srPublishCheck, srResetCheck, srResetLog, srRestore, srSeed, srSeedMemoReset,
  srToggle, srWithdraw, srActor, srCanEdit, srVisible, srInit, srSaveCheck, srSaveApply, srErr, srForm, srDirty, srJumpErr, srDelNode, SR_LV,
  type EdCtx, type PerfCfg, type PerfImpact, type PerfThresholds, type PerfView, type RunCmd, type RunCtx, type RunRecord, type RunState, type SrCtx, type SrEditorState, type SrOut, type SrRule, type SrSaveKind,
} from '../../domain/rules';
import { clearRoutes, emptyExec } from '../../domain/execution';
import { resetIssues } from '../../domain/issues';
import { clearRiskMap } from '../../domain/risk/mapping.ts';
import { resetInt, setInt, writeIntRaw, getInt, intRecovered } from '../../domain/integration/store.ts';
import { intDefault, intFail } from '../../domain/integration/status.ts';
import { useIntegration } from '../integration/useIntegration';
import { useExternal } from '../integration/useExternal';
import { isXsKey, xsPause, xsScenarioEvent, XS_PERM } from '../../domain/integration/external.ts';
import { getXs, resetXs, setXs, writeXsRaw, xsRecovered } from '../../domain/integration/externalStore.ts';
import { xsDefault } from '../../domain/integration/external.ts';
import { fill } from '../../i18n/fill.ts';
import { scOn } from '../../scenarios/model';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { nowHM } from '../../lib/dateFormat';
import { useLogOptional } from '../log/LogProvider';
import { goBack, lastDelta, undoNav } from '../../app/routing/navHistory';
import { SrResDrawer, srResBaseOf, srResNew, type SrResActions, type SrResState } from './RulesDrawers';
import { RulesConfirm, type SrConfirm } from './RulesConfirm';

/** Detail-page view state (prototype ui.srv): the last error key, a running save, the reason of a rejection. */
export interface SrView { err: string; busy: boolean; touched: boolean; reason: string }
const SRV0: SrView = { err: '', busy: false, touched: false, reason: '' };
const SCREENS = ['rules', 'signal-rule', 'signal-rule-detail'] as const;

/** The daily run for the Monitoring tab (rules RN-07 to RN-14). */
export interface RunApi { state: RunState; last: RunRecord | null; canRun: boolean; today: string; exec(k: 'run' | 'advance' | 'confirm' | 'external', ids?: readonly string[]): void }
/** The performance of the rules from outcomes (rules PM-01 to PM-13) for the Monitoring tab, the Library, the rule detail and the Ignore drawer. */
export interface PerfApi {
  /** the metrics could not be read (scenario) */ unavailable: boolean; views: PerfView[]; /** rule XS-09: the same per external mapping */ ext: PerfView[]; p0: number; cfg: PerfCfg;
  /** at least one opportunity of a run exists */ any: boolean; canIgnore: boolean; demo: number;
  simulate(): void;
  ignore(rule: string, ver: number, sig: string, note: string): 'ok' | 'note' | 'conflict' | 'denied' | 'none';
  /** the thresholds in force (the defaults until an Administrator changed them, PM-15), what a thresholds drawer saw, the preview of new values and Apply (`null`: back to the defaults) */
  th: PerfThresholds; thSig: string; preview(th: PerfThresholds | null): PerfImpact;
  applyTh(th: PerfThresholds | null, sig: string): 'ok' | 'denied' | 'conflict' | 'failed' | 'invalid' | 'nothing';
}
export interface RulesApi {
  run: RunApi; perf: PerfApi;
  /** rule XS-09: Pause (or Resume) an external mapping from the Performance card; it switches the mapping off in Kora only */
  pauseMapping(key: string, active: boolean): void;
  rules: SrRule[]; rev: number; recovered: boolean; srv: SrView; cf: SrConfirm | null;
  /** The command context for the current role / actor / language / scenarios. */
  ctx(): SrCtx;
  dismissRecovered(): void;
  setSrv(p: Partial<SrView>): void;
  /** Writes the rules to the browser and re-renders the readers. */
  save(): void;
  /** Runs a command result: denial, toast, activity-log entries, view state, navigation, confirmation. */
  handle(out: SrOut): void;
  ask(k: SrConfirm['k'], id: string, x?: Partial<SrConfirm>): void;
  /** Editor-only confirmations (template, leave, delete group, publish with flood) are answered by the editor. */
  setCfHandler(h: ((cf: SrConfirm) => boolean) | null): void;
  closeAsk(): void;
  newRule(): void;
  go(id: string, tab?: string): void;
  rowAct(a: string, id: string): void;
  publish(id: string, confirmed?: boolean): void;
  /** rule RL-02: a Branch Manager approves a proposal (never their own); an Administrator then publishes it */
  approve(id: string): void;
  /** rule RL-03: a Branch Manager rejects a proposal; the reason of the view state is required */
  reject(id: string): void;
  toggle(id: string): void; activate(id: string): void; archive(id: string): void; discard(id: string): void; withdraw(id: string): void;
  restore(id: string, v: number): void; dup(id: string): void; reset(): void;
  /** rules PK-02, PK-03, PK-09 (owner decision 2026-10-29): the switch of the goal and insurance entities and the commands of the demo pack R01-R20; the Administrator only */
  entSet(want: boolean): void; packLoad(): void; packDelete(): void;
  /** Opens the result drawer (View result). */
  openResult(id: string, rev?: boolean): void;
  /** The result on the page, not in a drawer (rule DT-10): its state, the environment and the actions for the Overview tab of the rule detail. */
  inlineResult(id: string, rev: boolean): { X: SrResState; env: RxEnv; actions: SrResActions };
  /** Detail-page view state (prototype ui.tabs.srdt / ui.srv.show / ui.srcmp). */
  detail: { tab: string; show: '' | 'live' | 'rev'; hl: number | null }; setDetailTab(v: string, hl?: number): void; setDetailShow(v: 'live' | 'rev'): void; cmp: { a: string; b: string }; setCmp(k: 'a' | 'b', v: string): void;
  /** Counts resets, so list pages can clear their table state. */
  resetN: number;
  weights: RxWeights; env(): RxEnv; inScope(rm: string): boolean; denyOn(scr: string): boolean; retryScreen(scr: string): void;
  /** The editor draft (prototype ui.srd). It lives here, above the routes, so the leave guard can keep it while a navigation is held back. */
  draft: SrEditorState | null; ensureDraft(id: string): void; reloadDraft(): void; mutate(fn: (S: SrEditorState) => void): void; ec(): EdCtx;
  saveForm(kind: SrSaveKind): void; openResultForm(): void; leaveEditor(): void; backEditor(): void;
}
const Ctx = createContext<RulesApi | null>(null);
export const useRulesOptional = (): RulesApi | null => useContext(Ctx);

/** `#/rules/new` -> { id: '' }, `#/rules/SRL-001/edit` -> { id: 'SRL-001' }, anything else -> null. */
export const parseEdit = (hash: string): { id: string } | null => {
  if (/^#\/rules\/new(?:[/?]|$)/.test(hash)) return { id: '' };
  const m = /^#\/rules\/([^/?]+)\/edit(?:[/?]|$)/.exec(hash); return m ? { id: decodeURIComponent(m[1] as string) } : null;
};
const routeKey = (): string => { const s = window.location.hash.replace(/^#\/?/, '').split('/'); return (s[0] || '') + '/' + (s[1] || '') + (s[0] === 'rules' ? '/' + (s[2] || '') : ''); };

export function RulesProvider({ children }: { children: ReactNode }) {
  const { prefs, t } = usePrefs(), lang = prefs.lang, { sess, role } = useSession(), frz = useFreezeOptional(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional(), app = useAppDataOptional();
  const fallback = useMemo(() => (app ? null : createHomeData()), [app]);
  const HD = app?.data ?? (fallback as ReturnType<typeof createHomeData>), rules = HD.rules, D = HD.seed;
  const [, bump] = useState(0), [recDone, setRecDone] = useState(false), [srv, setSrvState] = useState<SrView>(SRV0), [cf, setCf] = useState<SrConfirm | null>(null);
  const srvRef = useRef(srv), cfHandler = useRef<((cf: SrConfirm) => boolean) | null>(null), nextTab = useRef('');
  const [res, setRes] = useState<SrResState | null>(null), [resIn, setResIn] = useState<SrResState | null>(null), [detail, setDetail] = useState<{ tab: string; show: '' | 'live' | 'rev'; hl: number | null }>({ tab: '', show: '', hl: null }), [cmp, setCmpState] = useState({ a: '', b: '' }), [resetN, setResetN] = useState(0);
  const resKey = useRef(0), draftRef = useRef<SrEditorState | null>(null), leaving = useRef(false);
  srvRef.current = srv; useEffect(() => { dropOldCfg(); }, []);   // rule RL-02: the stored option "Require approval" is gone
  const active = sc?.active, act = useMemo<ReadonlySet<string>>(() => active ?? new Set<string>(), [active]);
  const fx = useCallback((k: string) => SCREENS.some((s) => scOn(act, s, k)), [act]);
  const sessName = sess?.name ?? '', INT = useIntegration(), XS = useExternal();   // rules DI-03, DI-04: the state of the sources, read by every evaluation

  const ctx = useCallback((): SrCtx => {
    const users = loadUsers();
    return { rules, role, actor: srActor(users, role, sessName), lang, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN, INT, ...(ftPackOn() ? { FT: ftData(D.CUS, TODAY), ENT: ftRepo(D.CUS, D.OPPS, INT, TODAY) } : {}) }, fx, users, tm: nowHM(), cat: HD.catalog };
  }, [rules, role, sessName, lang, D, fx, HD, INT]);
  const save = useCallback(() => { saveRules(rules); bump((n) => n + 1); app?.mutate(() => undefined); }, [rules, app]);
  const setSrv = useCallback((p: Partial<SrView>) => { const v = { ...srvRef.current, ...p }; srvRef.current = v; setSrvState(v); }, []);
  const msg = useCallback((x: { key: string; vars?: Record<string, string | number> }) => fill(t(x.key), x.vars as Record<string, string | number>), [t]);

  const handle = useCallback((out: SrOut) => {
    if (out.denied) { log?.denied(out.denied); toast(t('perm.action')); return; }
    out.logs.forEach((l) => { log?.write({ cat: l.cat, a: l.a, o: l.o, m: l.m, d: l.d, ok: l.ok, who: l.who }); });
    if (out.toast) toast(msg(out.toast), out.toast.danger ? 'danger' : undefined);
    if (out.err !== undefined || out.touched) setSrv({ ...(out.err !== undefined ? { err: out.err } : {}), ...(out.touched ? { touched: true } : {}) });
    if (out.ask) setCf({ k: out.ask.k as SrConfirm['k'], id: out.ask.id });
    if (out.ok) save(); else if (out.render) bump((n) => n + 1);
    if (out.nav) window.location.hash = out.nav;
  }, [log, toast, t, msg, setSrv, save]);

  const closeAsk = useCallback(() => setCf(null), []);
  const ask = useCallback((k: SrConfirm['k'], id: string, x?: Partial<SrConfirm>) => setCf({ k, id, ...x }), []);
  const go = useCallback((scr: string, extra?: (f: (k: string) => boolean) => string) => (sc?.api ? sc.api(scr, (f) => { if (f('srsavefail')) throw 'save'; const e = extra?.(f); if (e) throw e; return true; }) : Promise.resolve(true)), [sc]);
  const fail = useCallback((e: unknown) => setSrv({ busy: false, err: typeof e === 'string' ? e : 'save' }), [setSrv]);

  const publish = useCallback((id: string, confirmed = false) => {
    const chk = srPublishCheck(id, confirmed, ctx()); if (chk) { handle(chk); return; }
    setSrv({ busy: true, err: '' });
    go('signal-rule-detail').then(() => { setSrv({ busy: false }); handle(srPublishApply(id, ctx())); }, fail);
  }, [ctx, handle, setSrv, go, fail]);
  const approve = useCallback((id: string) => {
    const chk = srApproveCheck(id, ctx()); if (chk) { handle(chk); return; }
    setSrv({ busy: true, err: '' });
    go('signal-rule-detail').then(() => { setSrv({ busy: false }); handle(srApproveApply(id, ctx())); }, fail);
  }, [ctx, handle, setSrv, go, fail]);
  const reject = useCallback((id: string) => {
    if (srvRef.current.busy) return;
    const reason = srvRef.current.reason, chk = srRejectCheck(id, reason, ctx()); if (chk) { handle(chk); return; }
    setSrv({ touched: true, busy: true, err: '' });
    go('signal-rule-detail').then(() => { setSrv({ busy: false, reason: '', touched: false }); handle(srRejectApply(id, reason, ctx())); }, fail);
  }, [ctx, handle, setSrv, go, fail]);
  const cmd = useCallback(<A extends unknown[]>(f: (...a: [...A, SrCtx]) => SrOut) => (...a: A) => handle(f(...a, ctx())), [ctx, handle]);
  const toggle = cmd(srToggle), activate = cmd(srActivate), archive = cmd(srArchive), discard = cmd(srDiscard), del = cmd(srDelete), withdraw = cmd(srWithdraw), restore = cmd(srRestore), dup = cmd(srDup), subRule = cmd(srSub);

  const reset = useCallback(() => {
    const c = ctx(), d = srResetCheck(c); if (d) { handle(d); return; }
    clearRules(); rules.splice(0, rules.length, ...srSeed()); srSeedMemoReset();
    dropOldCfg(); saveTips(new Set()); setRecDone(true); setSrvState(SRV0); srvRef.current = SRV0; setRes(null); setDetail({ tab: '', show: '', hl: null }); setResetN((n) => n + 1);
    // rule RN-09: the runs, the opportunities they made, what expired on the way and the demo date go back to the seed
    app?.mutate((x) => { const gone = new Set(x.seed.OPPS.map((o, i) => (o.src ? i : -1)).filter((i) => i >= 0)); x.seed.ACTS.splice(0, x.seed.ACTS.length, ...x.seed.ACTS.filter((a) => !gone.has(a.oi))); x.seed.OUTS.splice(0, x.seed.OUTS.length, ...x.seed.OUTS.filter((o) => !gone.has(o.oi)));   // PM-10: the activities and outcomes of the run opportunities go with them
      const back = new Map(x.run.exp.map((e) => [e.id, e.was] as const)); x.seed.OPPS.splice(0, x.seed.OPPS.length, ...x.seed.OPPS.filter((o) => !o.src).map((o) => (back.has(o.id) ? { ...o, status: back.get(o.id) as Opportunity['status'] } : o))); x.run = emptyRunState(); });
    app?.mutate((x) => { x.seed.ACTS.splice(0, x.seed.ACTS.length, ...hoRestore(x.seed.ACTS, x.leave.items.filter((h) => h.status !== 'none' && h.status !== 'closed'))); x.leave = emptyLeave(); }); clearLeave();   // HO-05: the absences and the handovers go too
    clearRunState(); frz?.reset(); setToday(BASE_TODAY); resetInt(); resetXs();   // rules DI-08, XS-13: the sources and the external signals go back to the initial state too
    app?.mutate((x) => { x.exec = emptyExec(); }); clearRoutes(); clearRiskMap(); resetIssues();   // rules XR-06, RK-02: the execution requests, their emails and the routing go back to the first state too
    handle({ ok: true, logs: [srResetLog(c)], toast: { key: 'sr.toast.reset' } });
    if (/^#\/rules\/./.test(window.location.hash)) window.location.hash = '#/rules';
  }, [ctx, handle, rules, app]);
  const newRule = useCallback(() => { if (!can(role, 'sig.propose')) { handle({ ok: false, denied: 'sig.propose', logs: [] }); return; } window.location.hash = '#/rules/new'; }, [role, handle]);
  const goTab = useCallback((id: string, tab?: string) => {   // srGo: the next detail page opens on `tab`
    nextTab.current = tab || '';
    const to = '#/rules/' + id;
    if (window.location.hash === to) { setCf(null); setRes(null); setSrvState(SRV0); srvRef.current = SRV0; setDetail({ tab: nextTab.current, show: '', hl: null }); nextTab.current = ''; } else window.location.hash = to;
  }, []);
  const rowAct = useCallback((a: string, id: string) => {
    const c = ctx(), r = rules.find((x) => x.id === id);
    if (!r || !srVisible(r, c.role, c.actor)) { handle(srGone()); return; }
    if (a === 'srEdit' || a === 'srPropose') { if (!srCanEdit(r, c.role, c.actor)) { toast(t('perm.action')); return; } window.location.hash = '#/rules/' + id + '/edit'; return; }
    if (a === 'srReject') goTab(id, 'rv');
    else if (a === 'srApprove') approve(id);
    else if (a === 'srPublish') publish(id);
    else if (a === 'srPause' || a === 'srResume') toggle(id);
    else if (a === 'srDup') dup(id);
    else if (a === 'srSub') subRule(id);
    else if (a === 'srWithdraw') withdraw(id);
    else if (a === 'srDiscard') ask('discard', id);
    else if (a === 'srDelete') ask('delrule', id);
    else if (a === 'srArchive') ask('archive', id);
    else if (a === 'srActivate') activate(id);
  }, [ctx, rules, handle, toast, t, goTab, publish, approve, toggle, dup, subRule, withdraw, ask, activate]);

  // a route change clears the confirmation and the detail view state (prototype srRoute, keyed like ui.lastKey); a route that is not the open editor is held back while the draft has unsaved changes (srLeaveGuard)
  const lastKey = useRef(routeKey()), ctxRef = useRef(ctx); ctxRef.current = ctx;
  const newDraft = useCallback((id: string) => { const c = ctxRef.current(); return srInit(id || null, { rules, role, actor: c.actor, weights: HD.weights }); }, [rules, role, HD]);
  const newDraftRef = useRef(newDraft); newDraftRef.current = newDraft;
  useEffect(() => {
    const h = () => {
      const S = draftRef.current, tgt = parseEdit(window.location.hash);
      if (S && !S.done && !leaving.current && !(tgt && tgt.id === S.id) && srDirty(S as never)) { setCf({ k: 'leave', id: '', to: window.location.hash, d: lastDelta() }); undoNav(); return; }
      const k = routeKey();
      if (k !== lastKey.current) {
        lastKey.current = k; setCf(null); setRes(null); setSrvState(SRV0); srvRef.current = SRV0; setDetail({ tab: nextTab.current, show: '', hl: null }); nextTab.current = '';
        draftRef.current = tgt ? newDraftRef.current(tgt.id) : null; bump((n) => n + 1);
      }
    };
    const unload = (e: BeforeUnloadEvent) => { const S = draftRef.current; if (S && !S.done && srDirty(S as never)) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('hashchange', h); window.addEventListener('beforeunload', unload);
    return () => { window.removeEventListener('hashchange', h); window.removeEventListener('beforeunload', unload); };
  }, []);
  const ensureDraft = useCallback((id: string) => { if (!draftRef.current || draftRef.current.id !== id) { draftRef.current = newDraft(id); bump((n) => n + 1); } }, [newDraft]);
  const reloadDraft = useCallback(() => { const S = draftRef.current; if (S && S.id) { draftRef.current = newDraft(S.id); sc?.heal('signal-rule'); bump((n) => n + 1); } }, [newDraft, sc]);
  const mutate = useCallback((fn: (S: SrEditorState) => void) => { const S = draftRef.current; if (S) { fn(S); bump((n) => n + 1); } }, []);
  const ec = useCallback((): EdCtx => { const c = ctx(); return { rules, d: c.d, fx, lang }; }, [ctx, rules, fx, lang]);
  const leaveEditor = useCallback(() => {
    const S = draftRef.current;
    goBack(S && S.id ? '#/rules/' + S.id : '#/rules');   // rule BK-01: the screen the person came from, else the logical parent
  }, []);
  const backEditor = useCallback(() => {   // the Back icon of the editor: the unsaved-changes dialog first, then the move
    const S = draftRef.current;
    if (S && !S.done && srDirty(S as never)) { setCf({ k: 'leave', id: '' }); return; }
    leaveEditor();
  }, [leaveEditor]);
  const saveForm = useCallback((kind: SrSaveKind) => {   // srSaveForm: a synchronous check, the fake API, then the write
    const S = draftRef.current; if (!S || S.busy) return;
    const chk = srSaveCheck(kind, S as never, kind === 'publish' && !!S.flood, ctx());
    if (chk.out) { handle(chk.out); return; }
    S.touched = true; S.full = chk.full; S.err = chk.err;
    if (chk.jump !== null) S.step = chk.jump;
    if (chk.flood) S.flood = true;
    if (chk.stop) { bump((n) => n + 1); return; }
    S.busy = true; bump((n) => n + 1);
    go('signal-rule', (f) => (f('srconflict') ? 'conflict' : '')).then(() => {
      S.busy = false;
      const a = srSaveApply(kind, S as never, ctx());
      S.id = a.id; S.status = a.status; S.ver = a.ver; S.hist = a.hist; S.newRev = false; S.flood = false;
      if (kind === 'save') { S.base = JSON.stringify(srForm(S as never)); } else S.done = kind;
      handle(a.out); bump((n) => n + 1);
    }, (e) => { S.busy = false; S.err = typeof e === 'string' ? e : 'save'; bump((n) => n + 1); });
  }, [ctx, handle, go]);

  /** Rule EN-06 through the interface: `applyEntPack` with the permission of the role, its audit entry and a toast. */
  const doEnt = useCallback((want: boolean): boolean => {
    const c = ctx(), r = ftApplyPack(want, { allowed: roleHas(role, FT_PACK_PERM), write: (a) => { log?.write(a); }, denied: () => { log?.denied(FT_PACK_PERM); toast(t('perm.action')); }, who: c.actor });
    if (r.ok) { toast(t(want ? 'ent.t.on' : 'ent.t.off')); bump((n) => n + 1); } else if (r.kind !== 'denied' && r.kind !== 'nothing') toast(t('di.t.save'), 'danger');
    return r.ok;
  }, [ctx, role, log, toast, t]);
  const entSet = useCallback((want: boolean) => {
    if (!roleHas(role, 'adm.signals')) { handle({ ok: false, denied: 'adm.signals', logs: [] }); return; }
    if (!want) { const n = srScopedRules(rules).length; if (n) { ask('entoff', '', { c: n }); return; } }
    doEnt(want);
  }, [role, rules, ask, doEnt, handle]);
  const packLoad = useCallback(() => { handle(srPackLoad(ctx(), ftPackOn())); }, [ctx, handle]);
  const packDelete = useCallback(() => {
    if (!roleHas(role, 'adm.signals')) { handle({ ok: false, denied: 'adm.signals', logs: [] }); return; }
    const n = srPackRules(rules).length; if (!n) { handle(srPackDelete(ctx())); return; }
    ask('packdel', '', { c: n });
  }, [role, rules, ask, ctx, handle]);

  const confirmOk = useCallback(() => {
    const X = cf; if (!X) return;
    if (cfHandler.current && cfHandler.current(X)) { setCf(null); return; }
    setCf(null);
    const S = draftRef.current;
    if (X.k === 'delrule') { del(X.id); return; }
    if (X.k === 'delgrp') { if (S) { srDelNode(S, X.id, ec()); bump((n) => n + 1); } return; }
    if (X.k === 'leave') { leaving.current = true; if (S) S.base = JSON.stringify(srForm(S as never)); if (X.d && X.d < 0) window.history.go(X.d); else if (X.to) window.location.hash = X.to; else leaveEditor(); leaving.current = false; return; }
    if (X.k === 'discard') discard(X.id);
    else if (X.k === 'archive') archive(X.id);
    else if (X.k === 'rollback') restore(X.id, Number(X.v));
    else if (X.k === 'reset') reset();
    else if (X.k === 'entoff') doEnt(false);
    else if (X.k === 'packload') { if (doEnt(true)) handle(srPackLoad(ctx(), true)); }
    else if (X.k === 'packdel') handle(srPackDelete(ctx()));
    else if (X.k === 'publishflood') publish(X.id, true);
  }, [cf, discard, del, archive, restore, reset, publish, ec, leaveEditor, doEnt, handle, ctx]);

  const openResult = useCallback((id: string, rev = false) => {
    if (!can(role, 'sig.view')) { handle({ ok: false, denied: 'sig.view', logs: [] }); return; }
    resKey.current += 1; setRes(srResNew(id, rev));
  }, [role, handle]);
  const openResultForm = useCallback(() => {   // srresf: the editor's View result runs the form as it is
    const S = draftRef.current; if (!S) return;
    if (!can(role, 'sig.view')) { handle({ ok: false, denied: 'sig.view', logs: [] }); return; }
    const E: Record<string, unknown> = srErr(srForm(S as never), true, S.id, rules, fx); S.touched = true;
    if (E.name || E.type || E.g || E.cool || E.stale || E.cap || E.qp) { const j = srJumpErr(E as never); if (j !== null) S.step = j; bump((n) => n + 1); return; }
    resKey.current += 1; setRes(srResNew('', false));
  }, [role, handle, rules, fx]);
  const patchRes = useCallback((p: Partial<SrResState>) => setRes((x) => (x ? { ...x, ...p } : x)), []);
  const env = useCallback((): RxEnv => ({ lang, flags: {}, weights: HD.weights, rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, capped: new Set<string>(), perf: rxPerf(HD) }), [lang, HD, rules, D]);
  const inlineResult = (id: string, rev: boolean): { X: SrResState; env: RxEnv; actions: SrResActions } => {   // rule DT-10: the state lives here (it outlives a render), per rule and per live / revision
    const X = resIn && resIn.id === id && resIn.rev === rev ? resIn : srResNew(id, rev);
    const patch = (p: Partial<SrResState>) => setResIn((x) => ({ ...(x && x.id === id && x.rev === rev ? x : srResNew(id, rev)), ...p }));
    const scr = /^#\/rules\/[^/]+$/.test(window.location.hash) ? 'signal-rule-detail' : 'signal-rule';
    return { X, env: env(), actions: {
      onClose: () => undefined,
      onRetry: () => { patch({ fail: false, err: false }); sc?.heal(scr); },
      onPreset: (v) => patch({ preset: v as SrResState['preset'], page: 1 }),
      onRefresh: () => { patch({ busy: true }); setTimeout(() => patch({ busy: false }), 260); },
      onTab: (v) => patch({ tab: v as SrResState['tab'], page: 1, filt: '' }),
      onQ: (v) => patch({ q: v, page: 1 }),
      onFilt: (v) => patch({ filt: v, page: 1 }),
      onInfo: (k) => patch({ info: k }),
      onPage: (dd) => setResIn((x) => { const c = x && x.id === id && x.rev === rev ? x : srResNew(id, rev); return { ...c, page: Math.max(1, (c.page || 1) + dd) }; }),
    } };
  };
  const fxMon = useCallback((k: string) => fx(k) || scOn(act, 'rules-monitoring', k), [fx, act]);
  const runCtx = useCallback((): RunCtx => {
    const e = env(), score = (o: Opportunity, c: Customer): number => {   // the score the recommendation engine gives the draft (rule RN-04); a plain score when it cannot
      try { const e2 = { ...e, customers: e.customers.some((z) => z.id === c.id) ? e.customers : [...e.customers, c], opps: [...e.opps, o] }, r = rxRun(rxCtx(o, e2), e2, e2.weights), top = r.ranked[0]; return top && top.score != null ? top.score : runDefaultScore(o); } catch { return runDefaultScore(o); }
    };
    return { rules, d: { CUS: D.CUS, OPPS: D.OPPS, TXN: D.TXN, INT, ...(ftPackOn() ? { FT: ftData(D.CUS, TODAY), ENT: ftRepo(D.CUS, D.OPPS, INT, TODAY) } : {}) }, role, actor: srActor(loadUsers(), role, sessName), fx: fxMon, score, catalog: HD.catalog, xs: XS, ...(frz ? { freeze: freezeIn(frz.state, D.OPPS, D.OUTS, qpFromRules(rules)) } : {}) };
  }, [env, rules, D, role, sessName, fxMon, HD, INT, XS, frz]);
  const runApply = useCallback((r: RunCmd, kind: 'run' | 'advance' | 'confirm' | 'external') => {
    if (r.kind === 'denied') { handle({ ok: false, denied: 'sig.publish', logs: [] }); return; }
    if (r.kind === 'duplicate') { toast(fill(t('rn.t.dup'), { d: dfmt(HD.run.today, lang) })); return; }
    if (r.kind === 'failed') { toast(t('rn.t.fail'), 'danger'); return; }
    if (r.kind === 'nothing') return;
    let handedNow: Handover[] = [];
    app?.mutate((d) => {
      d.run = r.state;
      if (r.created.length) d.seed.OPPS.push(...r.created);
      if (r.kind === 'advanced') { setToday(r.state.today); const gone = new Set(r.expired); d.seed.OPPS.forEach((o, i) => { if (gone.has(o.id)) d.seed.OPPS[i] = { ...o, status: 'expired' }; }); }
      handedNow = hoRun(d, currentOrg(), r.state.today);   // HO-05: the daily run hands over the tasks of the people who are away
    });
    hoLogs(handedNow).forEach((l) => log?.write(l));
    if (r.out) { runEvents(rules, r.out, srActor(loadUsers(), role, sessName), role); saveRules(rules); }
    saveRunState(r.state); bump((n) => n + 1);
    toast(r.kind === 'advanced' ? fill(t('rn.t.adv'), { d: dfmt(r.state.today, lang) }) : r.kind === 'held' ? fill(t('rn.t.held'), { n: r.out?.held.length ?? 0 }) : fill(t(kind === 'confirm' ? 'rn.t.conf' : kind === 'external' ? 'xs.t.proc' : 'rn.t.ran'), { n: r.created.length }));
  }, [app, handle, toast, t, lang, rules, HD, role, sessName, log]);
  const runExec = useCallback((k: 'run' | 'advance' | 'confirm' | 'external', ids?: readonly string[]) => {
    const c = runCtx(), s0 = HD.run;
    const r = k === 'run' ? runToday(s0, c) : k === 'advance' ? runAdvance(s0, c) : k === 'external' ? runExternal(s0, c) : runConfirm(s0, c, ids ?? []);
    runApply(r, k);
    if (k === 'run' && fxMon('rundup') && r.ok) { const c2 = runCtx(); runApply(runToday(HD.run, c2), 'run'); }   // a second, identical trigger right away: it must create nothing
  }, [runCtx, HD, runApply, fxMon]);
  // ---- performance from outcomes (rules PM-01 to PM-13) ----
  const perfCfg = useMemo<PerfCfg>(() => (fxMon('perfsample') ? { ...perfCfgOf(HD.run.th), minSample: 999 } : perfCfgOf(HD.run.th)), [fxMon, HD.run.th]);
  const perfOff = fxMon('perfnodata') || fxMon('perfsample');   // a scenario: nothing may be written from what it shows
  const perfNow = useMemo(() => (fxMon('perfnodata') ? null : runPerf(D, HD.run, perfCfg)), [D, HD, app?.rev, perfCfg, fxMon]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {   // the flag states follow the metrics: a rule version that goes into review gets one event (PM-06), and an Ignore ends when its criterion recovers (PM-05)
    if (!app || perfOff || !perfNow) return;
    const st = runPerfStep(HD.run, perfNow.metrics); if (st.state === HD.run && !st.flagged.length) return;
    app.mutate((d) => { d.run = st.state; });
    st.flagged.forEach((m) => { const x = rules.find((z) => z.id === m.rule); if (x) x.ev.push({ at: HD.run.today, by: '', role: 'sys', act: 'flagged', v: m.ver, note: '', k: 'audit' }); });
    if (st.flagged.length) saveRules(rules);
    saveRunState(HD.run);
  });   // eslint-disable-line react-hooks/exhaustive-deps
  const pauseMapping = useCallback((key: string, active: boolean) => {
    const m = XS.maps.find((z) => z.key === key), c = xsPause(XS, key, active, roleHas(role, XS_PERM));
    if (c.kind === 'denied') { handle({ ok: false, denied: XS_PERM, logs: [] }); return; }
    if (!c.ok || !m) return;
    if (!setXs(c.state)) { toast(t('xs.t.save'), 'danger'); return; }
    log?.write({ cat: 'cfg', a: 'xspause', o: { t: 'sr', id: '' }, m: { k: m.source + ' · ' + m.code }, d: [[t('xs.map.st'), t(m.active ? 'xs.map.on' : 'xs.map.off'), t(active ? 'xs.map.on' : 'xs.map.off')]], ok: true, who: srActor(loadUsers(), role, sessName) });
    toast(fill(t(active ? 'xs.t.resumed' : 'xs.t.paused'), { k: m.source + ' · ' + m.code }), active ? undefined : 'warning');
  }, [XS, role, handle, toast, t, log, sessName]);
  const simulate = useCallback(() => {
    const r = runSimulate(HD.run, runCtx());
    if (r.kind === 'denied') { handle({ ok: false, denied: 'sig.publish', logs: [] }); return; }
    if (r.kind === 'nothing') { toast(t('pf.t.simNone')); return; }
    app?.mutate((d) => { d.run = r.state; runApplySim(d.seed, r.sim ?? []); });
    saveRunState(HD.run); toast(fill(t('pf.t.sim'), { n: r.sim?.length ?? 0 }));
  }, [runCtx, HD, app, handle, toast, t]);
  const ignore = useCallback((rule: string, ver: number, sig: string, note: string): 'ok' | 'note' | 'conflict' | 'denied' | 'none' => {
    const c = runCtx(), r = runIgnore(HD.run, c, perfNow?.metrics ?? [], rule, ver, sig, note);
    if (r.kind === 'denied') { handle({ ok: false, denied: 'sig.publish', logs: [] }); return 'denied'; }
    if (r.kind === 'conflict') { toast(t('pf.t.conflict'), 'warning'); return 'conflict'; }
    if (r.kind === 'note') return 'note';
    if (r.kind !== 'ignored') return 'none';
    app?.mutate((d) => { d.run = r.state; });
    const x = rules.find((z) => z.id === rule); if (x) { x.ev.push({ at: r.state.today, by: c.actor, role, act: 'flagdismissed', v: ver, note: note.trim(), k: 'audit' }); saveRules(rules); }
    saveRunState(r.state); toast(t('pf.t.ignored')); return 'ok';
  }, [runCtx, HD, perfNow, app, handle, toast, t, rules, role]);
  const preview = useCallback((th: PerfThresholds | null): PerfImpact => (perfNow ? ((i) => ({ flagged: i.flagged.filter((k) => !isXsKey(k)), cleared: i.cleared.filter((k) => !isXsKey(k)) }))(perfImpact(perfNow.rows, HD.run.today, HD.run.flags, perfCfgOf(HD.run.th), perfCfgOf(th))) : { flagged: [], cleared: [] }), [perfNow, HD]);
  const applyTh = useCallback((th: PerfThresholds | null, sig: string): 'ok' | 'denied' | 'conflict' | 'failed' | 'invalid' | 'nothing' => {
    const c = runCtx(), r = runThresholdsApply(HD.run, c, th, sig, perfNow?.rows ?? []);
    if (r.kind === 'denied') { handle({ ok: false, denied: 'sig.publish', logs: [] }); return 'denied'; }
    if (r.kind === 'conflict') { toast(t('pt.t.conflict'), 'warning'); return 'conflict'; }
    if (r.kind === 'invalid') return 'invalid';
    if (r.kind === 'nothing') return 'nothing';
    if (r.kind === 'failed' || !saveRunState(r.state)) { toast(t('pt.t.save'), 'danger'); return 'failed'; }   // the browser first: a save that fails changes nothing (PM-21)
    const old = HD.run.th ?? PERF_DEFAULTS, now = r.state.th ?? PERF_DEFAULTS, pc = (k: string) => (k.endsWith('Pct') ? '%' : '');
    app?.mutate((d) => { d.run = r.state; });
    (r.impact?.flagged ?? []).concat(r.impact?.cleared ?? []).forEach((k) => {   // PM-20: an event in the Activity log of each rule whose flag state changed
      const [rule, v] = k.split('|') as [string, string], x = rules.find((z) => z.id === rule); if (!x) return;
      x.ev.push({ at: r.state.today, by: c.actor, role, act: r.impact?.flagged.includes(k) ? 'thflagged' : 'thcleared', v: Number(v), note: '', k: 'audit' });
    });
    if (r.impact && (r.impact.flagged.length || r.impact.cleared.length)) saveRules(rules);
    log?.write({ cat: 'cfg', a: 'srperf', o: { t: 'sr', id: '' }, m: { reset: !th ? 'yes' : 'no' }, d: PERF_TH_KEYS.filter((k) => old[k] !== now[k]).map((k) => [t('pt.f.' + k), old[k] + pc(k), now[k] + pc(k)] as [string, string, string]), ok: true, who: c.actor });
    toast(t(th ? 'pt.t.applied' : 'pt.t.reset')); return 'ok';
  }, [runCtx, HD, perfNow, app, handle, toast, t, rules, role, log]);
  useEffect(() => {   // the scenario "damaged overlay": the stored overlay is damaged, read back, and rebuilt from the live records (PM-10, PM-13)
    if (!sc) return undefined;
    return sc.registerHooks({ onApply: (id) => {
      if (!app) return;
      if (id === 'pt-invalid') {   // the stored thresholds are not valid: they are ignored and the defaults apply (PM-19, PM-22)
        writeRunRaw({ ...HD.run, th: { ...PERF_DEFAULTS, minSample: 0 } });
        const back = loadRunState(); if (!back.recovered) return;
        const fixed = { ...HD.run, th: null }; app.mutate((d) => { d.run = fixed; }); saveRunState(fixed); toast(t('pt.t.invalid')); return;
      }
      if (id === 'di-down') { setInt(intFail(getInt(), 'Core Banking', true).state); toast(fill(t('di.t.fail'), { s: 'Core Banking' }), 'warning'); return; }   // rule DI-09: a source goes down with live rules reading it
      if (id === 'di-thr') {   // a stored threshold is out of range: the state is thrown away and the defaults apply (DI-08, DI-09)
        const g = getInt(); writeIntRaw({ ...g, src: { ...g.src, CRM: { ...g.src.CRM, thr: 99 } } }); if (!intRecovered()) return; setInt(intDefault()); toast(t('di.t.recovered'), 'warning'); return;
      }
      if (id === 'xs-nomap' || id === 'xs-dup' || id === 'xs-stale' || id === 'xs-unknown') {   // rule XS-15: one more event of the kind the scenario names (an Administrator would have received it from the source)
        const g = getXs(), ev = xsScenarioEvent(id.slice(3) as 'nomap' | 'dup' | 'stale' | 'unknown', HD.run.today);
        if (!g.events.some((e) => e.id === ev.id)) { setXs({ ...g, events: [...g.events, ev] }); toast(fill(t('xs.t.scen'), { r: ev.ref })); } return;
      }
      if (id === 'xs-down') { setInt(intFail(getInt(), 'CRM', true).state); toast(fill(t('di.t.fail'), { s: 'CRM' }), 'warning'); return; }   // rule XS-07, XS-15: the source of the events goes down
      if (id === 'xs-corrupt') {   // rule XS-13, XS-15: the stored external signals are damaged: read back, thrown away, the defaults apply
        writeXsRaw({ v: 99, events: 'broken' }); if (!xsRecovered()) return; setXs(xsDefault()); toast(t('xs.t.recovered'), 'warning'); return;
      }
      if (id === 'di-corrupt') {   // rule DI-08, DI-09: the stored state of the sources is damaged: it is read back, thrown away, and the defaults apply
        writeIntRaw({ v: 99, src: 'broken' }); if (!intRecovered()) return; setInt(intDefault()); toast(t('di.t.recovered'), 'warning'); return;
      }
      if (id !== 'pf-corrupt') return;
      writeRunRaw({ ...HD.run, ov: 'broken' });
      const back = loadRunState(); if (!back.recovered) return;
      const fixed = { ...HD.run, ov: runOverlayOf(HD.seed, HD.run) }; app.mutate((d) => { d.run = fixed; }); saveRunState(fixed); toast(t('pf.t.recovered'));
    } });
  }, [sc, app, HD, toast, t]);
  const formBase = (): ReturnType<typeof srResBaseOf> => {
    const S = draftRef.current; if (!S) return null;
    const ex = S.id ? rules.find((z) => z.id === S.id) : null;
    return { R: Object.assign(srForm(S as never), { status: S.status, id: S.id }) as never, base: ex && SR_LV.includes(ex.status) ? ex : null, form: true };
  };
  const screenNow = (): string => (/^#\/rules\/[^/]+\/edit/.test(window.location.hash) || window.location.hash === '#/rules/new' ? 'signal-rule' : /^#\/rules\/[^/]+/.test(window.location.hash) ? 'signal-rule-detail' : 'rules');

  const api: RulesApi = {
    pauseMapping,
    perf: { unavailable: fxMon('perfnodata'), views: perfNow?.views ?? [], ext: perfNow?.ext ?? [], p0: perfNow?.p0 ?? perfCfgOf(HD.run.th).prior, cfg: perfCfg, any: HD.run.opps.length > 0, canIgnore: runCanRole(role), demo: HD.run.sim.length, simulate, ignore, th: HD.run.th ?? PERF_DEFAULTS, thSig: runThSig(HD.run), preview, applyTh },
    run: { state: HD.run, last: HD.run.runs.find((x) => x.date === HD.run.today) ?? HD.run.runs[HD.run.runs.length - 1] ?? null, canRun: runCanRole(role), today: HD.run.today, exec: runExec },
    rules, rev: app?.rev ?? 0, recovered: HD.rulesRecovered === 'bad' && !recDone, srv, cf, ctx, dismissRecovered: () => setRecDone(true), setSrv, save, handle, ask, closeAsk, newRule, go: goTab, rowAct, publish, approve, reject,
    toggle, activate, archive, discard, withdraw, restore, dup, reset, entSet, packLoad, packDelete, setCfHandler: (h) => { cfHandler.current = h; },
    openResult, inlineResult, detail, setDetailTab: (v, hl) => setDetail((d) => ({ ...d, tab: v, hl: hl ?? null })), setDetailShow: (v) => setDetail((d) => ({ ...d, show: v })), cmp, setCmp: (k, v) => setCmpState((c) => ({ ...c, [k]: v })), resetN,
    draft: draftRef.current, ensureDraft, reloadDraft, mutate, ec, saveForm, openResultForm, leaveEditor, backEditor,
    weights: HD.weights, env, inScope: (rm) => inScope(role, rm, sessName), denyOn: (scr) => scOn(act, scr, 'actdeny'), retryScreen: (scr) => sc?.heal(scr),
  };
  const X = cf, nm = X && X.id ? rules.find((r) => r.id === X.id)?.name ?? '' : '';
  void roleHas;
  return (
    <Ctx.Provider value={api}>
      {children}
      {res ? (() => {
        const c = ctx(), scr = screenNow();
        return <SrResDrawer B={res.id ? srResBaseOf(rules, res) : formBase()} X={res} ctx={{ rules, role, actor: c.actor, fx, d: c.d, lang }} env={env()} inScope={(rm) => inScope(role, rm, sessName)}
          actions={{
            onClose: () => setRes(null),
            onRetry: () => { patchRes({ fail: false, err: false }); sc?.heal(scr); },
            onPreset: (v) => patchRes({ preset: v as SrResState['preset'], page: 1 }),
            onRefresh: () => { const k = resKey.current; patchRes({ busy: true }); setTimeout(() => { if (resKey.current === k) setRes((x) => (x && x.busy ? { ...x, busy: false } : x)); }, 260); },
            onTab: (v) => patchRes({ tab: v as SrResState['tab'], page: 1, filt: '' }),
            onQ: (v) => patchRes({ q: v, page: 1 }),
            onFilt: (v) => patchRes({ filt: v, page: 1 }),
            onInfo: (k) => patchRes({ info: k }),   // rule DT-14: the drawer of a customer in place of the result, Back returns to it
            onPage: (dd) => setRes((x) => (x ? { ...x, page: Math.max(1, (x.page || 1) + dd) } : x)),
          }} />;
      })() : null}
      {X ? <RulesConfirm cf={X} name={nm} onOk={confirmOk} onCancel={closeAsk} /> : null}
    </Ctx.Provider>);
}
