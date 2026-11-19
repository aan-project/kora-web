// Export host (prototype openExport / expRun / the exp* click handlers / scApply of ex-name). Pages call `useExportOptional()?.open(kind, opts, source)`; the drawer lives here, above the routes.
// Audit-log writes (prototype logA) arrive with the Admin milestone.
import { rxPerf } from '../../domain/home/data.ts';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { anFilt, anPeriod, type AnState } from '../../domain/analytics/anState.ts';
import { perfModel, type Model, type PerfEnv } from '../../domain/analytics/perf.ts';
import { buildDetail, detailFilt, repFiltText } from '../../domain/export/build.ts';
import { saveLastCols } from '../../domain/export/columns.ts';
import { encodeExport, MIME } from '../../domain/export/encode.ts';
import { buildList, expFields, expFmtOff, expFmts, expIssues, expRecords, filtTextOf, openExport, type ExpCtx, type ExpFmt, type ExpKind, type ExpReq, type RepSecs } from '../../domain/export/model.ts';
import { createHomeData } from '../../domain/home/data.ts';
import { REP_SECS, repModel, repSecOk, type RepPreview } from '../../domain/reports/model.ts';
import { can } from '../../domain/roles/access.ts';
import { type RxEnv } from '../../domain/rx';
import { fill } from '../../i18n/fill.ts';
import { saveBlob } from '../../lib/download.ts';
import { scOn } from '../../scenarios/model';
import { SCEN } from '../../scenarios/registry';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { ExportDrawer, type ExportActions } from './ExportDrawer';
import { useLogOptional } from '../log/LogProvider';

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface ExportOpenOpts { pre?: string; id?: string; ids?: string[]; sel?: boolean }
/** What the opening page knows: the table (filtered rows, selection, filter state, DOM id) or the Analytics state. */
export interface ExportSource { all?: readonly any[]; sel?: ReadonlySet<string>; filtState?: { q: string; f: Record<string, string>; sf?: string; tab?: string }; tbl?: string; A?: AnState; R?: RepPreview; /** Reports: called after a successful export (prototype repRecord). */ onDone?: (done: { file: string; bytes: number; n: number }, fmt: string) => void }
export interface ExportApi { open(kind: ExpKind, o?: ExportOpenOpts, src?: ExportSource): void; close(): void; isOpen: boolean }
const Ctx = createContext<ExportApi | null>(null);
export const useExportOptional = (): ExportApi | null => useContext(Ctx);

/** Visible row ids and the table library's order, read from the DOM like the prototype (openExport: pageIds, dtOrder). */
export function readTable(tbl: string): { pageIds: string[]; order: string[] | null } {
  const pageIds = [...document.querySelectorAll<HTMLInputElement>('#' + tbl + ' tbody input[data-id]')].map((x) => x.dataset.id as string);
  let order: string[] | null = null;
  try {
    const $ = (window as any).jQuery;
    if ($ && $.fn && $.fn.dataTable && $.fn.dataTable.isDataTable('#' + tbl)) order = $('#' + tbl).DataTable().rows({ search: 'applied', order: 'applied' }).nodes().toArray().map((n: HTMLElement) => { const i = n.querySelector('input[data-id]') as HTMLInputElement | null; return i && i.dataset.id; }).filter(Boolean);
  } catch { /* no table library */ }
  return { pageIds, order };
}

interface St { E: ExpReq; src: ExportSource }
const toggle = (s: ReadonlySet<string> | null, k: string, on: boolean): Set<string> => { const x = new Set(s ?? []); if (on) x.add(k); else x.delete(k); return x; };

export function ExportProvider({ children, now }: { children: ReactNode; now?: Date }) {
  const { prefs, t } = usePrefs(), { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional(), app = useAppDataOptional();
  const fallback = useMemo(() => (app ? null : createHomeData()), [app]);
  const HD = app?.data ?? (fallback as ReturnType<typeof createHomeData>), D = HD.seed, rev = app?.rev ?? 0;
  const [st, setSt] = useState<St | null>(null);
  const blob = useRef<Blob | null>(null), ver = useRef(0);
  const active = sc?.active, setDrawerId = sc?.setDrawerId, registerHooks = sc?.registerHooks, api = sc?.api;
  const act = useMemo<ReadonlySet<string>>(() => active ?? new Set<string>(), [active]);
  const noteam = !!sc?.isOn('analytics', 'noteam');
  const env = useMemo<PerfEnv>(() => {
    const rxEnv: RxEnv = { lang: prefs.lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) };
    return { lang: prefs.lang, role, sessName: sess?.name ?? '', flags: { noteam }, active: act, seed: D, mkt: HD.mkt, reqs: HD.exec.reqs, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: now ?? new Date() };
  }, [prefs.lang, role, sess?.name, noteam, act, HD, D, rev, now]);

  const view = useMemo(() => {
    if (!st) return null;
    const { E, src } = st; let M: Model | undefined, perf: ExpCtx['perf'], filt: string, rep: (RepSecs & { sections: readonly string[] }) | undefined;
    if (E.kind === 'rep' && src.R) { M = repModel(env, src.R); perf = { empty: M.empty, none: !!M.P.none, from: M.P.from, to: M.P.to, cfgFile: src.R.cfg.file, scopeLabel: src.R.scopeLabel }; filt = repFiltText(env, src.R); rep = { all: REP_SECS, ok: (k) => repSecOk(env, k), sections: src.R.cfg.sections }; }
    else if (E.kind === 'an' && src.A) { const P = anPeriod(src.A); M = perfModel(env, P, anFilt(src.A)); perf = { empty: M.empty, none: !!P.none, from: P.from, to: P.to }; filt = detailFilt(env, 'an', M); }
    else if (E.kind === 'opp' || E.kind === 'c360') filt = detailFilt(env, E.kind);
    else filt = filtTextOf(env, E.kind === 'opps' || E.kind === 'acts' ? E.kind : 'cust', src.filtState ?? { q: '', f: {} });
    const ctx: ExpCtx = { env, all: src.all ?? [], sel: src.sel ?? new Set(), filt, perf };
    return { E, ctx, M, R: src.R, rep };
  }, [st, env]);

  const open = useCallback((kind: ExpKind, o: ExportOpenOpts = {}, src: ExportSource = {}) => {
    if (!can(role, 'export', env.flags)) { log?.denied('export'); toast(t('perm.action')); return; }
    let M: Model | undefined, perf: ExpCtx['perf'], filt = '', rep: (RepSecs & { sections: readonly string[] }) | undefined;
    if (kind === 'rep') { if (!src.R) return; M = repModel(env, src.R); perf = { empty: M.empty, none: !!M.P.none, from: M.P.from, to: M.P.to, cfgFile: src.R.cfg.file, scopeLabel: src.R.scopeLabel }; filt = repFiltText(env, src.R); rep = { all: REP_SECS, ok: (k) => repSecOk(env, k), sections: src.R.cfg.sections }; }
    if (kind === 'an' && src.A) { const P = anPeriod(src.A); M = perfModel(env, P, anFilt(src.A)); perf = { empty: M.empty, none: !!P.none, from: P.from, to: P.to }; }
    const ctx: ExpCtx = { env, all: src.all ?? [], sel: src.sel ?? new Set(), filt, perf };
    const tbl = src.tbl ? readTable(src.tbl) : { pageIds: [] as string[], order: null };
    blob.current = null; void M;
    setSt({ E: { ...openExport(kind, { ...o, pageIds: tbl.pageIds, order: tbl.order }, ctx, rep), fmts: [] }, src });   // rule EX-07: no file type is chosen at the start
  }, [role, env, toast, t, log]);
  const close = useCallback(() => { ver.current++; setSt(null); }, []);

  // the QA panel lists the Export scenarios while the drawer is open (prototype ui.drawer.id = 'exp'); leaving the page closes it
  const isOpen = !!st;
  useEffect(() => { if (!setDrawerId || !isOpen) return undefined; setDrawerId('exp'); return () => setDrawerId(null); }, [isOpen, setDrawerId]);
  useEffect(() => { if (!isOpen) return undefined; const h = () => close(); window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, [isOpen, close]);
  // scApply / scUndo of ex-name: the file name gets an invalid value, undo restores what was typed
  useEffect(() => (registerHooks ? registerHooks({
    onApply: (id) => { if (id === 'ex-name') setSt((s) => (s ? { ...s, E: { ...s.E, prevFile: s.E.file, file: 'report:Q3/final' } } : s)); },
    onUndo: (id) => { if (id === 'ex-name') setSt((s) => (s && s.E.prevFile ? { ...s, E: { ...s.E, file: s.E.prevFile, prevFile: '' } } : s)); },
  }) : undefined), [registerHooks]);

  const upd = (p: Partial<ExpReq>) => setSt((s) => (s ? { ...s, E: { ...s.E, ...p } } : s));
  const run = () => {
    if (!view || view.E.busy) return;
    const { E, ctx, M, R, rep } = view;
    if (!can(role, 'export', env.flags)) { log?.denied('export'); toast(t('perm.action')); return; }
    const I = expIssues(E, ctx, rep);
    if (I.block) { upd({ touched: true, err: '' }); return; }
    const v = ++ver.current;
    upd({ touched: true, err: '', busy: true });
    const fail = (err: string) => { if (v === ver.current) upd({ busy: false, err }); };
    const go = api ? api('export', (fx) => { if (fx('expfail')) throw 'gen'; return true; }) : Promise.resolve(true);
    go.then(() => {
      if (v !== ver.current) return;
      const fmts = E.fmts.length ? E.fmts : [E.fmt as ExpFmt], mail = E.via === 'email', made: { file: string; b: Blob }[] = [];
      let n = 0;
      try {
        const out = E.kind === 'opps' || E.kind === 'acts' || E.kind === 'cust' || E.kind === 'kit' ? buildList(E, ctx) : buildDetail({ ...E, fmt: fmts[0]! }, ctx, M, R);
        if (!out || !out.n) { fail('empty'); return; }
        n = out.n;
        for (const f of fmts) {
          const o = E.kind === 'opps' || E.kind === 'acts' || E.kind === 'cust' || E.kind === 'kit' ? out : buildDetail({ ...E, fmt: f }, ctx, M, R);
          if (!o) { fail('gen'); return; }
          made.push({ file: E.file + '.' + f, b: new Blob([encodeExport(o, f as 'csv', { lang: env.lang, now: env.now }) as BlobPart], { type: MIME[f as 'csv'] }) });
        }
      } catch { fail('gen'); return; }
      const files = made.map((m) => m.file), bytes = made.reduce((a2, m) => a2 + m.b.size, 0);
      if (!mail) made.forEach((m) => saveBlob(m.b, m.file));   // the email is only simulated here: nothing leaves the device
      blob.current = made.length === 1 ? made[0]!.b : null;
      if (E.kind === 'opps' || E.kind === 'acts' || E.kind === 'cust') saveLastCols(E.kind, E.cols);   // rule EX-03: My last choice
      const done = { file: files.join(', '), bytes, n, files, ...(mail ? { to: E.to.map((r) => r.email) } : {}) };
      upd({ busy: false, done }); st?.src.onDone?.({ file: done.file, bytes, n }, fmts[0]!);
      toast(mail ? fill(t('ex.h.sentToast'), { n: E.to.length }) : fill(t('ex.toast'), { f: files.join(', ') }));
      log?.write({ cat: 'exp', a: mail ? 'exportmail' : 'export', o: { t: 'file', id: files.join(', ') }, m: { n } });
    }, () => fail('gen'));
  };
  const actions: ExportActions = {
    onName: (v) => upd({ name: v }), onFile: (v) => upd({ file: v }), onScope: (v) => upd({ scope: v as ExpReq['scope'] }),
    onFmt: (v) => { if (view && !expFmtOff(env, v)) upd({ fmt: v as ExpReq['fmt'], fmts: [v as ExpFmt], ...(v === 'csv' ? { related: false } : {}) }); },
    onFmts: (v) => { if (view) upd({ fmts: v as ExpFmt[], fmt: (v[0] ?? view.E.fmt) as ExpReq['fmt'], ...(v.length && v.every((x) => x === 'csv') ? { related: false } : {}) }); },
    onVia: (v) => { if (!view) return; const E = view.E; upd({ via: v, ...(v === 'email' && !E.subject ? { subject: fill(t('ex.h.subj0'), { n: expIssues(E, view.ctx, view.rep).n }) } : {}) }); },
    onTo: (v) => upd({ to: v }), onSubject: (v) => upd({ subject: v }), onBody: (v) => upd({ body: v }),
    onCol: (k, on) => view && upd({ cols: toggle(view.E.cols, k, on) }), onColsSet: (c) => upd({ cols: new Set(c) }), onSec: (k, on) => view && upd({ secs: toggle(view.E.secs, k, on) }), onSecs: (k) => view && upd({ secs: new Set(k) }), onMode: (m) => upd({ mode: m }),
    onRel: () => { if (view && view.E.fmt !== 'csv') upd({ related: !view.E.related }); },
    onRmPerm: () => { if (!view) return; const c = new Set<string>(view.E.cols); expFields(env, view.E).forEach((f) => { if (!f.ok || (scOn(env.active, 'export', 'expperm') && f.pii)) c.delete(f.k); }); upd({ cols: c }); },
    onFmtFix: () => { if (view) { const f = expFmts(view.E).find((x) => !expFmtOff(env, x)) as ExpFmt; upd({ fmt: f, fmts: [f] }); } },
    onHeal: (x) => { const fx = (SCEN.find((s) => s[0] === x) ?? [])[2]; if (fx) sc?.drop(...SCEN.filter((s) => s[2] === fx).map((s) => s[0])); },
    onEdit: () => upd({ done: null, err: '' }), onRun: run, onAgain: () => { if (blob.current && view?.E.done) saveBlob(blob.current, view.E.done.file); }, onClose: close,
  };
  const api2 = useMemo<ExportApi>(() => ({ open, close, isOpen }), [open, close, isOpen]);
  void expRecords;
  return <Ctx.Provider value={api2}>{children}{view ? <ExportDrawer E={view.E} ctx={view.ctx} rep={view.rep} actions={actions} /> : null}</Ctx.Provider>;
}
