// Shared by the Analytics tests: builds the environment, state and props the way baseline/golden/analytics.json was captured, and renders the view, head and filter drawer.
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { initialRmTable, perApply, rmRows, emptyAnFilters, type AnState, type RmTableState } from '../../../src/domain/analytics/anState';
import type { PerfEnv } from '../../../src/domain/analytics/perf';
import { RMS } from '../../../src/domain/data/seed';
import { createHomeData } from '../../../src/domain/home/data';
import { can } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { RXW_DEF, type RxEnv } from '../../../src/domain/rx';
import { scOn } from '../../../src/scenarios/model';
import { AnFilterDrawer } from '../../../src/features/analytics/AnFilterDrawer';
import { AnHead, AnalyticsView, type AnViewProps } from '../../../src/features/analytics/AnalyticsView';

export const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
export interface AnCase {
  name: string; role: string; lang: string; per: string; f: Record<string, string>; st: string; err: string; meta: { empty: boolean; partial: boolean }; sc: string[]; crit: boolean; cfail: string[];
  r: { q?: string; rpp?: number; page?: number; cols?: Record<string, number>; sel?: number }; table: string | null; view: string; head: string; drawer: string;
}
const noop = () => undefined;
export const HD = createHomeData();

export function anSetup(c: Pick<AnCase, 'role' | 'lang' | 'per' | 'f' | 'sc' | 'table' | 'r' | 'meta' | 'st' | 'err' | 'crit' | 'cfail'>) {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang, table: c.table ?? 'md' }));
  const active = new Set<string>(c.sc), lang = c.lang as 'en' | 'id', role = c.role as RoleKey, noteam = scOn(active, 'analytics', 'noteam');
  const rxEnv: RxEnv = { lang, flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  const env: PerfEnv = { lang, role, sessName: NAMES[c.role]!, flags: { noteam }, active, seed: HD.seed, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: new Date(2026, 9, 3, 10, 15) };
  const A: AnState = perApply({ per: 'last30', f: emptyAnFilters() }, c.per);
  A.f = { ...A.f, ...c.f };
  const r = c.r, cols = { ...initialRmTable().cols, ...Object.fromEntries(Object.entries(r.cols ?? {}).map(([k, v]) => [k, !!v])) } as RmTableState['cols'];
  const rmState: RmTableState = { ...initialRmTable(), q: r.q ?? '', rpp: r.rpp ?? 10, page: r.page ?? 1, cols, sel: new Set(r.sel ? RMS.slice(0, r.sel) : []) };
  const props: AnViewProps = {
    env, A, status: (c.st === 'idle' ? 'idle' : c.st) as AnViewProps['status'], err: c.err, meta: c.meta, chartFail: Object.fromEntries(c.cfail.map((k) => [k, true])), chartScn: scOn(active, 'analytics', 'chart'), noteamScn: noteam, crit: c.crit, resetKey: 0,
    chartLib: undefined, HD, rmRows: rmRows(env, A, rmState), rmState, dtFail: false, rebuild: 0, dtLib: null, canExport: can(role, 'export'),
    perf: { onNav: noop, onHeal: noop, onCrit: noop },
    team: { onField: noop, onQuery: noop, onClearQuery: noop, onFilters: noop, onCols: noop, onExport: noop, onBulk: noop, onSel: noop, onSelAll: noop, onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onOpps: noop, onCust: noop, onMenu: noop, onDtFail: noop },
    onRetry: noop, onReset: noop, onChartFail: noop,
  };
  return { env, A, props };
}
export const renderView = (c: AnCase): string => renderToStaticMarkup(<PrefsProvider><AnalyticsView {...anSetup(c).props} /></PrefsProvider>);
export const renderHead = (c: AnCase): string => { const s = anSetup(c); return renderToStaticMarkup(<PrefsProvider><AnHead A={s.A} env={s.env} onPeriod={noop} onFilters={noop} onExport={noop} /></PrefsProvider>); };
export const renderDrawer = (c: AnCase): string => { const s = anSetup(c); return renderToStaticMarkup(<PrefsProvider><AnFilterDrawer A={s.A} env={s.env} actions={{ onPeriod: noop, onFilter: noop, onDate: noop, onReset: noop, onClose: noop }} /></PrefsProvider>); };
