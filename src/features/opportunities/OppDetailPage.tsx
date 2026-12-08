// The `opportunities/:id` route, read side (prototype loadDetail + detailView + pageHead('opportunities', id)).
// Loading goes through the scenario API (api('opportunity-detail'), version-guarded). Tabs, left-panel tab and decision-bar state are screen state; the activity history is the seeded
// demo history plus the record's "created" entry until the audit log (M11) records session events. Recommendation tab = slot (7.2b); Take Action = callback (7.2c); export = hook.
import { goBack } from '../../app/routing/navHistory';
import { rxPerf } from '../../domain/home/data.ts';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Icon } from '../../design-system/components/Icon';
import { EmptyState, LoadingState } from '../../design-system/components/States';
import { createHomeData, type HomeData } from '../../domain/home/data.ts';
import { lgHistFor, lgSeed, type LogEnv } from '../../domain/log';
import { type OppDetailFlags } from '../../domain/opportunities';
import { hoGuest } from '../../domain/handover/plan.ts';
import { canTakeOpp } from '../../domain/opportunities';
import { can, inScope, roleHas } from '../../domain/roles/access.ts';
import { emptyNoRec, noRecEffect, noRecValid, rxFor, rxSelectPlan, type NoRecForm, type RxEnv, type RxSel } from '../../domain/rx';
import { nextActId } from '../../domain/ids.ts';
import { TODAY } from '../../domain/data/dates.ts';
import type { RxDecision } from '../../domain/home/data.ts';
import { useTakeFlow } from './useTakeFlow';
import { RxCompareDrawer, RxDetailDrawer, RxListCard, RxNoDrawer, type RxPerms } from '../rx/RxPanel';
import type { RoleKey } from '../../domain/roles/roles';
import { fill } from '../../i18n/fill.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useExportOptional } from '../export/ExportProvider';
import { StateErr } from '../home/HomeParts';
import { loadRoutes, xrAwaiting, xrCancel, xrConfirm, xrDeliver, xrSettle } from '../../domain/execution';
import type { XrRequestsProps } from './XrRequestCard';
import { detailFlags, detailPerms, OppDetailView, type OppDetailActions } from './OppDetailView';
import { useLogOptional } from '../log/LogProvider';

const SCR = 'opportunity-detail';

/** "Access restricted" card inside a page (prototype restrictedBox). */
export function RestrictedBox({ k = 'rs.d', role }: { k?: string; role: string }) {
  const { t } = usePrefs();
  return <Card body={<div className="state s-lg" role="alert"><Icon name="lock" /><h3>{t('rs.t')}</h3><p className="mut">{fill(t(k), { r: t('role.' + role + '.name') })}</p><LinkButton label={t('rs.home')} href="#/home" icon="arrow_back" type="outlined" intent="neutral" /></div>} />;
}
/** Page head (prototype pageHead('opportunities', id)); the export button appears once the opportunity is loaded and in scope. */
export function OppDetailHead({ id, shown, role, actdeny, onBack, onExport }: { id: string; shown: boolean; role: RoleKey; actdeny: boolean; onBack: () => void; onExport?: () => void }) {
  const { t } = usePrefs();
  return <PageHeader crumbs={[['#/home', t('nav.home')], ['#/opportunities', t('nav.opportunities')], ['#/opportunities/' + id, id]]} title={t('od.title')} sub={t('sub.oppd')} onBack={onBack} backLabel={t('hdr.back')}
    actions={shown && roleHas(role, 'export') ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" disabled={!can(role, 'export', { actdeny })} onClick={onExport} /> : null} />;
}
export interface OppDetailPageProps {
  id: string; homeData?: HomeData; recBody?: (ctx: { rev: number }) => ReactNode; onTake?: (id: string, withSelection?: boolean) => void; onExport?: (id: string) => void; onShown?: (shown: boolean) => void;
}
type Load = { status: 'loading' | 'ok' | 'error'; found: boolean; err: string };

export function OppDetailPage({ id, homeData, recBody, onTake, onExport, onShown }: OppDetailPageProps) {
  const ex = useExportOptional();
  const { t, prefs } = usePrefs(), lang = prefs.lang, { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional();
  const app = useAppDataOptional();
  const fallback = useMemo(() => (homeData || app ? null : createHomeData()), [homeData, app]);
  const HD = homeData ?? app?.data ?? (fallback as HomeData), rev = app?.rev ?? 0, D = HD.seed;
  const [L, setL] = useState<Load>({ status: 'loading', found: false, err: 'error' });
  const [tab, setTab] = useState<string | undefined>(undefined), [lt, setLt] = useState('profile'), [bar, setBar] = useState(false);
  const ver = useRef(0), api = sc?.api, isOn = sc?.isOn, Dref = useRef(D); Dref.current = D; // records are replaced (not mutated) on save: reading them through a ref keeps a save from reloading the page
  const [rxErr, setRxErr] = useState(''), [showX, setShowX] = useState(false), [capped, setCapped] = useState<ReadonlySet<string>>(() => new Set());
  const [drawer, setDrawer] = useState<'rxd' | 'rxcmp' | 'rxno' | null>(null), [rxd, setRxd] = useState({ id: '', tab: 'sum' }), [plan, setPlan] = useState<ReadonlySet<string>>(() => new Set()), [nr, setNr] = useState<NoRecForm>(() => emptyNoRec());
  const [, force] = useState(0);
  const closeTakeRef = useRef<() => void>(() => undefined), closeTake = () => closeTakeRef.current();

  const load = useCallback(() => {
    const v = ++ver.current; setL({ status: 'loading', found: false, err: 'error' });
    const find = () => Dref.current.OPPS.find((o) => o.id === id) || null, run = api ? api(SCR, find) : Promise.resolve(find());
    run.then((r) => { if (v === ver.current) setL({ status: 'ok', found: !!r, err: '' }); }, (e) => { if (v === ver.current) setL({ status: 'error', found: false, err: typeof e === 'string' ? e : 'error' }); });
  }, [api, id]);
  useEffect(() => { load(); return () => { ver.current++; }; }, [load]);
  const registerHooks = sc?.registerHooks;
  useEffect(() => (registerHooks ? registerHooks({ onChange: () => load() }) : undefined), [registerHooks, load]);
  useEffect(() => { setTab(undefined); setBar(false); setRxErr(''); setShowX(false); setDrawer(null); setPlan(new Set()); setNr(emptyNoRec()); closeTake(); }, [id]);   // eslint-disable-line react-hooks/exhaustive-deps

  const f = (x: string) => !!isOn?.(SCR, x), active = sc?.active;
  const fx0 = useMemo<OppDetailFlags>(() => detailFlags(f), [isOn, active]); // eslint-disable-line react-hooks/exhaustive-deps
  const o = L.status === 'ok' && L.found ? D.OPPS.find((z) => z.id === id) ?? null : null;
  const awaiting = !!o && xrAwaiting(HD.exec, o.id), fx: OppDetailFlags = { ...fx0, awaiting };
  const own = !!o && inScope(role, o.rm, sess?.name ?? null, { noteam: f('noteam') });
  // HO-04: a substitute may look at the opportunity of a handed task, and do nothing on it here
  const guest = !!o && !own && role === 'rm' && hoGuest(HD.leave, D.ACTS, D.OPPS, sess?.name ?? '').opps.has(o.id), shown = own || guest;
  useEffect(() => { onShown?.(shown); }, [shown, onShown]);

  const rxEnv = useMemo<RxEnv>(() => ({ lang, flags: fx.rx, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, capped, perf: rxPerf(HD) }), [lang, fx.rx, HD, D, rev, capped]);
  const R = useMemo(() => (o ? rxFor(o, rxEnv) : null), [o, rxEnv]);
  const logEnv = useMemo<Omit<LogEnv, 'rx'> & { rx: RxEnv }>(() => ({ lang, opps: D.OPPS, acts: D.ACTS, customers: D.CUS, rx: { ...rxEnv, flags: {} } }), [lang, D, rxEnv, HD, rev]);
  const seed = useMemo(() => lgSeed(logEnv), [logEnv]);
  const hist = useMemo(() => (o ? (log ? log.hist('opp', o.id) : lgHistFor('opp', o.id, seed, D.OPPS, D.ACTS)) : []), [o, seed, D, rev, log]);
  useEffect(() => { if (o && shown && roleHas(role, 'rx.view') && R && R.ranked.length) log?.rxShow(o.id, R.ranked.length, R.ranked[0]!.score); }, [o, shown, role, R, log]);

  const af = { actdeny: fx.actdeny };
  const perms0 = detailPerms(role, fx.actdeny, t('role.' + role + '.name')), perms = guest ? { ...perms0, take: false, canTake: false, rxSelect: false, canRxSelect: false } : perms0;
  const retry = () => { sc?.heal(SCR); load(); };
  const guard = (p: string) => { if (!can(role, p, af)) { log?.denied(p); toast(t('perm.action')); return false; } return true; };
  const back = () => goBack('#/opportunities');
  const mutate = (fn: (d: HomeData) => void) => { if (app) app.mutate(fn); else { fn(HD); force((n) => n + 1); } };
  const by = sess?.name ?? '', rxdeny = !!fx.rxdeny, canTakeIt = !!o && canTakeOpp(o, fx);
  const rxPerms: RxPerms = { select: !guest && roleHas(role, 'rx.select'), canSelect: !guest && can(role, 'rx.select', af), take: !guest && roleHas(role, 'opp.take'), canTake: !guest && can(role, 'opp.take', af), canTakeOpp: !guest && canTakeIt };
  const rxData = { opps: D.OPPS, catalog: HD.catalog, customers: D.CUS };
  // the "declined" scenario simulates a recorded decision and restores the previous one when it is dropped
  const declinedOn = !!fx.declined, savedDec = useRef<{ oid: string; prev: RxDecision | undefined } | null>(null);
  useEffect(() => {
    if (!o) return undefined;
    const oid = o.id;
    if (declinedOn && !savedDec.current) { savedDec.current = { oid, prev: HD.rxdec[oid] }; mutate((d) => { d.rxdec = { ...d.rxdec, [oid]: { reason: 'declined', note: t('rx.simDecl'), fu: '', by: o.rm, at: TODAY } }; }); }
    if (!declinedOn && savedDec.current) { const sv = savedDec.current; savedDec.current = null; mutate((d) => { const n = { ...d.rxdec }; if (sv.prev) n[sv.oid] = sv.prev; else delete n[sv.oid]; d.rxdec = n; }); }
    return undefined;
  }, [declinedOn, o?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const quickTake = (ch?: string) => { if (!o || !guard('opp.take')) return; if (!shown || !canTakeIt) { toast(t('det.noAct')); return; } openTake(ch); onTake?.(o.id, false); };
  // Take Action (prototype takeDrawer / tconfirm): shared with Customer 360 (useTakeFlow).
  const tf = useTakeFlow({ HD, Dref, mutate, role, sessName: sess?.name ?? null, gone: f('gone'), noteam: f('noteam'), canTake: rxPerms.canTake, canAssign: can(role, 'opp.assign', af), canTakeOpp: (z) => canTakeOpp(z, { ...fx, awaiting: xrAwaiting(HD.exec, z.id) }), rxEnv, rxdeny: !!fx.rxdeny });
  closeTakeRef.current = tf.closeAll;
  const openTake = (ch?: string) => { if (o) tf.openTake(o, ch); };
  const openTakeSel = (sel: RxSel) => { if (o && R) tf.openTakeSel(o, R, sel); };
  const rxSelect = (ids: string[]) => {
    if (!o || !R) return;
    const r = rxSelectPlan(ids, R, { canSelect: rxPerms.canSelect, rxdeny, canTake: rxPerms.canTake && canTakeIt, by });
    if (r.kind === 'err') { setRxErr(r.err); if (r.err === 'unauth') setDrawer(null); return; }
    if (r.kind === 'noact') { toast(t('det.noAct')); return; }
    mutate((d) => { d.rxsel = { ...d.rxsel, [o.id]: r.sel }; });
    setRxErr(''); setDrawer(null); openTakeSel(r.sel); onTake?.(o.id, true);
  };
  const openNone = (reason: string) => { if (!guard('rx.select')) return; setNr(emptyNoRec(reason)); setDrawer('rxno'); };
  const saveNone = () => {
    if (!o) return;
    if (!guard('rx.select')) return;
    const next = { ...nr, touched: true }; setNr(next);
    if (!noRecValid(next)) return;
    if (!rxPerms.canTake || !canTakeIt) { toast(t('det.noAct')); return; }
    const hasSel = !!HD.rxsel[o.id] && HD.rxsel[o.id].status !== 'confirmed';
    const oi = D.OPPS.findIndex((z) => z.id === o.id), e = noRecEffect(o, oi, next, by, t('rx.fuTitle'), hasSel);
    mutate((d) => {
      d.rxdec = { ...d.rxdec, [o.id]: e.dec };
      if (e.dropSel) { const n = { ...d.rxsel }; delete n[o.id]; d.rxsel = n; }
      d.seed = { ...d.seed, OPPS: d.seed.OPPS.map((z) => (z.id === o.id ? { ...z, status: e.status as typeof z.status, dismissReason: e.dismissReason ?? z.dismissReason } : z)), ACTS: e.followUp ? [...d.seed.ACTS, { ...e.followUp, id: nextActId(d.seed.ACTS) }] : d.seed.ACTS };
    });
    log?.write({ cat: 'biz', a: 'rxno', o: { t: 'opp', id: o.id }, m: { r: next.reason } });
    setDrawer(null); toast(t('rx.no.done'));
  };
  const actions: OppDetailActions = {
    onTab: setTab, onLt: setLt, onRetry: retry, onSideRetry: () => { sc?.heal(SCR); setL((l) => ({ ...l })); }, onBar: () => setBar((b) => !b), onHeal: (scId) => sc?.drop(scId),
    onTake: () => { if (o && guard('opp.take')) { openTake(); onTake?.(o.id, false); } }, onQuick: (ch) => quickTake(ch),
    onBarClear: () => { if (!o) return; mutate((d) => { const n = { ...d.rxsel }; delete n[o.id]; d.rxsel = n; }); setRxErr(''); },
    onLog: (lid) => log?.openDetail(lid),
    onBarContinue: () => { const sl = o ? HD.rxsel[o.id] : undefined; if (o && sl && guard('rx.select')) { openTakeSel(sl); onTake?.(o.id, true); } },
  };
  const head = <OppDetailHead id={id} shown={own} role={role} actdeny={fx.actdeny} onBack={back} onExport={() => { if (guard('export')) { if (onExport) onExport(id); else ex?.open('opp', { id }); } }} />;
  const openRx = (rid: string) => { if (!o) return; if (!roleHas(role, 'rx.view')) { toast(t('perm.action')); return; } setRxd({ id: rid, tab: 'sum' }); setDrawer('rxd'); };
  const recCard = o && R ? <RxListCard o={o} R={R} data={rxData} sel={HD.rxsel[o.id]} dec={HD.rxdec[o.id]} rxErr={rxErr} showX={showX} perms={rxPerms} flags={{ noscore: !!fx.rx.noscore, norate: !!fx.rx.norate, noheld: !!fx.rx.noheld, riskexp: !!fx.rx.riskexp }}
    onSelect={(rid) => rxSelect([rid])} onOpen={openRx} onCompare={() => { setPlan(new Set()); setDrawer('rxcmp'); }} onShowX={() => setShowX((v) => !v)} onNone={() => openNone('none')} onSchedule={() => { if (o && guard('opp.take')) { openTake(); onTake?.(o.id, false); } }}
    onCap={() => { setCapped((c) => new Set([...c, o.id])); setRxErr(''); }} onHeal={(scId) => { sc?.drop(scId); setRxErr(''); }} /> : null;
  const drawers = o && R && shown ? <>
    {drawer === 'rxd' ? <RxDetailDrawer o={o} R={R} id={rxd.id} tab={rxd.tab} data={rxData} sel={HD.rxsel[o.id]} perms={rxPerms} onTab={(v) => setRxd((x) => ({ ...x, tab: v }))} onClose={() => setDrawer(null)} onSelect={(rid) => rxSelect([rid])} /> : null}
    {drawer === 'rxcmp' ? <RxCompareDrawer o={o} R={R} sel={HD.rxsel[o.id]} ids={plan} data={rxData} perms={rxPerms} onToggle={(k) => setPlan((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; })} onClose={() => setDrawer(null)} onSelect={(rid) => rxSelect([rid])} onNone={() => openNone('none')} onSelectPlan={() => rxSelect([...plan])} /> : null}
    {drawer === 'rxno' ? <RxNoDrawer o={o} customer={D.CUS.find((c) => c.id === o.cid)} N={nr} canSelect={rxPerms.canSelect} onChange={(pp) => setNr((n) => ({ ...n, ...pp }))} onClose={() => setDrawer(null)} onSave={saveNone} /> : null}
  </> : null;
  const takeDrawer = tf.drawer;
  const xrBy = sess?.name ?? '';
  const xrA: XrRequestsProps['A'] = {   // rules XR-01, XR-05, XR-07: the RM resends the email, cancels, or picks the record when several fit
    onResend: (rid) => {
      let res: { ok: boolean; id: string } | null = null;
      mutate((d) => { const q = d.exec.reqs.find((x) => x.id === rid); if (!q) return; const dl = xrDeliver(d.exec, rid, { route: loadRoutes()[q.cat], lang, today: TODAY, by: xrBy || q.rm, resend: true }); d.exec = dl.st; res = { ok: dl.ok, id: q.oppId }; });
      const r = res as { ok: boolean; id: string } | null; if (!r) return;
      log?.write({ cat: 'biz', a: r.ok ? 'xrresent' : 'xrfailed', o: { t: 'opp', id: r.id }, m: { id: rid }, ok: r.ok }); toast(t(r.ok ? 'xr.t.resent' : 'xr.t.resentFail'), r.ok ? undefined : 'danger');
    },
    onCancel: (rid, why) => { mutate((d) => { d.exec = xrCancel(d.exec, rid, why, TODAY, xrBy); }); if (o) log?.write({ cat: 'biz', a: 'xrcancelled', o: { t: 'opp', id: o.id }, m: { id: rid, why } }); toast(t('xr.t.cancelled')); },
    onPick: (rid, ref) => { mutate((d) => { d.exec = xrConfirm(d.exec, rid, ref, TODAY, xrBy); xrSettle(d, [rid], TODAY); }); if (o) log?.write({ cat: 'biz', a: 'xrconfirmed', o: { t: 'opp', id: o.id }, m: { id: rid, ref } }); toast(t('xr.t.confirmed')); },
  };
  const xr: XrRequestsProps | undefined = o && HD.exec.reqs.some((x) => x.oppId === o.id) ? { st: HD.exec, oppId: o.id, today: TODAY, canAct: perms.canTake, A: xrA } : undefined;
  const view = o && shown ? <OppDetailView o={o} data={D} reqs={HD.exec.reqs} catalog={HD.catalog} rxsel={HD.rxsel} R={R!} fx={fx} perms={perms} tab={tab} lt={lt} barOpen={bar} hist={hist} logEnv={logEnv} actions={actions} recBody={recBody?.({ rev }) ?? recCard} xr={xr} /> : null;
  const main = <DetailBranch id={id} role={role} status={L.status} err={L.err} found={!!o} shown={shown} onRetry={retry} view={view} />;
  return <>{head}{fx.actdeny ? <Alert intent="warning" text={t('perm.denied')} /> : null}{main}{drawers}{takeDrawer}</>;
}
/** The branches of the detail body (prototype detailView): loading, error, not found, outside the data scope, or the loaded view. */
export function DetailBranch({ id, role, status, err, found, shown, onRetry, view }: { id: string; role: string; status: 'loading' | 'ok' | 'error'; err: string; found: boolean; shown: boolean; onRetry?: () => void; view: ReactNode }) {
  const { t } = usePrefs();
  if (status === 'loading') return <Card title={id} body={<LoadingState size="lg" />} />;
  if (status === 'error') return <Card title={id} body={<StateErr code={err} onAction={onRetry} />} />;
  if (!found) return <Card title={id} body={<><EmptyState size="lg" icon="search_off" title={t('det.notfound')} desc={id} /><div style={{ textAlign: 'center' }}><LinkButton label={t('err.back')} href="#/opportunities" type="outlined" intent="neutral" /></div></>} />;
  if (!shown) return <RestrictedBox k="rs.rec" role={role} />;
  return <>{view}</>;
}
