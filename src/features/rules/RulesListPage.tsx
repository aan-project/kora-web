// The `rules` list route (prototype srHead() + srListPage() + the kit handlers kitAct / kitDrawer / srRowAct for the library; the review queue is gone, rule RL-02).
// The rules live in `HD.rules`; every command is the RulesProvider's. List state (tab, search, filters, columns, paging) is per page visit (disclosed).
import { loadCols, saveCols } from '../../lib/colPrefs';
import { useRemembered, useRememberedValue } from '../../lib/listMemory';
import { useCallback, useEffect, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import type { PgTarget } from '../../domain/nav';
import { pgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import type { KitState } from '../../domain/kitState.ts';
import { can, permOf, roleHas } from '../../domain/roles/access.ts';
import { srKitInit, srKitList, srMenuItems, srVisible, type SrKitPre } from '../../domain/rules';
import { menuTop, ActionMenu, type RowMenuPos } from '../opportunities/OppDrawers';
import { RulesColsDrawer, RulesFilterDrawer, type RulesKitActions } from './RulesKitTable';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useRulesOptional } from './RulesProvider';
import { RulesListHead, RulesListView, type RulesTab } from './RulesListView';

type Dr = null | { kind: 'filter' | 'cols'; pre: SrKitPre };
const DANGER = ['dismiss', 'archive', 'cancelBrief', 'srDiscard', 'srDelete', 'srArchive', 'srReject'] as const;

export function RulesListPage({ dtLib }: { dtLib?: DtLib | null }) {
  const { prefs } = usePrefs(), lang = prefs.lang, { role } = useSession(), R = useRulesOptional();
  void lang;
  const [tab, setTab] = useRememberedValue<RulesTab>('rules-tab', 'lib'), [S, setS] = useRemembered<Record<SrKitPre, KitState>>('rules', () => { const a = srKitInit('sr'); return { sr: { ...a, cols: loadCols('rules-sr', a.cols) } }; });   // LS-01
  useEffect(() => { saveCols('rules-sr', S.sr.cols); }, [S.sr.cols]);
  const [dtFail, setDtFail] = useState(false), [rebuild, setRebuild] = useState(0), [drawer, setDrawer] = useState<Dr>(null), [menu, setMenu] = useState<RowMenuPos | null>(null);
  useEffect(() => { const close = () => { setMenu(null); setDrawer(null); }; window.addEventListener('hashchange', close); return () => window.removeEventListener('hashchange', close); }, []);
  const sc = useScenarioOptional();
  useEffect(() => {   // the QA panel lists the daily run's scenarios while the Monitoring tab is open (rule RN-14)
    sc?.setScreenHint(tab === 'mon' ? 'rules-monitoring' : null);
    return () => sc?.setScreenHint(null);
  }, [tab, sc?.setScreenHint]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = R?.ctx();
  const resetN = R?.resetN ?? 0;
  useEffect(() => {   // srReset clears the search, the field and the filters of both tables
    if (!resetN) return;
    const blank = (k: KitState): KitState => ({ ...k, sf: '', q: '', page: 1, f: Object.fromEntries(Object.keys(k.f).map((x) => [x, ''])) });
    setS((x) => ({ sr: blank(x.sr) }));
  }, [resetN]);
  const set = useCallback((pre: SrKitPre, p: Partial<KitState>) => setS((s) => ({ ...s, [pre]: { ...s[pre], ...p } })), []);
  useEffect(() => {   // an out-of-range page is clamped to the last page (oracle Kit())
    if (!ctx) return;
    (['sr'] as const).forEach((pre) => { const pages = pageOf(srKitList(pre, S[pre], ctx), S[pre].page, S[pre].rpp).pages; if (S[pre].page > pages) set(pre, { page: pages }); });
  });
  if (!R || !ctx) return null;
  const menuItems = (id: string) => srMenuItems(R.rules.find((r) => r.id === id), ctx.role, ctx.actor, R.rules);
  const visible = () => menuItems(menu ? menu.id : '').filter((x) => roleHas(role, permOf(x[0])));
  const actions = (pre: SrKitPre): RulesKitActions => {
    const O = S[pre], pages = pageOf(srKitList(pre, O, ctx), O.page, O.rpp).pages;
    return {
      onField: (v) => set(pre, { field: v, page: 1 }), onQuery: (v) => set(pre, { q: v, page: 1 }), onClearQuery: () => { set(pre, { q: '', page: 1 }); document.getElementById('kq-' + pre)?.focus(); },
      onFilters: () => setDrawer({ kind: 'filter', pre }), onCols: () => setDrawer({ kind: 'cols', pre }),
      onPage: (v: PgTarget) => set(pre, { page: pgTarget(v, O.page, pages) }), onRpp: (n) => set(pre, { rpp: n, page: 1 }), onOrder: (k, d) => set(pre, { order: [k, d], page: 1 }),
      onClear: () => set(pre, { sf: '', q: '', f: Object.fromEntries(Object.keys(O.f).map((k) => [k, ''])), page: 1 }),
      onMenu: (id, el) => {
        if (menu && menu.id === id) { setMenu(null); return; }
        const n = menuItems(id).filter((x) => roleHas(role, permOf(x[0]))).length, r = el.getBoundingClientRect();
        setMenu({ id, ...menuTop(r, n, window.innerHeight, window.innerWidth) });
      },
      onDtFail: () => { setDtFail(true); setRebuild((x) => x + 1); },
      onResult: (id) => R.openResult(id), menuOf: (id) => menuItems(id).filter((x) => roleHas(role, permOf(x[0]))), onRow: (a, id) => R.rowAct(a, id), onGo: (id, t) => R.go(id, t),
    };
  };
  const dr = drawer, acts = { sr: actions('sr') };
  const anyRule = R.rules.some((r) => srVisible(r, ctx.role, ctx.actor));
  return (
    <>
      <RulesListHead role={role} anyRule={anyRule} empty={ctx.fx('srempty')} onNew={R.newRule} />
      <RulesListView ctx={ctx} tab={tab} kit={S} actions={acts} recovered={R.recovered} dtFail={dtFail} rebuild={rebuild} dtLib={dtLib} onTab={setTab} onRecOk={R.dismissRecovered} onNew={R.newRule} />
      {dr && dr.kind === 'filter' ? <RulesFilterDrawer pre={dr.pre} state={S[dr.pre]} onFilter={(k, v) => setS((s) => ({ ...s, [dr.pre]: { ...s[dr.pre], f: { ...s[dr.pre].f, [k]: v }, page: 1 } }))} onReset={() => set(dr.pre, { sf: '', f: Object.fromEntries(Object.keys(S[dr.pre].f).map((k) => [k, ''])), page: 1 })} onClose={() => setDrawer(null)} /> : null}
      {dr && dr.kind === 'cols' ? <RulesColsDrawer pre={dr.pre} state={S[dr.pre]} onToggle={(k, on) => setS((s) => ({ ...s, [dr.pre]: { ...s[dr.pre], cols: { ...s[dr.pre].cols, [k]: on } } }))} onReset={() => set(dr.pre, { cols: srKitInit(dr.pre).cols })} onClose={() => setDrawer(null)} /> : null}
      {menu ? <ActionMenu pos={menu} items={visible()} perm={(a) => can(role, permOf(a))} danger={DANGER} onPick={(a, id) => { setMenu(null); R.rowAct(a, id); }} onClose={() => setMenu(null)} /> : null}
    </>);
}
export const RulesRoute = RulesListPage;
