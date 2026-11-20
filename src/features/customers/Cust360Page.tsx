// The `customers/:id` route (prototype loadCust + custPage + custHead). Loading goes through the scenario API (api('customer-360'), version-guarded).
// The tab bodies arrive with 8.3 (`tabBody` slot); the History tab, the panels, Take Action (quick actions) and the head are here. Export and Add to audience are hooks until M9 / M10.
import { goBack } from '../../app/routing/navHistory';
import { rxPerf } from '../../domain/home/data.ts';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { withMulti, withoutMulti } from '../../domain/multiOpp.ts';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { LoadingState } from '../../design-system/components/States';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import type { ChartCtor } from '../../design-system/adapters/chartTypes.ts';
import { c360Flags, CTABS, LAZY_TABS, TABFX, type C360Flags } from '../../domain/cust360.ts';
import { initialTx, txList, xApplyStat, emptyTxFilters, defaultTxCols, type TxState } from '../../domain/cust360Tabs.ts';
import { txOf } from '../../domain/data/seed.ts';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { isActive } from '../../domain/data/derive.ts';
import type { Customer } from '../../domain/data/types.ts';
import { createHomeData, type HomeData } from '../../domain/home/data.ts';
import { lgHistFor, lgSeed, type LogEnv } from '../../domain/log';
import { type RxEnv } from '../../domain/rx';
import { can, inScope, navOk, roleHas } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useExportOptional } from '../export/ExportProvider';
import { useMarketingOptional } from '../marketing/MarketingProvider';
import { StateErr } from '../home/HomeParts';
import { HistCard } from '../log/LogList';
import { RestrictedBox } from '../opportunities/OppDetailPage';
import { useTakeFlow } from '../opportunities/useTakeFlow';
import { Cust360View, type C360Actions } from './Cust360View';
import { TabState, EngagementTab, OverviewTab, PortfolioTab, ProductsTab, RiskTab, SignalsTab, type TabCtx, type TabLoad } from './Cust360Tabs';
import { TxColsDrawer, TxFilterDrawer, TxTab, type TxActions } from './Cust360Tx';
import { useLogOptional } from '../log/LogProvider';
import { SummarySheetDrawer } from './SummarySheetDrawer';

const SCR = 'customer-360';

/** Page head (prototype custHead): the Export and Add to audience actions appear once the customer is loaded and in scope. */
export function Cust360Head({ id, shown, role, onBack, onExport, onAudience, onSheet }: { id: string; shown: boolean; role: RoleKey; onBack: () => void; onExport?: () => void; onAudience?: () => void; onSheet?: () => void }) {
  const { t } = usePrefs();
  const acts = shown ? (
    <>
      {roleHas(role, 'opp.take') ? <Button label={t('cs.btn')} icon="description" type="outlined" intent="neutral" disabled={!can(role, 'opp.take')} onClick={onSheet} /> : null}
      {roleHas(role, 'export') ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" disabled={!can(role, 'export')} onClick={onExport} /> : null}
      {roleHas(role, 'segment.update') ? <Button label={t('aud.add')} icon="group_add" type="outlined" intent="neutral" disabled={!can(role, 'segment.update')} onClick={onAudience} /> : null}
    </>) : null;
  return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/customers', t('nav.customers')], ['#/customers/' + id, id]]} title={shown ? t('c3.title') : id} sub={t('c3.sub')} onBack={onBack} backLabel={t('hdr.back')} actions={shown && (roleHas(role, 'export') || roleHas(role, 'segment.update')) ? acts : null} />;
}

/** The branches of the page body (prototype custPage): loading, error, outside the data scope or not found, or the loaded view. */
export function C360Branch({ id, role, status, err, found, shown, onRetry, view }: { id: string; role: string; status: 'loading' | 'ok' | 'error'; err: string; found: boolean; shown: boolean; onRetry?: () => void; view: ReactNode }) {
  const { t } = usePrefs();
  if (status === 'loading') return <Card title={id} body={<LoadingState size="lg" />} />;
  if (status === 'error') return <Card title={id} body={<StateErr code={err} back={['#/customers', t('err.backC')]} onAction={onRetry as never} />} />;
  if (!found || !shown) return <RestrictedBox k="rs.rec" role={role} />;
  return <>{view}</>;
}

export interface Cust360PageProps {
  id: string; homeData?: HomeData;
  /** replaces the built-in tab bodies (tests); receives what the tabs need */
  tabBody?: (ctx: { c: Customer; tab: string; flags: C360Flags; retry: () => void }) => ReactNode;
  onExport?: (id: string) => void; onAudience?: (id: string) => void; onShown?: (shown: boolean) => void;
  /** Transactions export (Reports, M9): the selected ids, or every filtered row when null */
  onTxExport?: (ids: string[] | null) => void;
  dtLib?: DtLib | null; chartLib?: ChartCtor;
}
type Load = { status: 'loading' | 'ok' | 'error'; err: string };

type Drawer = null | 'filter' | 'cols' | 'sheet';
export function Cust360Page({ id, homeData, tabBody, onExport, onAudience, onShown, onTxExport, dtLib, chartLib }: Cust360PageProps) {
  const ex = useExportOptional(), mkt = useMarketingOptional();
  const { t, prefs } = usePrefs(), lang = prefs.lang, { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional();
  const app = useAppDataOptional();
  const fallback = useMemo(() => (homeData || app ? null : createHomeData()), [homeData, app]);
  const HD = homeData ?? app?.data ?? (fallback as HomeData), rev = app?.rev ?? 0, D = HD.seed;
  const [, force] = useState(0), Dref = useRef(D); Dref.current = D;
  const mutate = (fn: (d: HomeData) => void) => { if (app) app.mutate(fn); else { fn(HD); force((n) => n + 1); } };
  const [L, setL] = useState<Load>({ status: 'loading', err: 'error' });
  const [tab, setTab] = useState('overview'), [lt, setLt] = useState('profile');
  const ver = useRef(0), api = sc?.api, isOn = sc?.isOn, active = sc?.active;
  const [tabSt, setTabSt] = useState<Record<string, TabLoad>>({}), tver = useRef<Record<string, number>>({}), tabRef = useRef(tab); tabRef.current = tab;
  const [X, setX] = useState<TxState>(initialTx), [dtFail, setDtFail] = useState(false), [rebuild, setRebuild] = useState(0), [drawer, setDrawer] = useState<Drawer>(null);

  // prototype loadTab: the lazily loaded tabs go through the scenario API; the scenario effect of the tab (TABFX) makes it fail
  const loadTab = useCallback((name: string) => {
    if (!LAZY_TABS.includes(name)) return;
    const v = (tver.current[name] = (tver.current[name] ?? 0) + 1);
    setTabSt((m) => ({ ...m, [name]: { status: 'loading', err: '' } }));
    const fn = (fx: (n: string) => boolean) => { if (TABFX[name] && fx(TABFX[name]!)) throw 'error'; return true; };
    const run = api ? api(SCR, fn) : new Promise<boolean>((res, rej) => { try { res(fn(() => false)); } catch (e) { rej(e); } });
    run.then(() => { if (tver.current[name] === v) setTabSt((m) => ({ ...m, [name]: { status: 'ok', err: '' } })); },
      (e) => { if (tver.current[name] === v) setTabSt((m) => ({ ...m, [name]: { status: 'error', err: typeof e === 'string' ? e : 'error' } })); });
  }, [api]);
  useEffect(() => () => { for (const k of Object.keys(tver.current)) tver.current[k]!++; }, []);

  const load = useCallback(() => {
    const v = ++ver.current; setL({ status: 'loading', err: 'error' });
    const find = () => { const c = Dref.current.CUS.find((x) => x.id === id); if (!c) throw 'unavailable'; return c; };
    const run = api ? api(SCR, find) : new Promise<Customer>((res, rej) => { try { res(find()); } catch (e) { rej(e); } });
    run.then(() => { if (v === ver.current) setL({ status: 'ok', err: '' }); }, (e) => { if (v === ver.current) setL({ status: 'error', err: typeof e === 'string' ? e : 'error' }); });
  }, [api, id]);
  useEffect(() => { load(); return () => { ver.current++; }; }, [load]);
  useEffect(() => { setTab('overview'); }, [id]);
  const registerHooks = sc?.registerHooks;
  useEffect(() => (registerHooks ? registerHooks({ onChange: () => { load(); loadTab(tabRef.current); } }) : undefined), [registerHooks, load, loadTab]);
  useEffect(() => { setX((x) => ({ ...x, sel: new Set() })); }, [id]);

  const flags = useMemo(() => c360Flags((s, e) => !!isOn?.(s, e)), [isOn, active]);
  const c = L.status === 'ok' ? D.CUS.find((x) => x.id === id) ?? null : null;
  const shown = !!c && inScope(role, c.rm, sess?.name ?? null);
  useEffect(() => { onShown?.(shown); }, [shown, onShown]);

  const rxEnv = useMemo<RxEnv>(() => ({ lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) }), [lang, HD, D, rev]);
  const logEnv = useMemo<Omit<LogEnv, 'rx'> & { rx: RxEnv }>(() => ({ lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS, rx: rxEnv, briefId: HD.mkt.briefs[0]?.id }), [lang, D, rxEnv, HD, rev]);
  const seed = useMemo(() => lgSeed(logEnv), [logEnv]);
  const hist = useMemo(() => (c ? (log ? log.hist('cus', c.id) : lgHistFor('cus', c.id, seed, D.OPPS, D.ACTS)) : []), [c, seed, D, rev, log]);
  useEffect(() => { if (c && shown) log?.c360Read(c.id); }, [c, shown, log]);

  const canTake = can(role, 'opp.take');
  const tf = useTakeFlow({ HD, Dref, mutate, role, sessName: sess?.name ?? null, gone: false, noteam: false, canTake, canAssign: can(role, 'opp.assign'), canTakeOpp: (o) => isActive(o) });
  const retry = () => { sc?.heal(SCR); load(); loadTab(tabRef.current); };
  const tabRetry = () => { sc?.heal(SCR); loadTab(tabRef.current); };
  const switchTab = (v: string) => { setTab(v); loadTab(v); };
  const back = () => goBack('#/customers');
  const guard = (p: string) => { if (!can(role, p)) { log?.denied(p); toast(t('perm.action')); return false; } return true; };
  const actions: C360Actions = {
    onTab: switchTab, onLt: setLt, onRetry: retry, onSideRetry: () => { sc?.heal(SCR); force((n) => n + 1); },
    // prototype c3take: the customer's top active opportunity in scope opens Take Action
    onQuick: (ch, oid) => {
      if (!guard('opp.take')) return;
      const o = D.OPPS.find((x) => x.id === oid);
      if (!o || !isActive(o) || !inScope(role, o.rm, sess?.name ?? null)) { toast(t('c3.noOppT')); return; }
      tf.openTake(o, ch);
    },
  };
  const head = <Cust360Head id={id} shown={shown} role={role} onBack={back} onSheet={() => { if (guard('opp.take')) setDrawer('sheet'); }} onExport={() => { if (guard('export')) { if (onExport) onExport(id); else ex?.open('c360', { id }); } }} onAudience={() => { if (guard('segment.update')) { if (onAudience) onAudience(id); else mkt?.openToAud([id]); } }} />;
  // DA-04: the scenario of several opportunities adds two real ones for this customer (and takes them away when it is off); the list, the side panel and the counts then agree
  const multiOn = flags.multi, appMutate = app?.mutate;
  useEffect(() => { if (!appMutate) return; const sd = app!.data.seed; if ((multiOn ? withMulti(sd, id) : withoutMulti(sd)) !== sd) appMutate((d) => { d.seed = multiOn ? withMulti(d.seed, id) : withoutMulti(d.seed); }); }, [multiOn, id, appMutate, app]);
  const view = c && shown ? (() => {
    const tabName = CTABS.includes(tab as never) ? tab : 'overview';
    const x: TabCtx = { c, data: D, reqs: HD.exec.reqs, flags, lang, chartLib, onTab: switchTab, onChartRetry: retry };
    const base = flags.txEmpty ? [] : txOf(D.TXN, c.id), fx = { noresult: !!isOn?.('customer-transactions', 'noresult'), empty: flags.txEmpty };
    const rows = txList(base, X, lang, fx), st = tabSt[tabName];
    const pages = pageOf(rows, X.page, X.rpp).pages;
    const setXp = (p: Partial<TxState>) => setX((s) => ({ ...s, ...p }));
    const txSrc = { all: rows, sel: X.sel, filtState: { q: X.q, f: X.f as unknown as Record<string, string> }, tbl: 'ktbl-x' };
    const txActions: TxActions = {
      onField: (v) => setXp({ field: v as TxState['field'], page: 1 }), onQuery: (v) => setXp({ q: v, page: 1 }), onClearQuery: () => { setXp({ q: '', page: 1 }); document.getElementById('kq-x')?.focus(); },
      onStat: (k) => setX((s) => xApplyStat(s, k)), onFilters: () => setDrawer('filter'), onCols: () => setDrawer('cols'),
      onExport: () => { if (guard('export')) { if (onTxExport) onTxExport(null); else ex?.open('kit', { pre: 'x' }, txSrc); } },
      onBulk: (a) => { if (a === 'clear') { setXp({ sel: new Set() }); return; } if (guard('export')) { if (onTxExport) onTxExport([...X.sel]); else ex?.open('kit', { pre: 'x', ids: [...X.sel], sel: true }, txSrc); } },
      onSel: (rid, on) => setX((s) => { const n = new Set(s.sel); if (on) n.add(rid); else n.delete(rid); return { ...s, sel: n }; }),
      onSelAll: (on) => setX((s) => { const n = new Set(s.sel); rows.forEach((r) => (on ? n.add(r.id) : n.delete(r.id))); return { ...s, sel: n }; }),
      onPage: (v: PgTarget) => setXp({ page: pgTarget(v, X.page, pages) }), onRpp: (n) => setXp({ rpp: n, page: 1 }), onOrder: (k, d) => setXp({ order: [k, d], page: 1 }),
      onClear: () => { sc?.drop('ct-noresult'); setXp({ sf: '', q: '', f: emptyTxFilters(), page: 1 }); },
      onDtFail: () => { setDtFail(true); setRebuild((n) => n + 1); },
    };
    const tabs: Record<string, ReactNode> = {
      overview: <OverviewTab x={x} />, portfolio: <PortfolioTab x={x} st={st} onTabRetry={tabRetry} />, products: <ProductsTab x={x} st={st} onTabRetry={tabRetry} />, risk: <RiskTab x={x} />,
      transactions: tabSt.transactions && tabSt.transactions.status === 'ok'
        ? <TxTab base={base} all={rows} state={X} fx={fx} perms={{ export: roleHas(role, 'export'), canExport: can(role, 'export') }} dtFail={dtFail} rebuild={rebuild} dtLib={dtLib} actions={txActions} />
        : <TabState tab="transactions" st={st} onRetry={tabRetry} />,
      engagement: <EngagementTab x={x} st={st} onTabRetry={tabRetry} />,
      signals: <SignalsTab x={x} st={st} onTabRetry={tabRetry} rxEnv={rxEnv} perms={{ rxView: roleHas(role, 'rx.view'), take: roleHas(role, 'opp.take'), canTake, rules: navOk(role, 'rules') }} onTake={(oid) => { if (!guard('opp.take')) return; const o = D.OPPS.find((y) => y.id === oid); if (o) tf.openTake(o); }} />,
    };
    const body = tab === 'history' ? <HistCard entries={hist} env={logEnv} onOpen={(lid) => log?.openDetail(lid)} /> : tabBody ? tabBody({ c, tab: tabName, flags, retry }) : tabs[tabName];
    return <Cust360View c={c} data={D} reqs={HD.exec.reqs} flags={flags} perms={{ quick: roleHas(role, 'opp.take'), canTake, source: roleHas(role, 'cust.source'), actView: roleHas(role, 'act.view') }} tab={tab} lt={lt} histN={hist.length} body={body} actions={actions} />;
  })() : null;
  const main = <C360Branch id={id} role={role} status={L.status} err={L.err} found={!!c} shown={shown} onRetry={retry} view={view} />;
  const drawers = (<>
    {drawer === 'filter' ? <TxFilterDrawer f={X.f} onChange={(k, v) => setX((s) => ({ ...s, f: { ...s.f, [k]: v }, page: 1 }))} onReset={() => setX((s) => ({ ...s, sf: '', f: emptyTxFilters(), page: 1 }))} onClose={() => setDrawer(null)} /> : null}
    {drawer === 'cols' ? <TxColsDrawer cols={X.cols} onToggle={(k, on) => setX((s) => ({ ...s, cols: { ...s.cols, [k]: on } }))} onReset={() => setX((s) => ({ ...s, cols: defaultTxCols() }))} onClose={() => setDrawer(null)} /> : null}
    {drawer === 'sheet' && c ? <SummarySheetDrawer c={c} products={HD.catalog} rm={c.rm} onClose={() => setDrawer(null)} onLog={(how, codes) => log?.write({ cat: 'biz', a: 'sheet', o: { t: 'cus', id: c.id }, m: { how, n: codes.length } })} /> : null}
  </>);
  return <>{head}{main}{tf.drawer}{drawers}</>;
}
