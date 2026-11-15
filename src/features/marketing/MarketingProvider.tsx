// Marketing host (prototype openAud / audSave / openToAud / toaSave / mkRetry and the aud* click handlers). Pages call `useMarketingOptional()?.openAud(...)`; the drawers live here, above the routes.
// Audit-log writes (prototype logA) arrive with the Admin milestone.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { csvLines } from '../../domain/export/text.ts';
import { createHomeData } from '../../domain/home/data.ts';
import { addToSegment, applyAudSave, applyBriefSave, applyReview, audDupOf, audienceRows, audMatch, briefApiFail, briefPre, cancelBrief, convertRequest, critErr, critHas, initAud, initBrief, mkCrit, reviewApiFail, reviewPre, saveMkt, setSegStatus, type AudForm, type BriefForm, type ReviewKind } from '../../domain/marketing';
import { can, navOk, roleHas } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { saveBlob } from '../../lib/download.ts';
import { dAdd, TODAY } from '../../domain/data/dates.ts';
import { TEAM } from '../../domain/roles/roles';
import { SCEN } from '../../scenarios/registry';
import { scOn } from '../../scenarios/model';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import type { AudFormPageProps, AudPerms } from './AudFormPage';
import { briefEditable, type BriefDetailPageProps } from './BriefDetailPage';
import type { BriefFormPageProps } from './BriefFormPage';
import { goBack } from '../../app/routing/navHistory';
import type { ReqForm, ReqPageProps } from './ReqPage';
import { ToaDrawer, type ToaForm } from './ToaDrawer';
import { useLogOptional } from '../log/LogProvider';

export interface MarketingApi {
  openAud(o?: { seg?: string; otype?: string; cids?: string[] }): void;
  openToAud(cids: readonly string[], onDone?: () => void): void;
  openBrief(id?: string | null, o?: { seg?: string; otype?: string; product?: string }): void;
  /** The props of the pages of the workspace (`#/marketing/segment/...`, `#/marketing/brief/...`, `#/marketing/request/<id>`; rule DK-01): null when none is open. `brf` is the form of a brief that can be edited, `brfView` the read-only page of any other brief. `ensure*` opens the page of an address that was reached by a link or a refresh. */
  forms: { aud: AudFormPageProps | null; brf: BriefFormPageProps | null; brfView: BriefDetailPageProps | null; req: ReqPageProps | null; ensureAud(id: string): void; ensureBrief(id: string): void; ensureReq(id: string): void };
  openReq(id: string): void;
  /** Row actions of the workspace tables (prototype rowAction): returns after the toast. */
  archiveSeg(id: string, archive: boolean): void;
  cancelBrief(id: string): void;
  exportAudience(segId: string): void;
  isOpen: boolean;
}
const Ctx = createContext<MarketingApi | null>(null);
export const useMarketingOptional = (): MarketingApi | null => useContext(Ctx);

export function MarketingProvider({ children }: { children: ReactNode }) {
  const { prefs, t } = usePrefs(), lang = prefs.lang, { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional(), app = useAppDataOptional();
  const fallback = useMemo(() => (app ? null : createHomeData()), [app]);
  const HD = app?.data ?? (fallback as ReturnType<typeof createHomeData>), D = HD.seed, mk = HD.mkt, sessName = sess?.name ?? '';
  const [aud, setAud] = useState<AudForm | null>(null), [toa, setToa] = useState<ToaForm | null>(null), [brf, setBrf] = useState<BriefForm | null>(null), [req, setReq] = useState<ReqForm | null>(null), [, bump] = useState(0);
  const [brfPage, setBrfPage] = useState(false);
  const audInit = useRef(''), brfInit = useRef('');
  const toaDone = useRef<(() => void) | null>(null), ver = useRef(0), reqRef = useRef<ReqForm | null>(null), brfRef = useRef<BriefForm | null>(null), audRef = useRef<AudForm | null>(null);
  reqRef.current = req; brfRef.current = brf; audRef.current = aud;
  const active = sc?.active, act = useMemo<ReadonlySet<string>>(() => active ?? new Set<string>(), [active]);
  const setDrawerId = sc?.setDrawerId, registerHooks = sc?.registerHooks, api = sc?.api;
  const on = useCallback((screen: string) => (fx: string) => scOn(act, screen, fx), [act]);
  const guard = useCallback((p: string) => { if (can(role, p)) return true; log?.denied(p); toast(t('perm.action')); return false; }, [role, toast, t, log]);
  const persist = useCallback(() => { saveMkt(mk); bump((n) => n + 1); app?.mutate(() => undefined); }, [mk, app]);

  const close = useCallback(() => { ver.current++; setAud(null); setToa(null); setBrf(null); setBrfPage(false); setReq(null); }, []);
  /** Leaves a form page: the state ends and the person goes back to the screen they came from, else to the workspace (rule NV-04, DK-01). */
  const leavePage = useCallback(() => { close(); goBack(navOk(role, 'marketing') ? '#/marketing' : '#/home'); }, [close, role]);
  const only = useCallback((k: 'aud' | 'toa' | 'brf' | 'req') => { if (k !== 'aud') setAud(null); if (k !== 'toa') setToa(null); if (k !== 'brf') { setBrf(null); setBrfPage(false); } if (k !== 'req') setReq(null); }, []);
  const snapA = (A: AudForm | null): string => (A ? JSON.stringify({ ...A, touched: 0, err: '', busy: 0, saved: '', mode: '' }) : '');
  const snapB = (B: BriefForm | null): string => (B ? JSON.stringify({ ...B, touched: 0, full: 0, err: '', busy: 0, done: '', tr: 0, last: 0 }) : '');
  const FORM_ROUTE = /^#\/marketing\/(segment|brief|request)\//;
  const openAud = useCallback((o: { seg?: string; otype?: string; cids?: string[] } = {}) => {
    const x = o.seg ? mk.segs.find((z) => z.id === o.seg) : null;
    if (!guard(x ? 'segment.update' : 'segment.create')) return;
    const A = initAud(mk, o, { sessName, today: TODAY });
    only('aud'); setAud(A); audInit.current = snapA(A);
    window.location.hash = '#/marketing/segment/' + (x ? x.id : 'new');   // a form PAGE (rule DK-01)
  }, [mk, guard, sessName]); // eslint-disable-line react-hooks/exhaustive-deps
  const openToAud = useCallback((cids: readonly string[], onDone?: () => void) => {
    if (!guard('segment.update')) return;
    if (!cids.length) { toast(t('exp.none')); return; }
    toaDone.current = onDone ?? null; only('toa'); setToa({ cids: cids.slice(), seg: '', err: '' });
  }, [guard, toast, t]);

  const drawerId = aud ? 'aud' : toa ? 'toa' : brf ? 'brief' : req ? 'req' : null;
  useEffect(() => { if (!setDrawerId || !drawerId) return undefined; setDrawerId(drawerId); return () => setDrawerId(null); }, [drawerId, setDrawerId]);
  // A drawer closes when the route changes; a form PAGE stays while the route is its own address (it is opened by changing the route), and ends when the person goes anywhere else.
  useEffect(() => {
    if (!drawerId) return undefined;
    const h = () => { const hs = window.location.hash; if (FORM_ROUTE.test(hs) && ((/\/segment\//.test(hs) && audRef.current) || (/\/brief\//.test(hs) && brfRef.current) || (/\/request\//.test(hs) && reqRef.current))) return; close(); };
    window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h);
  }, [drawerId, close]); // eslint-disable-line react-hooks/exhaustive-deps
  // scApply / scUndo of the audience-builder scenarios (prototype scApply / scUndo)
  useEffect(() => (registerHooks ? registerHooks({
    onApply: (id) => {
      if (id === 'ab-invalid') setAud((A) => (A ? { ...A, mode: 'build', crit: { ...A.crit, aumMin: '10', aumMax: '2' } } : A));
      if (id === 'ab-conflict') setAud((A) => (A ? { ...A, mode: 'build', crit: { ...A.crit, otype: A.crit.otype || 'investment', eng: 'noopp' } } : A));
      if (id === 'ab-dup') setAud((A) => (A && mk.segs.length ? { ...A, mode: 'save', name: mk.segs[0]!.name, touched: true } : A));
      if (id === 'eb-missing') setBrf((B) => (B ? { ...B, name: '', msg: '', touched: true, full: true } : B));
      if (id === 'eb-noaud') setBrf((B) => (B ? { ...B, seg: '', touched: true, full: true } : B));
      if (id === 'eb-date') setBrf((B) => (B ? { ...B, start: dAdd(10), end: dAdd(3), touched: true } : B));
      if (id === 'er-noreason') setReq((Q) => (Q ? { ...Q, mode: 'reject', reason: '', touched: true } : Q));
      if (id === 'er-rejected') {
        const Q = reqRef.current, r = Q && mk.reqs.find((x) => x.id === Q.id), b = r && mk.briefs.find((x) => x.id === r.briefId);
        if (Q && r && r.status === 'submitted') {
          const sim = { status: r.status, rev: r.reviewer, revd: r.reviewed, notes: r.notes, bst: b ? b.status : '' };
          Object.assign(r, { status: 'rejected', reviewer: TEAM.lead, reviewed: TODAY, notes: t('rq.simReason') }); if (b) b.status = 'rejected';
          setReq({ ...Q, sim }); bump((n) => n + 1);
        }
      }
    },
    onUndo: (id) => {
      if (id === 'ab-invalid') setAud((A) => (A ? { ...A, crit: { ...A.crit, aumMin: '', aumMax: '' } } : A));
      if (id === 'ab-conflict') setAud((A) => (A ? { ...A, crit: { ...A.crit, eng: '' } } : A));
      if (id === 'er-noreason') setReq((Q) => (Q ? { ...Q, mode: 'view', touched: false } : Q));
      if (id === 'er-rejected') {
        const Q = reqRef.current, sim = Q?.sim as { status: string; rev: string; revd: string; notes: string; bst: string } | null | undefined, r = Q && mk.reqs.find((x) => x.id === Q.id), b = r && mk.briefs.find((x) => x.id === r.briefId);
        if (Q && sim && r) { Object.assign(r, { status: sim.status, reviewer: sim.rev, reviewed: sim.revd, notes: sim.notes }); if (b) b.status = sim.bst; setReq({ ...Q, sim: null }); bump((n) => n + 1); }
      }
      setAud((A) => (A && A.err ? { ...A, err: '' } : A)); setBrf((B) => (B && B.err ? { ...B, err: '' } : B)); setReq((Q) => (Q && Q.err ? { ...Q, err: '' } : Q));
    },
  }) : undefined), [registerHooks, mk, t]);

  const updAud = (p: Partial<AudForm>) => setAud((A) => (A ? { ...A, ...p } : A));
  const audOn = on('audience-builder');
  const audience = (A: AudForm) => (audOn('nomatch') ? [] : audMatch(A.crit, A.inc, D, lang));
  const csv = (rows: ReturnType<typeof audMatch>, name: string) => {
    if (!guard('audience.export')) return;
    if (!rows.length) { toast(t('exp.none')); return; }
    const lines = audienceRows(rows, D, lang), file = 'kora-audience-' + name + '-' + TODAY + '.csv';
    saveBlob(new Blob([csvLines(lines)], { type: 'text/csv;charset=utf-8' }), file); toast(fill(t('exp.done'), { n: lines.length - 1, f: file }));
  };
  const audSave = () => {
    const A = aud; if (!A || !guard(A.id ? 'segment.update' : 'segment.create')) return;
    const nm = (A.name || '').trim(), A1: AudForm = { ...A, touched: true, err: '' };
    if (!nm || audDupOf(mk, A) || (A.desc || '').length > 300) { setAud(A1); return; }
    if (!critHas(A.crit) && !A.inc.length) { setAud({ ...A1, err: 'empty' }); return; }
    if (Object.keys(critErr(A.crit)).length) { setAud({ ...A1, err: 'crit' }); return; }
    const v = ++ver.current; setAud({ ...A1, busy: true });
    const go = api ? api('audience-builder', (fx) => { if (fx('savefail')) throw 'save'; return true; }) : Promise.resolve(true);
    go.then(() => {
      if (v !== ver.current) return;
      const id = applyAudSave(mk, A1, TODAY); persist();
      setAud((c) => (c ? { ...c, busy: false, id, saved: id } : c)); toast(fill(t('aud.toast'), { n: nm }));
    }, () => { if (v === ver.current) setAud((c) => (c ? { ...c, busy: false, err: 'save' } : c)); });
  };
  const retry = () => {
    sc?.heal('audience-builder');
    if (aud && aud.err === 'save') { setAud({ ...aud, err: '' }); audSave(); }
  };
  const audActions = {
    onCrit: (k: string, v: string) => setAud((A) => (A ? { ...A, err: '', crit: { ...A.crit, [k]: k === 'aumMin' || k === 'aumMax' ? v.trim() : v } } : A)),
    onName: (v: string) => updAud({ name: v }), onDesc: (v: string) => updAud({ desc: v }),
    onNext: () => setAud((A) => { if (!A) return A; if (!critHas(A.crit) && !A.inc.length) return { ...A, err: 'empty' }; if (Object.keys(critErr(A.crit)).length) return { ...A, err: 'crit' }; return { ...A, err: '', mode: 'save' }; }),
    onBack: () => updAud({ mode: 'build', err: '' }), onSave: audSave,
    onExport: () => {
      const A = aud; if (!A || !guard('audience.export')) return;
      if (audOn('exportdeny')) { updAud({ err: 'export' }); return; }
      if (!critHas(A.crit) && !A.inc.length) { updAud({ err: 'empty' }); return; }
      if (Object.keys(critErr(A.crit)).length) { updAud({ err: 'crit' }); return; }
      updAud({ err: '' }); csv(audience(A), A.id || 'draft');
    },
    onClear: () => { sc?.drop(...SCEN.filter((s) => s[0] === 'ab-nomatch').map((s) => s[0])); updAud({ crit: mkCrit(), err: '' }); },
    onRetry: retry, onOpenDup: (id: string) => openAud({ seg: id }),
    onBrief: (id: string) => openBrief(null, { seg: id }), onClose: leavePage,
  };
  const toaSave = () => {
    const T = toa; if (!T || !guard('segment.update')) return;
    if (!T.seg) { setToa({ ...T, err: 'toa.v' }); return; }
    if (T.seg === '__new') { openAud({ cids: T.cids }); return; }
    const x = mk.segs.find((z) => z.id === T.seg), add = x ? addToSegment(mk, T.seg, T.cids, TODAY) : [];
    if (!add.length) { setToa({ ...T, err: 'toa.already' }); return; }
    persist(); toaDone.current?.(); toaDone.current = null; setToa(null); toast(fill(t('toa.done'), { n: add.length, s: x!.name }));
  };

  // ---- engagement brief ----
  const openBrief = useCallback((id: string | null = null, o: { seg?: string; otype?: string; product?: string } = {}) => {
    if (!guard(id ? 'engagementBrief.view' : 'engagementBrief.create')) return;
    const B = initBrief(mk, id, o), page = briefEditable(mk, id, { create: { has: roleHas(role, 'engagementBrief.create') }, update: { has: roleHas(role, 'engagementBrief.update') } });
    only('brf'); setBrf(B); setBrfPage(page); brfInit.current = snapB(B);
    window.location.hash = '#/marketing/brief/' + (id ?? 'new');   // a PAGE (rule DK-01): the form of a brief that can be edited, else its read-only page (DS 2.67)
  }, [mk, guard, only, role]); // eslint-disable-line react-hooks/exhaustive-deps
  const openReq = useCallback((id: string) => {
    if (!guard('engagementBrief.view')) return;
    only('req'); setReq({ id, mode: 'view', reason: '', notes: '', touched: false, err: '', busy: false, last: '', sim: null });
    window.location.hash = '#/marketing/request/' + id;   // a detail PAGE with two columns (DS 2.67)
  }, [guard, only]);
  const brfOn = on('engagement-brief'), reqOn = on('engagement-request');
  const SEL_KEYS = ['obj', 'seg', 'otype', 'product', 'ch', 'pri'];
  const briefSave = (submit: boolean) => {
    const B = brfRef.current; if (!B || B.busy) return;
    const ex = B.id ? mk.briefs.find((x) => x.id === B.id) : null;
    if (!guard(ex ? 'engagementBrief.update' : 'engagementBrief.create')) return;
    if (submit && !guard('engagementRequest.submit')) return;
    const B1: BriefForm = { ...B, touched: true, full: submit, err: '', last: submit, tr: undefined };
    const pre = briefPre(mk, B1, submit, { dupsubmit: brfOn('dupsubmit'), trans: brfOn('trans') });
    if (pre === 'invalid') { setBrf(B1); return; }
    if (pre) { setBrf({ ...B1, err: pre.err, tr: pre.tr }); return; }
    const v = ++ver.current; setBrf({ ...B1, busy: true });
    const go = api ? api('engagement-brief', (fx) => { const f = briefApiFail(submit, fx); if (f) throw f; return true; }) : Promise.resolve(true);
    go.then(() => {
      if (v !== ver.current) return;
      const { brief } = applyBriefSave(mk, B1, submit, { sessName, today: TODAY, lang }); persist();
      log?.write({ cat: 'biz', a: submit ? 'briefsub' : 'briefsave', o: { t: 'brf', id: brief.id } });
      setBrf((c) => (c ? { ...c, busy: false, id: brief.id, status: brief.status, done: brief.status } : c)); toast(t(submit ? 'brf.toastS' : 'brf.toastD'));
    }, (e) => { if (v === ver.current) setBrf((c) => (c ? { ...c, busy: false, err: typeof e === 'string' ? e : 'save' } : c)); });
  };
  const briefActions = {
    onField: (k: keyof BriefForm, v: string) => setBrf((B) => (B ? { ...B, [k]: v, ...(SEL_KEYS.includes(k as string) && B.err ? { err: '' } : {}) } : B)),
    onSave: briefSave, onRetry: () => { sc?.heal('engagement-brief'); const B = brfRef.current; if (B && ['save', 'reqfail'].includes(B.err)) { setBrf({ ...B, err: '' }); briefSave(!!B.last); } },
    onBuildAud: () => openAud(), onOpenReq: (id: string) => openReq(id), onClose: leavePage,
  };
  // ---- engagement request ----
  const updReq = (p: Partial<ReqForm>) => setReq((Q) => (Q ? { ...Q, ...p } : Q));
  const reqReview = (kind: ReviewKind) => {
    const Q = reqRef.current, r = Q && mk.reqs.find((x) => x.id === Q.id); if (!Q || !r || Q.busy) return;
    if (!guard('engagementRequest.review')) return;
    const pre = reviewPre(r, kind, Q.reason, reqOn);
    if (pre === 'unauth') { toast(t('rq.e.unauth')); return; }
    if (pre === 'reason') { setReq({ ...Q, err: '', last: kind, touched: true }); return; }
    if (pre === 'dup') { setReq({ ...Q, err: 'dup', last: kind }); return; }
    const v = ++ver.current; setReq({ ...Q, err: '', last: kind, busy: true });
    const go = api ? api('engagement-request', (fx) => { const f = reviewApiFail(kind, fx); if (f) throw f; return true; }) : Promise.resolve(true);
    go.then(() => {
      if (v !== ver.current) return;
      if (kind === 'conv') {
        const c = convertRequest(mk, r, D, { lang, today: TODAY });
        if (!c.n) { setReq((x) => (x ? { ...x, busy: false, err: 'convnone' } : x)); return; }
        app?.mutate((d) => { d.seed = c.seed; }); persist(); setReq((x) => (x ? { ...x, busy: false } : x)); toast(fill(t('rq.convOk'), { n: c.n })); return;
      }
      applyReview(mk, r, kind, { sessName, today: TODAY, reason: Q.reason, notes: Q.notes }); persist();
      setReq((x) => (x ? { ...x, busy: false, mode: 'view', touched: false } : x)); toast(fill(t('rq.ok.' + kind), { id: r.id }));
    }, (e) => { if (v === ver.current) setReq((x) => (x ? { ...x, busy: false, err: typeof e === 'string' ? e : 'save' } : x)); });
  };
  const reqActions = {
    onReason: (v: string) => updReq({ reason: v }), onNotes: (v: string) => updReq({ notes: v }), onMode: (m: 'view' | 'reject') => updReq({ mode: m, touched: false, err: '' }),
    onReview: reqReview, onRetry: () => { sc?.heal('engagement-request'); const Q = reqRef.current; if (Q && ['save', 'conv'].includes(Q.err)) { setReq({ ...Q, err: '' }); reqReview(Q.last as ReviewKind); } },
    onOpenBrief: (id: string) => openBrief(id), onClose: leavePage,
  };
  // ---- row actions of the workspace tables ----
  const archiveSeg = useCallback((id: string, archive: boolean) => {
    const x = setSegStatus(mk, id, archive ? 'archived' : 'active', TODAY); if (x) { persist(); toast(fill(t(archive ? 'sg.archived' : 'sg.restored'), { n: x.name })); }
  }, [mk, persist, toast, t]);
  const cancelB = useCallback((id: string) => {
    const b = mk.briefs.find((z) => z.id === id);
    if (cancelBrief(mk, id, TODAY)) { persist(); toast(fill(t('brf.cancelled'), { id })); } else toast(fill(t('brf.e.trans'), { a: t('bs.' + (b ? b.status : 'draft')), b: t('bs.cancelled') }));
  }, [mk, persist, toast, t]);
  const exportAudience = useCallback((segId: string) => {
    const x = mk.segs.find((z) => z.id === segId); if (!x) return;
    if (!guard('audience.export')) return;
    const rows = audMatch(x.crit, x.inc, D, lang);
    if (!rows.length) { toast(t('exp.none')); return; }
    const lines = audienceRows(rows, D, lang), file = 'kora-audience-' + x.id + '-' + TODAY + '.csv';
    saveBlob(new Blob([csvLines(lines)], { type: 'text/csv;charset=utf-8' }), file); toast(fill(t('exp.done'), { n: lines.length - 1, f: file }));
    log?.write({ cat: 'exp', a: 'export', o: { t: 'file', id: file }, m: { n: lines.length - 1 } });
  }, [mk, D, lang, guard, toast, t, log]);

  const perms: AudPerms = {
    create: { has: roleHas(role, 'segment.create'), can: can(role, 'segment.create') }, update: { has: roleHas(role, 'segment.update'), can: can(role, 'segment.update') },
    export: { has: roleHas(role, 'audience.export'), can: can(role, 'audience.export') }, briefCreate: { has: roleHas(role, 'engagementBrief.create'), can: can(role, 'engagementBrief.create') },
  };
  const briefPerms = { view: roleHas(role, 'engagementBrief.view'), create: { has: roleHas(role, 'engagementBrief.create'), can: can(role, 'engagementBrief.create') }, update: { has: roleHas(role, 'engagementBrief.update'), can: can(role, 'engagementBrief.update') }, submit: { has: roleHas(role, 'engagementRequest.submit'), can: can(role, 'engagementRequest.submit') }, segCreate: perms.create };
  // the form PAGES: the same state and handlers as the drawers had, handed to the route components; an address reached by a link or a refresh opens its form here
  const ensureAud = (id: string) => {
    if (audRef.current) return;
    const x = id && id !== 'new' ? mk.segs.find((z) => z.id === id) : null;
    if (!guard(x ? 'segment.update' : 'segment.create')) { goBack('#/marketing'); return; }
    const A = initAud(mk, x ? { seg: x.id } : {}, { sessName, today: TODAY }); only('aud'); setAud(A); audInit.current = snapA(A);
  };
  const ensureBrief = (id: string) => {
    if (brfRef.current) return;
    const bid = id && id !== 'new' ? id : null;
    if (!guard(bid ? 'engagementBrief.view' : 'engagementBrief.create') || (bid && !mk.briefs.some((z) => z.id === bid))) { goBack('#/marketing'); return; }
    const B = initBrief(mk, bid, {}); only('brf'); setBrf(B); setBrfPage(briefEditable(mk, bid, { create: { has: roleHas(role, 'engagementBrief.create') }, update: { has: roleHas(role, 'engagementBrief.update') } })); brfInit.current = snapB(B);
  };
  const ensureReq = (id: string) => {
    if (reqRef.current) return;
    if (!guard('engagementBrief.view') || !mk.reqs.some((z) => z.id === id)) { goBack(navOk(role, 'marketing') ? '#/marketing' : '#/home'); return; }
    only('req'); setReq({ id, mode: 'view', reason: '', notes: '', touched: false, err: '', busy: false, last: '', sim: null });
  };
  const reqPerms = { review: { has: roleHas(role, 'engagementRequest.review'), can: can(role, 'engagementRequest.review') }, briefView: roleHas(role, 'engagementBrief.view'), briefUpdate: { has: roleHas(role, 'engagementBrief.update'), can: can(role, 'engagementBrief.update') }, navOpps: navOk(role, 'opportunities'), navMkt: navOk(role, 'marketing') };
  const forms: MarketingApi['forms'] = {
    aud: aud ? { A: aud, mk, D, tsz: prefs.table, on: audOn, perms, actions: audActions, dirty: snapA(aud) !== audInit.current } : null,
    brf: brf && brfPage ? { B: brf, mk, D, on: brfOn, perms: briefPerms, actions: briefActions, dirty: snapB(brf) !== brfInit.current } : null,
    brfView: brf && !brfPage ? { B: brf, mk, D, on: brfOn, perms: briefPerms, actions: briefActions } : null,
    req: req ? { Q: req, mk, D, on: reqOn, perms: reqPerms, actions: reqActions } : null,
    ensureAud, ensureBrief, ensureReq,
  };
  const isOpen = !!drawerId, apiv = { openAud, openToAud, openBrief, openReq, archiveSeg, cancelBrief: cancelB, exportAudience, isOpen, forms } as MarketingApi;
  return (
    <Ctx.Provider value={apiv}>
      {children}
      {toa ? <ToaDrawer T={toa} mk={mk} customers={D.CUS} segCreate={perms.create.has} canUpdate={perms.update.can} onSeg={(v) => setToa({ ...toa, seg: v, err: '' })} onSave={toaSave} onClose={close} /> : null}
    </Ctx.Provider>);
}
