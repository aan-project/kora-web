// The `marketing` route (prototype pageHead('marketing') + marketingView + the kit handlers kitAct / kitDrawer / rowAction for sg, br, rq).
// Records live in `HD.mkt`; saving, the drawers and the row actions that change records are the MarketingProvider's. List state is per page visit (disclosed).
import { useRemembered } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { initialKit, kitList, mktMenuItems, type KitPre, type KitState } from '../../domain/marketing';
import { createHomeData, type HomeData } from '../../domain/home/data.ts';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { can, permOf, roleHas } from '../../domain/roles/access.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useExportOptional } from '../export/ExportProvider';
import { menuTop, ActionMenu, type RowMenuPos } from '../opportunities/OppDrawers';
import { KitColsDrawer, KitFilterDrawer, type KitActions } from './KitTable';
import { MarketingView, MwHead, type MwTab } from './MarketingView';
import { useMarketingOptional } from './MarketingProvider';
import { useLogOptional } from '../log/LogProvider';

/** The tab of the workspace is kept for the session, so that the person comes back to it from a form page (rule NV-04, DK-01). */
const TAB_KEY = 'kora.react.mkt.tab';
const readTab = (): MwTab => { try { const v = sessionStorage.getItem(TAB_KEY); return v === 'briefs' || v === 'requests' ? v : 'segments'; } catch { return 'segments'; } };
export interface MarketingPageProps { homeData?: HomeData; dtLib?: DtLib | null }
type Dr = null | { kind: 'filter' | 'cols'; pre: KitPre };
const DANGER = ['dismiss', 'archive', 'cancelBrief'] as const;

export function MarketingPage({ homeData, dtLib }: MarketingPageProps) {
  const { prefs, t } = usePrefs(), lang = prefs.lang, { role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional(), ex = useExportOptional(), mkt = useMarketingOptional();
  const app = useAppDataOptional();
  const fallback = useMemo(() => (homeData || app ? null : createHomeData()), [homeData, app]);
  const HD = homeData ?? app?.data ?? (fallback as HomeData), rev = app?.rev ?? 0, D = HD.seed, mk = HD.mkt;
  const [tab, setTabState] = useState<MwTab>(readTab);
  const setTab = (v: MwTab) => { try { sessionStorage.setItem(TAB_KEY, v); } catch { /* the tab is a convenience */ } setTabState(v); };
  const [S, setS] = useRemembered<Record<KitPre, KitState>>('marketing', () => ({ sg: initialKit('sg'), br: initialKit('br'), rq: initialKit('rq') }));   // LS-01
  const [dtFail, setDtFail] = useState(false), [rebuild, setRebuild] = useState(0), [drawer, setDrawer] = useState<Dr>(null), [menu, setMenu] = useState<RowMenuPos | null>(null);
  void rev; // records mutate in place; `rev` re-renders this page after a save
  const briefDown = !!sc?.isOn('marketing', 'briefdown'), statusDown = !!sc?.isOn('marketing', 'statusdown');
  const guard = useCallback((perm: string) => { if (!can(role, perm)) { log?.denied(perm); toast(t('perm.action')); return false; } return true; }, [role, toast, t, log]);
  useEffect(() => { const close = () => { setMenu(null); setDrawer(null); }; window.addEventListener('hashchange', close); return () => window.removeEventListener('hashchange', close); }, []);

  const lists = { sg: kitList('sg', mk, S.sg), br: kitList('br', mk, S.br), rq: kitList('rq', mk, S.rq) } as Record<KitPre, { id: string }[]>;
  const set = (pre: KitPre, p: Partial<KitState>) => setS((s) => ({ ...s, [pre]: { ...s[pre], ...p } }));
  useEffect(() => {   // oracle Kit(): an out-of-range page is clamped to the last page
    (['sg', 'br', 'rq'] as const).forEach((pre) => { const pages = pageOf(lists[pre], S[pre].page, S[pre].rpp).pages; if (S[pre].page > pages) set(pre, { page: pages }); });
  });
  const src = (pre: KitPre) => ({ all: lists[pre], sel: S[pre].sel, filtState: { q: S[pre].q, f: S[pre].f }, tbl: 'ktbl-' + pre });
  const exportKit = (pre: KitPre, ids?: string[]) => { ex?.open('kit', ids ? { pre, ids, sel: true } : { pre }, src(pre)); };
  const menuItems = (id: string) => mktMenuItems(mk, id);
  const doRow = (a: string, id: string) => {
    setMenu(null);
    if (!guard(permOf(a))) return;
    const pre = (id.slice(0, 3) === 'SEG' ? 'sg' : id.slice(0, 3) === 'BRF' ? 'br' : 'rq') as KitPre;
    if (a === 'export') exportKit(pre, [id]);
    else if (a === 'exportAud') mkt?.exportAudience(id);
    else if (a === 'archive' || a === 'restore') mkt?.archiveSeg(id, a === 'archive');
    else if (a === 'cancelBrief') mkt?.cancelBrief(id);
  };
  const actions = (pre: KitPre): KitActions => {
    const O = S[pre], pages = pageOf(lists[pre], O.page, O.rpp).pages;
    return {
      onField: (v) => set(pre, { field: v, page: 1 }), onQuery: (v) => set(pre, { q: v, page: 1 }), onClearQuery: () => { set(pre, { q: '', page: 1 }); document.getElementById('kq-' + pre)?.focus(); },
      onFilters: () => setDrawer({ kind: 'filter', pre }), onCols: () => setDrawer({ kind: 'cols', pre }),
      onExport: () => { if (guard('export')) exportKit(pre); },
      onBulk: (a) => { if (a === 'clear') { set(pre, { sel: new Set() }); return; } if (!guard(permOf(a))) return; exportKit(pre, [...O.sel]); },
      onSel: (id, on) => setS((s) => { const x = new Set(s[pre].sel); if (on) x.add(id); else x.delete(id); return { ...s, [pre]: { ...s[pre], sel: x } }; }),
      onSelAll: (on) => setS((s) => { const x = new Set(s[pre].sel); lists[pre].forEach((r) => (on ? x.add(r.id) : x.delete(r.id))); return { ...s, [pre]: { ...s[pre], sel: x } }; }),
      onPage: (v: PgTarget) => set(pre, { page: pgTarget(v, O.page, pages) }), onRpp: (n) => set(pre, { rpp: n, page: 1 }), onOrder: (k, d) => set(pre, { order: [k, d], page: 1 }),
      onClear: () => set(pre, { sf: '', q: '', f: Object.fromEntries(Object.keys(O.f).map((k) => [k, ''])), page: 1 }),
      onMenu: (id, el) => {
        if (menu && menu.id === id) { setMenu(null); return; }
        const n = menuItems(id).filter((x) => roleHas(role, permOf(x[0]))).length, r = el.getBoundingClientRect();
        setMenu({ id, ...menuTop(r, n, window.innerHeight, window.innerWidth) });
      },
      onDtFail: () => { setDtFail(true); setRebuild((x) => x + 1); },
      onEditSeg: (id) => mkt?.openAud({ seg: id }), onBriefFromSeg: (id) => mkt?.openBrief(null, { seg: id }), onOpenBrief: (id) => mkt?.openBrief(id), onOpenReq: (id) => mkt?.openReq(id),
    };
  };
  const tables = { sg: { rows: lists.sg, state: S.sg, actions: actions('sg') }, br: { rows: lists.br, state: S.br, actions: actions('br') }, rq: { rows: lists.rq, state: S.rq, actions: actions('rq') } };
  const retry = () => { sc?.heal('marketing'); setRebuild((x) => x + 1); };
  const dr = drawer;
  return (
    <>
      <MwHead role={role} onAud={() => mkt?.openAud()} onBrief={() => mkt?.openBrief(null)} />
      <MarketingView tab={tab} role={role} lang={lang} seed={D} mkt={mk} briefDown={briefDown} statusDown={statusDown} tables={tables} dtFail={dtFail} rebuild={rebuild} dtLib={dtLib} onTab={setTab} onRetry={retry} />
      {dr && dr.kind === 'filter' ? <KitFilterDrawer pre={dr.pre} state={S[dr.pre]} lang={lang} seed={D} mkt={mk} onFilter={(k, v) => setS((s) => ({ ...s, [dr.pre]: { ...s[dr.pre], f: { ...s[dr.pre].f, [k]: v }, page: 1 } }))} onReset={() => set(dr.pre, { sf: '', f: Object.fromEntries(Object.keys(S[dr.pre].f).map((k) => [k, ''])), page: 1 })} onClose={() => setDrawer(null)} /> : null}
      {dr && dr.kind === 'cols' ? <KitColsDrawer pre={dr.pre} state={S[dr.pre]} lang={lang} seed={D} mkt={mk} onToggle={(k, on) => setS((s) => ({ ...s, [dr.pre]: { ...s[dr.pre], cols: { ...s[dr.pre].cols, [k]: on } } }))} onReset={() => set(dr.pre, { cols: initialKit(dr.pre).cols })} onClose={() => setDrawer(null)} /> : null}
      {menu ? <ActionMenu pos={menu} items={menuItems(menu.id).filter((x) => roleHas(role, permOf(x[0])))} perm={(a) => can(role, permOf(a))} danger={DANGER} onPick={doRow} onClose={() => setMenu(null)} /> : null}
    </>);
}
export const MarketingRoute = MarketingPage;
