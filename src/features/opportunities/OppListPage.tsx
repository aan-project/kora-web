// The `opportunities` list route (prototype listView + loadList + the list's click/change handlers).
// Loading goes through the scenario API like the prototype (api('opportunity-list'), version-guarded). Assign and Dismiss (row menu and bulk bar) are handled here;
// take (7.2) and export (Reports) arrive as optional callbacks, and the callbacks stay as observers of the row / bulk actions.
import { rxPerf } from '../../domain/home/data.ts';
import { xrAwaiting } from '../../domain/execution';
import { loadCols, saveCols } from '../../lib/colPrefs';
import { useRemembered } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { createHomeData, type HomeData } from '../../domain/home/data.ts';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { isActive } from '../../domain/data/derive.ts';
import { asgApply, canTakeOpp, kbMenu, KB_MENU_ICON, loadOppView, type OppView, asgOpen, defaultCols, disApply, disOpen, clearOppSeed, emptyFilters, initialOppList, loadOppRows, peekOppSeed, olist, pageOf, type AsgForm, type DisForm, type OppFilters, type OppListState, type OppRow } from '../../domain/opportunities';
import { can, roleHas, permOf, teamMembers } from '../../domain/roles/access.ts';
import { rxFor, type RxEnv } from '../../domain/rx';
import { fill } from '../../i18n/fill.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useExportOptional } from '../export/ExportProvider';
import { AssignDrawer, DismissDrawer } from './BulkDrawers';
import { useTakeFlow } from './useTakeFlow';
import { ColsDrawer, FilterDrawer, menuTop, MENU_ITEMS, ActionMenu, type RowMenuPos } from './OppDrawers';
import { OppListView, type ListStatus, type OppListActions } from './OppListView';
import { useLogOptional } from '../log/LogProvider';

export interface OppListPageProps {
  homeData?: HomeData; dtLib?: DtLib | null;
  /** Opening view when nothing is stored (tests mount a given view). `view` + `onView` let the page head own the Kanban | Table toggle. */
  initialView?: OppView; view?: OppView;
  onTake?: (id: string) => void; onAssign?: (ids: string[]) => void; onDismiss?: (ids: string[]) => void; onExport?: (ids: string[]) => void; onExportAll?: () => void;
}
const NO_FLAGS = { expired: false, assigned: false }; // the list has no per-opportunity scenario flags: closed statuses are the only block
type Drawer = null | 'filter' | 'cols';

export function OppListPage({ homeData, dtLib, initialView, view: viewProp, onTake, onAssign, onDismiss, onExport, onExportAll }: OppListPageProps) {
  const { prefs, t } = usePrefs(), { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional();
  const app = useAppDataOptional();
  const fallback = useMemo(() => (homeData || app ? null : createHomeData()), [homeData, app]);
  const HD = homeData ?? app?.data ?? (fallback as HomeData), rev = app?.rev ?? 0, D = HD.seed;
  const [, force] = useState(0), Dref = useRef(D); Dref.current = D; // records are replaced (not mutated) on save
  const mutate = (fn: (d: HomeData) => void) => { if (app) app.mutate(fn); else { fn(HD); force((n) => n + 1); } };
  const [O, setO] = useRemembered<OppListState>('opp', () => { const i = initialOppList(); return { ...i, cols: loadCols('opp', i.cols), view: initialView ?? loadOppView(sess?.name), ...(peekOppSeed() ?? {}) }; }, peekOppSeed);   // LS-01
  useEffect(() => { saveCols('opp', O.cols); }, [O.cols]);
  useEffect(() => { clearOppSeed(); }, []);
  const [list, setList] = useState<{ status: ListStatus; rows: OppRow[]; err: string }>({ status: 'loading', rows: [], err: 'error' });
  const [pgErr, setPgErr] = useState<string | null>(null), [sortErr, setSortErr] = useState(false), [dtFail, setDtFail] = useState(false), [rebuild, setRebuild] = useState(0);
  const [drawer, setDrawer] = useState<Drawer>(null), [menu, setMenu] = useState<RowMenuPos | null>(null);
  const [asg, setAsg] = useState<AsgForm | null>(null), [dis, setDis] = useState<DisForm | null>(null);
  const ver = useRef(0), isOn = sc?.isOn, api = sc?.api;
  const af = useMemo(() => ({ actdeny: !!isOn?.('opportunity-list', 'actdeny') }), [isOn, sc?.active]);
  const view = viewProp ?? O.view, kanban = view === 'kanban';
  const fxFlag = (f: string) => !!isOn?.('opportunity-list', f);

  const load = useCallback(() => {
    const v = ++ver.current; setList((l) => ({ ...l, status: 'loading' }));
    const make = (fx: (n: string) => boolean) => loadOppRows(D.OPPS, role, sess?.name ?? null, { empty: fx('empty'), noowner: fx('noowner'), partial: fx('partial'), dup: fx('dup') }, { actdeny: fx('actdeny') });
    const run = api ? api('opportunity-list', make) : Promise.resolve(make(() => false));
    run.then((rows) => { if (v === ver.current) setList({ status: 'ok', rows, err: '' }); }, (e) => { if (v === ver.current) setList({ status: 'error', rows: [], err: typeof e === 'string' ? e : 'error' }); });
  }, [api, D, role, sess?.name, rev]);
  useEffect(() => { load(); return () => { ver.current++; }; }, [load]);
  const registerHooks = sc?.registerHooks;
  useEffect(() => (registerHooks ? registerHooks({
    // prototype scApply / scUndo for l-conflict: the Active card and Status = Completed, which cannot match the same record
    onApply: (sid) => { if (sid === 'l-conflict') setO((s) => ({ ...s, sf: 'active', f: { ...s.f, status: 'completed' }, page: 1 })); },
    onUndo: (sid) => { if (sid === 'l-conflict') setO((s) => ({ ...s, sf: '', f: { ...s.f, status: '' } })); },
    onChange: () => { setPgErr(null); setSortErr(false); load(); },
  }) : undefined), [registerHooks, load]);

  const env = useMemo(() => ({ opps: D.OPPS, acts: D.ACTS, customers: D.CUS, rxdec: HD.rxdec, catalog: HD.catalog, lang: prefs.lang }), [D, HD, prefs.lang, rev]);
  const rxEnv = useMemo<RxEnv>(() => ({ lang: prefs.lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) }), [HD, D, prefs.lang, rev]);
  const rxCache = useRef(new Map<string, ReturnType<typeof rxFor>>());
  useEffect(() => { rxCache.current.clear(); }, [rxEnv]);
  const rx = useCallback((o: OppRow) => { let r = rxCache.current.get(o.id); if (!r) { r = rxFor(o, rxEnv); rxCache.current.set(o.id, r); } return r; }, [rxEnv]);

  const fx = { noresult: fxFlag('noresult'), conflict: fxFlag('conflict'), dup: fxFlag('dup') };
  const all = useMemo(() => (list.status === 'ok' ? olist(list.rows, O, env, fx.noresult) : []), [list, O, env, fx.noresult]);
  const ex = useExportOptional();
  const exSrc = () => ({ all, sel: O.sel, filtState: { q: O.q, f: O.f as unknown as Record<string, string>, sf: O.sf }, tbl: 'otbl' });
  const exportIds = (ids: string[]) => { if (onExport) onExport(ids); else ex?.open('opps', { ids, sel: true }, exSrc()); };
  const exportAll = () => { if (onExportAll) onExportAll(); else ex?.open('opps', {}, exSrc()); };
  // The page can only be as large as the filtered rows allow (prototype listView clamps ui.o.page).
  const pages = pageOf(all, O.page, O.rpp).pages;
  useEffect(() => { if (O.page > pages) setO((s) => ({ ...s, page: pages })); }, [O.page, pages]);

  const set = (p: Partial<OppListState>) => setO((s) => ({ ...s, ...p }));
  const perms = { take: roleHas(role, 'opp.take'), canTake: can(role, 'opp.take', af), assign: roleHas(role, 'opp.assign'), canAssign: can(role, 'opp.assign', af), dismiss: roleHas(role, 'opp.dismiss'), canDismiss: can(role, 'opp.dismiss', af), export: roleHas(role, 'export'), canExport: can(role, 'export', af) };
  const guard = (perm: string) => { if (!can(role, perm, af)) { log?.denied(perm); toast(t('perm.action')); return false; } return true; };
  const ids = () => [...O.sel];
  // Take Action (prototype 'rowact' take -> initTake): the same drawer and save flow as the detail page. `onTake` stays an observer.
  const tf = useTakeFlow({ HD, Dref, mutate, role, sessName: sess?.name ?? null, gone: false, noteam: false, canTake: perms.canTake, canAssign: perms.canAssign, canTakeOpp: (z) => canTakeOpp(z, { ...NO_FLAGS, awaiting: xrAwaiting(HD.exec, z.id) }) });
  const takeRow = (id: string) => {
    if (!guard('opp.take')) return;
    const o = Dref.current.OPPS.find((x) => x.id === id), row = all.find((x) => x.id === id);
    if (!o || row?.noowner || !canTakeOpp(o, { ...NO_FLAGS, awaiting: xrAwaiting(HD.exec, o.id) })) return;
    tf.openTake(o); onTake?.(id);
  };
  const doRow = (a: string, id: string) => {
    setMenu(null);
    if (!guard(permOf(a))) return;
    if (a === 'assign') openAsg([id]); else if (a === 'dismiss') openDis([id]); else if (a === 'export') exportIds([id]);
  };
  const openAsg = (ids: string[]) => {
    if (!guard('opp.assign')) return;
    const G = asgOpen(ids, D.OPPS);
    if (!G) { toast(t('asg.none')); return; }
    setAsg(G); onAssign?.(ids);
  };
  const saveAsg = () => {
    if (!asg || !guard('opp.assign')) return;
    const G = { ...asg, touched: true, err: '' };
    if (!G.rm) { setAsg(G); return; }
    const r = asgApply(G, Dref.current.OPPS, Dref.current.ACTS);
    if (r.err) { setAsg({ ...G, err: r.err }); return; }
    const taken = G.ids.filter((id) => { const o = Dref.current.OPPS.find((x) => x.id === id); return !!o && isActive(o); });
    taken.forEach((id) => log?.write({ cat: 'biz', a: 'assign', o: { t: 'opp', id }, m: { to: G.rm } }));
    mutate((d) => { const x = asgApply(G, d.seed.OPPS, d.seed.ACTS); d.seed = { ...d.seed, OPPS: x.opps, ACTS: x.acts }; });
    setO((s) => ({ ...s, sel: new Set() })); setAsg(null);
    toast(fill(t('asg.done'), { n: r.n, rm: G.rm }));
  };
  const openDis = (ids: string[]) => {
    if (!guard('opp.dismiss')) return;
    const Dm = disOpen(ids, D.OPPS, role, sess?.name ?? null, af);
    if (!Dm) { toast(t('dis.none')); return; }
    setDis(Dm); onDismiss?.(ids);
  };
  const saveDis = () => {
    if (!dis || !guard('opp.dismiss')) return;
    const Dm = { ...dis, touched: true };
    if (!Dm.reason) { setDis(Dm); return; }
    const r = disApply(Dm, Dref.current.OPPS);
    Dm.ids.filter((id) => { const o = Dref.current.OPPS.find((x) => x.id === id); return !!o && isActive(o); }).forEach((id) => log?.write({ cat: 'biz', a: 'dismiss', o: { t: 'opp', id }, m: { r: Dm.reason } }));
    mutate((d) => { d.seed = { ...d.seed, OPPS: disApply(Dm, d.seed.OPPS).opps }; });
    setO((s) => ({ ...s, sel: new Set() })); setDis(null);
    toast(fill(t('dis.done'), { n: r.n }));
  };
  const page = (v: PgTarget) => {
    if (fxFlag('pagefail')) { setPgErr(String(v)); return; }
    setPgErr(null); set({ page: pgTarget(v, O.page, pages) });
  };
  // Table: Assign / Export / Dismiss for the roles that have them. Kanban: only Export and Dismiss (never for closed cards).
  const rowMenu = (id: string): (readonly [string, string])[] => {
    if (!kanban) return MENU_ITEMS.filter((x) => roleHas(role, permOf(x[0])));
    const o = all.find((x) => x.id === id);
    return o ? kbMenu(o.status, perms).map((a) => [a, KB_MENU_ICON[a]!] as const) : [];
  };
  const actions: OppListActions = {
    onField: (v) => set({ field: v as OppListState['field'], page: 1 }), onQuery: (v) => set({ q: v, page: 1 }), onClearQuery: () => { set({ q: '', page: 1 }); document.getElementById('oq')?.focus(); },
    onFilters: () => setDrawer('filter'), onCols: () => setDrawer('cols'), onExport: () => { if (guard('export')) exportAll(); },
    onBulk: (a) => { if (a === 'clear') { set({ sel: new Set() }); return; } if (!guard(permOf(a))) return; if (a === 'export') exportIds(ids()); else if (a === 'assign') openAsg(ids()); else openDis(ids()); },
    onSel: (id, on) => setO((s) => { const x = new Set(s.sel); if (on) x.add(id); else x.delete(id); return { ...s, sel: x }; }),
    onSelAll: (on) => setO((s) => { const x = new Set(s.sel); all.forEach((o) => (on ? x.add(o.id) : x.delete(o.id))); return { ...s, sel: x }; }),
    onTake: takeRow,
    onRow: (a, id) => doRow(a, id),
    onMenu: (id, el) => {
      if (menu && menu.id === id) { setMenu(null); return; }
      const n = rowMenu(id).length, r = el.getBoundingClientRect();
      setMenu({ id, ...menuTop(r, n, window.innerHeight, window.innerWidth) });
    },
    onPage: page, onRpp: (n) => set({ rpp: n, page: 1 }),
    onOrder: (k, d) => { if (fxFlag('sortfail')) { setSortErr(true); setRebuild((x) => x + 1); return; } setSortErr(false); set({ order: [k, d], page: 1 }); },
    onClear: () => { sc?.drop('l-noresult', 'l-conflict'); set({ sf: '', q: '', f: emptyFilters(), page: 1 }); },
    onRefresh: () => { sc?.heal('opportunity-list'); load(); },
    onRetryLoad: () => { sc?.heal('opportunity-list'); load(); },
    onRetryPage: () => { sc?.heal('opportunity-list'); const v = pgErr; setPgErr(null); if (v) set({ page: pgTarget(v as PgTarget, O.page, pages) }); },
    onRetrySort: () => { sc?.heal('opportunity-list'); setSortErr(false); },
    onDtFail: () => setDtFail(true),
  };
  return (
    <>
      <OppListView state={{ ...O, view }} status={list.status} err={list.err} rows={list.rows} all={all} env={env} fx={fx} perms={perms} rx={rx} pgErr={pgErr} sortErr={sortErr} dtFail={dtFail} rebuild={rebuild} dtLib={dtLib} actions={actions} />
      {drawer === 'filter' ? <FilterDrawer f={O.f} role={role} sessName={sess?.name ?? null} onChange={(k: keyof OppFilters, v) => setO((s) => ({ ...s, f: { ...s.f, [k]: v }, page: 1 }))} onReset={() => set({ sf: '', f: emptyFilters(), page: 1 })} onClose={() => setDrawer(null)} /> : null}
      {drawer === 'cols' ? <ColsDrawer cols={O.cols} onToggle={(k, on) => setO((s) => ({ ...s, cols: { ...s.cols, [k]: on } }))} onReset={() => set({ cols: defaultCols() })} onClose={() => setDrawer(null)} /> : null}
      {asg ? <AssignDrawer G={asg} opps={D.OPPS} customers={D.CUS} team={teamMembers({ noteam: fxFlag('noteam') }, sess?.name)} canAssign={perms.canAssign} onChange={(p) => setAsg((c) => (c ? { ...c, ...p } : c))} onClose={() => setAsg(null)} onSave={saveAsg} /> : null}
      {dis ? <DismissDrawer D={dis} opps={D.OPPS} customers={D.CUS} canDismiss={perms.canDismiss} onChange={(p) => setDis((c) => (c ? { ...c, ...p } : c))} onClose={() => setDis(null)} onSave={saveDis} /> : null}
      {tf.drawer}
      {menu ? <ActionMenu pos={menu} items={rowMenu(menu.id)} perm={(a) => can(role, permOf(a), af)} onPick={doRow} onClose={() => setMenu(null)} /> : null}
    </>
  );
}
