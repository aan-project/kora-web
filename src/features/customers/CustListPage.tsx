// The `customers` list route (prototype custListView + loadCList + the Kit click / change handlers for the customer table).
// Loading goes through the scenario API like the prototype (api('customer-list'), version-guarded). Export and Add to audience are optional callbacks
// (Reports M9 / Marketing M10 own those flows); `cust-opps` hands the customer's name to the Opportunities list.
import { loadCols, saveCols } from '../../lib/colPrefs';
import { useRemembered } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { clist, cApplyStat, defaultCustCols, emptyCustFilters, initialCustList, loadCustRows, type CustListState, type CustRow } from '../../domain/custList.ts';
import { clearCustSeed, peekCustSeed } from '../../domain/listSeeds.ts';
import { createHomeData, type HomeData } from '../../domain/home/data.ts';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { pageOf, queueOppSeed } from '../../domain/opportunities';
import { can, permOf, roleHas } from '../../domain/roles/access.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useExportOptional } from '../export/ExportProvider';
import { useMarketingOptional } from '../marketing/MarketingProvider';
import { menuTop, ActionMenu, type RowMenuPos } from '../opportunities/OppDrawers';
import { CustColsDrawer, CustFilterDrawer } from './CustDrawers';
import { CustListView, type CustListActions, type CustListStatus } from './CustListView';
import { useLogOptional } from '../log/LogProvider';

export interface CustListPageProps {
  homeData?: HomeData; dtLib?: DtLib | null;
  onAudience?: (ids: string[]) => void; onExport?: (ids: string[]) => void; onExportAll?: () => void;
}
type Drawer = null | 'filter' | 'cols';
const MENU: readonly (readonly [string, string])[] = [['audience', 'group_add'], ['export', 'file_download']];

export function CustListPage({ homeData, dtLib, onAudience, onExport, onExportAll }: CustListPageProps) {
  const { prefs, t } = usePrefs(), { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional();
  const app = useAppDataOptional();
  const fallback = useMemo(() => (homeData || app ? null : createHomeData()), [homeData, app]);
  const HD = homeData ?? app?.data ?? (fallback as HomeData), rev = app?.rev ?? 0, D = HD.seed;
  const [O, setO] = useRemembered<CustListState>('cust', () => { const i = initialCustList(); return { ...i, cols: loadCols('cust', i.cols), ...(peekCustSeed() ?? {}) }; }, peekCustSeed);   // LS-01: back from a customer returns to the same tab, filters and page
  useEffect(() => { saveCols('cust', O.cols); }, [O.cols]);
  useEffect(() => { clearCustSeed(); }, []);
  const [list, setList] = useState<{ status: CustListStatus; rows: CustRow[]; err: string }>({ status: 'loading', rows: [], err: 'error' });
  const [dtFail, setDtFail] = useState(false), [rebuild, setRebuild] = useState(0), [drawer, setDrawer] = useState<Drawer>(null), [menu, setMenu] = useState<RowMenuPos | null>(null);
  const ver = useRef(0), isOn = sc?.isOn, api = sc?.api;
  const fxFlag = (f: string) => !!isOn?.('customer-list', f);

  const load = useCallback(() => {
    const v = ++ver.current; setList((l) => ({ ...l, status: 'loading' }));
    const make = (fx: (n: string) => boolean) => loadCustRows(D.CUS, role, sess?.name ?? null, { empty: fx('empty'), noowner: fx('noowner'), partial: fx('partial'), dup: fx('dup') });
    const run = api ? api('customer-list', make) : Promise.resolve(make(() => false));
    run.then((rows) => { if (v === ver.current) setList({ status: 'ok', rows, err: '' }); }, (e) => { if (v === ver.current) setList({ status: 'error', rows: [], err: typeof e === 'string' ? e : 'error' }); });
  }, [api, D, role, sess?.name, rev]);
  useEffect(() => { load(); return () => { ver.current++; }; }, [load]);
  const registerHooks = sc?.registerHooks;
  useEffect(() => (registerHooks ? registerHooks({
    // prototype scApply / scUndo for cl-conflict: Re-engagement quick filter and Status = Inactive
    onApply: (sid) => { if (sid === 'cl-conflict') setO((s) => ({ ...s, sf: 'reeng', f: { ...s.f, status: 'inactive' }, page: 1 })); },
    onUndo: (sid) => { if (sid === 'cl-conflict') setO((s) => ({ ...s, sf: '', f: { ...s.f, status: '' } })); },
    onChange: () => { load(); },
  }) : undefined), [registerHooks, load]);

  const fx = { noresult: fxFlag('noresult'), conflict: fxFlag('conflict'), dup: fxFlag('dup') };
  const all = useMemo(() => (list.status === 'ok' ? clist(list.rows, O, D.OPPS, fx) : []), [list, O, D.OPPS, fx.noresult, fx.conflict, fx.dup]);
  const ex = useExportOptional(), mkt = useMarketingOptional();
  const exSrc = () => ({ all, sel: O.sel, filtState: { q: O.q, f: O.f as unknown as Record<string, string>, sf: O.sf }, tbl: 'ktbl-c' });
  const exportIds = (ids: string[]) => { if (onExport) onExport(ids); else ex?.open('cust', { ids, sel: true }, exSrc()); };
  const exportAll = () => { if (onExportAll) onExportAll(); else ex?.open('cust', {}, exSrc()); };
  const addAud = (ids: string[]) => { if (onAudience) onAudience(ids); else mkt?.openToAud(ids, () => setO((s) => ({ ...s, sel: new Set() }))); };
  const pages = pageOf(all, O.page, O.rpp).pages;
  useEffect(() => { if (O.page > pages) setO((s) => ({ ...s, page: pages })); }, [O.page, pages]);

  const set = (p: Partial<CustListState>) => setO((s) => ({ ...s, ...p }));
  const perms = { export: roleHas(role, 'export'), canExport: can(role, 'export'), audience: roleHas(role, permOf('audience')), canAudience: can(role, permOf('audience')) };
  const guard = (perm: string) => { if (!can(role, perm)) { log?.denied(perm); toast(t('perm.action')); return false; } return true; };
  const doRow = (a: string, id: string) => {
    setMenu(null);
    if (!guard(permOf(a))) return;
    if (a === 'audience') addAud([id]); else if (a === 'export') exportIds([id]);
  };
  const actions: CustListActions = {
    onField: (v) => set({ field: v as CustListState['field'], page: 1 }), onQuery: (v) => set({ q: v, page: 1 }), onClearQuery: () => { set({ q: '', page: 1 }); document.getElementById('kq-c')?.focus(); },
    onStat: (k) => setO((s) => cApplyStat(s, k)),
    onFilters: () => setDrawer('filter'), onCols: () => setDrawer('cols'), onExport: () => { if (guard('export')) exportAll(); },
    onBulk: (a) => {
      if (a === 'clear') { set({ sel: new Set() }); return; }
      if (!guard(permOf(a))) return;
      const ids = [...O.sel];
      if (a === 'export') exportIds(ids); else addAud(ids);
    },
    onSel: (id, on) => setO((s) => { const x = new Set(s.sel); if (on) x.add(id); else x.delete(id); return { ...s, sel: x }; }),
    onSelAll: (on) => setO((s) => { const x = new Set(s.sel); all.forEach((c) => (on ? x.add(c.id) : x.delete(c.id))); return { ...s, sel: x }; }),
    onOpps: (id) => {
      const c = D.CUS.find((x) => x.id === id);
      if (c) queueOppSeed({ q: c.name, field: 'cust', page: 1 });
      if (typeof location !== 'undefined') location.hash = '#/opportunities';
    },
    onMenu: (id, el) => {
      if (menu && menu.id === id) { setMenu(null); return; }
      const n = MENU.filter((x) => roleHas(role, permOf(x[0]))).length, r = el.getBoundingClientRect();
      setMenu({ id, ...menuTop(r, n, window.innerHeight, window.innerWidth) });
    },
    onPage: (v: PgTarget) => set({ page: pgTarget(v, O.page, pages) }), onRpp: (n) => set({ rpp: n, page: 1 }),
    onOrder: (k, d) => set({ order: [k, d], page: 1 }),
    onClear: () => { sc?.drop('cl-noresult', 'cl-conflict'); set({ sf: '', q: '', f: emptyCustFilters(), page: 1 }); },
    onReset: () => set({ sf: '', f: emptyCustFilters(), page: 1 }),
    onRefresh: () => { sc?.heal('customer-list'); load(); },
    onRetryLoad: () => { sc?.heal('customer-list'); load(); },
    onDtFail: () => { setDtFail(true); setRebuild((x) => x + 1); },
  };
  return (
    <>
      <CustListView state={O} status={list.status} err={list.err} rows={list.rows} all={all} opps={D.OPPS} lang={prefs.lang} fx={fx} perms={perms} dtFail={dtFail} rebuild={rebuild} dtLib={dtLib} actions={actions} />
      {drawer === 'filter' ? <CustFilterDrawer f={O.f} role={role} sessName={sess?.name ?? null} onChange={(k, v) => setO((s) => ({ ...s, f: { ...s.f, [k]: v }, page: 1 }))} onReset={actions.onReset} onClose={() => setDrawer(null)} /> : null}
      {drawer === 'cols' ? <CustColsDrawer cols={O.cols} onToggle={(k, on) => setO((s) => ({ ...s, cols: { ...s.cols, [k]: on } }))} onReset={() => set({ cols: defaultCustCols() })} onClose={() => setDrawer(null)} /> : null}
      {menu ? <ActionMenu pos={menu} items={MENU.filter((x) => roleHas(role, permOf(x[0])))} perm={(a) => can(role, permOf(a))} onPick={doRow} onClose={() => setMenu(null)} /> : null}
    </>
  );
}
