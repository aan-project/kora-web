// The `analytics` route (prototype loadAn + pageHead('analytics') + the Analytics click / change handlers).
// Loading goes through the scenario API like the prototype (api('analytics'), version-guarded). Export is a hook (Export drawer arrives in M9 9.3).
import { rxPerf } from '../../domain/home/data.ts';
import { useRemembered } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import type { ChartCtor } from '../../design-system/adapters/chartTypes';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { anPeriod, initialAn, initialRmTable, perApply, resetAn, rmRows, type AnState, type RmTableState } from '../../domain/analytics/anState.ts';
import type { FLink, PerfEnv } from '../../domain/analytics/perf.ts';
import { dAdd } from '../../domain/data/dates.ts';
import { emptyActFilters, type ActListState } from '../../domain/activities/list.ts';
import { emptyCustFilters } from '../../domain/custList.ts';
import { createHomeData, type HomeData } from '../../domain/home/data.ts';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { emptyFilters, pageOf, queueOppSeed } from '../../domain/opportunities';
import { clearAnSeed, peekAnSeed, queueActSeed, queueCustSeed } from '../../domain/listSeeds.ts';
import { can, permOf, roleHas } from '../../domain/roles/access.ts';
import { type RxEnv } from '../../domain/rx';
import { TODAY } from '../../domain/time.ts';
import { SCEN } from '../../scenarios/registry';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { menuTop, ActionMenu, type RowMenuPos } from '../opportunities/OppDrawers';
import { useExportOptional } from '../export/ExportProvider';
import { AnFilterDrawer } from './AnFilterDrawer';
import { TeamColsDrawer } from './AnTeamTable';
import { AnHead, AnalyticsView, type AnStatus } from './AnalyticsView';
import { useLogOptional } from '../log/LogProvider';

export interface AnalyticsPageProps {
  homeData?: HomeData; dtLib?: DtLib | null; chartLib?: ChartCtor; now?: Date;
  /** Export hooks (the Export drawer arrives in M9 9.3). `null` = every row. */
  onExport?: () => void; onExportRms?: (ids: string[] | null) => void;
}
type Drawer = null | 'filter' | 'cols';
const MENU: readonly (readonly [string, string])[] = [['export', 'file_download']];

export function AnalyticsPage({ homeData, dtLib, chartLib, now, onExport, onExportRms }: AnalyticsPageProps) {
  const { prefs, t } = usePrefs(), { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional(), ex = useExportOptional();
  const app = useAppDataOptional();
  const fallback = useMemo(() => (homeData || app ? null : createHomeData()), [homeData, app]);
  const HD = homeData ?? app?.data ?? (fallback as HomeData), rev = app?.rev ?? 0, D = HD.seed;
  const [A, setA] = useRemembered<AnState>('analytics', () => { const a = initialAn(), ch = peekAnSeed(); return ch ? { ...a, f: { ...a.f, ch } } : a; }, () => { const ch = peekAnSeed(); return ch ? { f: { ...initialAn().f, ch } } as Partial<AnState> : null; }), [O, setO] = useRemembered<RmTableState>('analytics-rm', initialRmTable);   // LS-01
  const [st, setSt] = useState<{ status: AnStatus; err: string; meta: { empty: boolean; partial: boolean } }>({ status: 'loading', err: 'error', meta: { empty: false, partial: false } });
  const [chartFail, setChartFail] = useState<Record<string, boolean>>({}), [resetKey, setResetKey] = useState(0), [crit, setCrit] = useState(false);
  const [dtFail, setDtFail] = useState(false), [rebuild, setRebuild] = useState(0), [drawer, setDrawer] = useState<Drawer>(null), [menu, setMenu] = useState<RowMenuPos | null>(null);
  useEffect(() => { clearAnSeed(); }, []);
  const ver = useRef(0), api = sc?.api, activeSet = sc?.active;
  const active = useMemo<ReadonlySet<string>>(() => activeSet ?? new Set<string>(), [activeSet]);
  const noteam = !!sc?.isOn('analytics', 'noteam');

  const env = useMemo<PerfEnv>(() => {
    const rxEnv: RxEnv = { lang: prefs.lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) };
    return { lang: prefs.lang, role, sessName: sess?.name ?? '', flags: { noteam }, active, seed: D, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: now ?? new Date() };
  }, [prefs.lang, role, sess?.name, noteam, active, HD, D, rev, now]);

  const load = useCallback(() => {
    const v = ++ver.current; setChartFail({}); setSt((s) => ({ ...s, status: 'loading' }));
    const make = (fx: (n: string) => boolean) => ({ empty: fx('empty'), partial: fx('partial') });
    const run = api ? api('analytics', make) : Promise.resolve(make(() => false));
    run.then((meta) => { if (v === ver.current) setSt({ status: 'ok', err: '', meta }); }, (e) => { if (v === ver.current) setSt({ status: 'error', err: typeof e === 'string' ? e : 'error', meta: { empty: false, partial: false } }); });
  }, [api]);
  useEffect(() => { load(); return () => { ver.current++; }; }, [load, role, rev]);
  const registerHooks = sc?.registerHooks;
  useEffect(() => (registerHooks ? registerHooks({
    // prototype scApply / scUndo for an-invalid: from = today, to = 30 days ago (reversed range); undo clears both
    onApply: (sid) => { if (sid === 'an-invalid') setA((a) => ({ ...a, f: { ...a.f, from: TODAY, to: dAdd(-30) } })); },
    onUndo: (sid) => { if (sid === 'an-invalid') setA((a) => ({ ...a, f: { ...a.f, from: '', to: '' } })); },
    onChange: () => { load(); },
  }) : undefined), [registerHooks, load]);

  const rows = useMemo(() => rmRows(env, A, O), [env, A, O]);
  const pages = pageOf(rows, O.page, O.rpp).pages;
  useEffect(() => { if (O.page > pages) setO((s) => ({ ...s, page: pages })); }, [O.page, pages]);

  const setR = (p: Partial<RmTableState>) => setO((s) => ({ ...s, ...p }));
  const canExport = can(role, 'export');
  const guard = (perm: string) => { if (!can(role, perm)) { log?.denied(perm); toast(t('perm.action')); return false; } return true; };
  const go = (h: string) => { if (typeof location !== 'undefined') location.hash = h; };
  const retry = () => { sc?.heal('analytics'); setChartFail({}); setResetKey((k) => k + 1); load(); };
  const heal = (x: string) => {   // prototype pmheal: undo every scenario that shares the effect
    const fx = (SCEN.find((s) => s[0] === x) ?? [])[2];
    if (fx) sc?.drop(...SCEN.filter((s) => s[2] === fx).map((s) => s[0]));
  };
  const nav = (l: FLink) => {
    setDrawer(null);
    if (l.to === 'opps') { queueOppSeed({ f: { ...emptyFilters(), type: l.type || '', seg: l.seg || '' }, sf: l.sf || '', q: '', page: 1 }); go('#/opportunities'); }
    else if (l.to === 'acts') { const tab = (l.tab || 'tasks') as ActListState['tab']; queueActSeed({ tab, f: { ...emptyActFilters(), ch: l.ch || '' }, page: 1 }); go('#/activities'); }
    else if (l.to === 'cust') { queueCustSeed({ sf: '', q: '', f: { ...emptyCustFilters(), seg: l.seg || '' }, page: 1 }); go('#/customers'); }
    else if (l.ch) setA((a) => ({ ...a, f: { ...a.f, ch: l.ch as string } }));
  };
  const reset = () => { sc?.drop('an-invalid'); setA(resetAn()); setR({ page: 1 }); };

  const exportRms = (ids: string[] | null) => { if (onExportRms) onExportRms(ids); else ex?.open('kit', ids ? { pre: 'r', ids, sel: true } : { pre: 'r' }, { all: rows, sel: O.sel, filtState: { q: O.q, f: {} }, tbl: 'ktbl-r' }); };
  const team = {
    onField: (v: string) => setR({ field: v, page: 1 }), onQuery: (v: string) => setR({ q: v, page: 1 }), onClearQuery: () => { setR({ q: '', page: 1 }); document.getElementById('kq-r')?.focus(); },
    onFilters: () => setDrawer('filter'), onCols: () => setDrawer('cols'), onExport: () => { if (guard('export')) exportRms(null); },
    onBulk: (a: 'export' | 'clear') => { if (a === 'clear') { setR({ sel: new Set() }); return; } if (guard('export')) exportRms([...O.sel]); },
    onSel: (id: string, on: boolean) => setO((s) => { const x = new Set(s.sel); if (on) x.add(id); else x.delete(id); return { ...s, sel: x }; }),
    onSelAll: (on: boolean) => setO((s) => { const x = new Set(s.sel); rows.forEach((r) => (on ? x.add(r.rm) : x.delete(r.rm))); return { ...s, sel: x }; }),
    onPage: (v: PgTarget) => setR({ page: pgTarget(v, O.page, pages) }), onRpp: (n: number) => setR({ rpp: n, page: 1 }), onOrder: (k: string, d: 'asc' | 'desc') => setR({ order: [k, d], page: 1 }),
    onClear: () => setR({ q: '', page: 1 }),
    onOpps: (rm: string) => { queueOppSeed({ f: { ...emptyFilters(), rm }, sf: '', q: '', page: 1 }); go('#/opportunities'); },
    onCust: (rm: string) => { queueCustSeed({ sf: '', q: '', f: { ...emptyCustFilters(), rm }, page: 1 }); go('#/customers'); },
    onRow: (a: 'export', rm: string) => { if (a === 'export' && guard(permOf(a))) exportRms([rm]); },
    onMenu: (rm: string, el: HTMLElement) => {
      if (menu && menu.id === rm) { setMenu(null); return; }
      const n = MENU.filter((x) => roleHas(role, permOf(x[0]))).length, r = el.getBoundingClientRect();
      setMenu({ id: rm, ...menuTop(r, n, window.innerHeight, window.innerWidth) });
    },
    onDtFail: () => { setDtFail(true); setRebuild((x) => x + 1); },
  };
  const perf = { onNav: nav, onHeal: heal, onCrit: () => setCrit((c) => !c) };
  const period = (v: string) => setA((a) => perApply(a, v));
  return (
    <>
      <AnHead A={A} env={env} onPeriod={period} onFilters={() => setDrawer('filter')} onExport={() => { if (guard('export') && !anPeriod(A).err) { if (onExport) onExport(); else ex?.open('an', {}, { A }); } }} />
      <AnalyticsView env={env} A={A} status={st.status} err={st.err} meta={st.meta} chartFail={chartFail} chartScn={!!sc?.isOn('analytics', 'chart')} noteamScn={noteam} crit={crit} resetKey={resetKey} chartLib={chartLib}
        HD={HD} rmRows={rows} rmState={O} dtFail={dtFail} rebuild={rebuild} dtLib={dtLib} canExport={canExport} perf={perf} team={team}
        onRetry={retry} onReset={reset} onChartFail={(id) => setChartFail((c) => (c[id] ? c : { ...c, [id]: true }))} />
      {drawer === 'filter' ? <AnFilterDrawer A={A} env={env} actions={{ onPeriod: period, onFilter: (k, v) => setA((a) => ({ ...a, f: { ...a.f, [k]: v } })), onDate: (k, v) => setA((a) => ({ ...a, f: { ...a.f, [k]: v } })), onReset: reset, onClose: () => setDrawer(null) }} /> : null}
      {drawer === 'cols' ? <TeamColsDrawer cols={O.cols} onToggle={(k, on) => setO((s) => ({ ...s, cols: { ...s.cols, [k]: on } }))} onReset={() => setR({ cols: initialRmTable().cols })} onClose={() => setDrawer(null)} /> : null}
      {menu ? <ActionMenu pos={menu} items={MENU.filter((x) => roleHas(role, permOf(x[0])))} perm={(a) => can(role, permOf(a))} onPick={(a, id) => { setMenu(null); if (a === 'export' && guard(permOf(a))) exportRms([id]); }} onClose={() => setMenu(null)} /> : null}
    </>
  );
}
export const AnalyticsRoute = AnalyticsPage;
