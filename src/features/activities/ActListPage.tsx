// The `activities` list route (prototype actView + loadActs + the list's click/change handlers).
// Loading goes through the scenario API like the prototype (api('activities'), version-guarded). Complete (Activity Outcome drawer) and Reschedule are handled here;
// export belongs to Reports and arrives as an optional callback. The callbacks stay as observers of the row / bulk actions.
import { loadCols, saveCols } from '../../lib/colPrefs';
import { useRemembered } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { hoApply, hoFollowUp, hoLogs, hoRun, type HoCtx } from '../../domain/handover/plan.ts';
import { hoDecide, hoMayReject, hoPlaces, hoReject, type HoErr } from '../../domain/handover/reject.ts';
import type { Handover, RejectKind } from '../../domain/handover/leave.ts';
import { inScope } from '../../domain/roles/access.ts';
import { DecideDrawer, HoRefusals, RejectDrawer } from './HandoverDrawers';
import { currentOrg } from '../../domain/org/store.ts';
import { clearActSeed, peekActSeed } from '../../domain/listSeeds.ts';
import { aBase, alist, applyActStat, defaultActCols, emptyActFilters, initOut, initialActList, outCheck, outEffect, outErr, outPick, rscErr, rscOpen, type ActFilters, type ActListState, type OutForm, type RscForm } from '../../domain/activities';
import { createHomeData, type HomeData } from '../../domain/home/data.ts';
import { aTitle } from '../../domain/home/util.ts';
import { heldIn, portfolioOf } from '../../domain/products/portfolio.ts';
import { availableProducts, loadRoutes, riskCheck, xInit, xrCreate, xrDeliver, recSnapsOf, xrAwaiting, xrFromRec } from '../../domain/execution';
import { infoOf } from '../../domain/products/directory.ts';
import type { ProductCat } from '../../domain/products/taxonomy.ts';
import { kyc } from '../../domain/rx/engine.ts';
import { TODAY } from '../../domain/data/dates.ts';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { can, permOf, roleHas } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useExportOptional } from '../export/ExportProvider';
import { menuTop, ActionMenu, type RowMenuPos } from '../opportunities/OppDrawers';
import { ACT_MENU_ITEMS, ActColsDrawer, ActFilterDrawer } from './ActDrawers';
import { OutcomeDrawer, OutcomeViewDrawer, RescheduleDrawer } from './ActFlowDrawers';
import { useFreezeOptional } from '../../app/providers/FreezeProvider';
import { freezeOf, emptyFreeze, qpFromRules } from '../../domain/freeze/freeze.ts';
import type { XrKit } from './XrFields';
import { ActListView, type ActListActions, type ActStatus } from './ActListView';
import { useLogOptional } from '../log/LogProvider';

export interface ActListPageProps {
  homeData?: HomeData; dtLib?: DtLib | null; view?: 'table' | 'week';
  onComplete?: (id: string) => void; onReschedule?: (ids: string[]) => void; onExport?: (ids: string[]) => void; onExportAll?: () => void;
}
type Drawer = null | 'filter' | 'cols';
const SCR = 'activities';

export function ActListPage({ homeData, dtLib, view, onComplete, onReschedule, onExport, onExportAll }: ActListPageProps) {
  const { prefs, t } = usePrefs(), lang = prefs.lang, { sess, role } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional();
  const app = useAppDataOptional();
  const fallback = useMemo(() => (homeData || app ? null : createHomeData()), [homeData, app]);
  const HD = homeData ?? app?.data ?? (fallback as HomeData), rev = app?.rev ?? 0, D = HD.seed;
  const [, force] = useState(0), Dref = useRef(D); Dref.current = D; // records are replaced (not mutated) on save
  const mutate = (fn: (d: HomeData) => void) => { if (app) app.mutate(fn); else { fn(HD); force((n) => n + 1); } };
  const [A, setA] = useRemembered<ActListState>('act', () => { const i = initialActList(); return { ...i, cols: loadCols('act', i.cols), ...(peekActSeed() ?? {}) }; }, peekActSeed);   // LS-01
  useEffect(() => { saveCols('act', A.cols); }, [A.cols]);
  useEffect(() => { clearActSeed(); }, []);
  const [load1, setLoad] = useState<{ status: ActStatus; err: string }>({ status: 'loading', err: 'error' });
  const [fresh, setFresh] = useState<readonly string[]>([]);   // rule MO-06: the rows an outcome just changed or made glow for a moment
  const [pgErr, setPgErr] = useState<string | null>(null), [dtFail, setDtFail] = useState(false), [rebuild] = useState(0);
  const [drawer, setDrawer] = useState<Drawer>(null), [menu, setMenu] = useState<RowMenuPos | null>(null);
  const [view1, setView1] = useState<string | null>(null), frz = useFreezeOptional();
  const [rsc, setRsc] = useState<RscForm | null>(null), [out, setOut] = useState<OutForm | null>(null), outRef = useRef(out); outRef.current = out;
  const ver = useRef(0), isOn = sc?.isOn, api = sc?.api;
  const fxFlag = (f: string) => !!isOn?.(SCR, f);
  const af = useMemo(() => ({ actdeny: !!isOn?.(SCR, 'actdeny'), noteam: !!isOn?.(SCR, 'noteam') }), [isOn, sc?.active]);

  const load = useCallback(() => {
    const v = ++ver.current; setLoad((l) => ({ ...l, status: 'loading' }));
    const run = api ? api(SCR, () => true) : Promise.resolve(true);
    run.then(() => { if (v === ver.current) setLoad({ status: 'ok', err: '' }); }, (e) => { if (v === ver.current) setLoad({ status: 'error', err: typeof e === 'string' ? e : 'error' }); });
  }, [api]);
  useEffect(() => { load(); return () => { ver.current++; }; }, [load]);
  const registerHooks = sc?.registerHooks;
  useEffect(() => (registerHooks ? registerHooks({ onChange: () => { setPgErr(null); load(); } }) : undefined), [registerHooks, load]);

  const setDrawerId = sc?.setDrawerId;
  useEffect(() => { if (!setDrawerId) return undefined; setDrawerId(out ? 'outcome' : null); return () => setDrawerId(null); }, [!!out, setDrawerId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => (registerHooks ? registerHooks({ onApply: (sid) => {
    if (sid === 'o-missing') setOut((O) => (O ? { ...O, outcome: '', touched: true } : O));
    if (sid === 'o-conv') setOut((O) => (O ? { ...O, outcome: 'agreed', xc: 'mf', xf: { ...xInit('mf'), amount: '0' }, touched: true } : O));
    if (sid === 'o-amt') setOut((O) => (O ? { ...O, outcome: 'agreed', xc: 'td', xf: { ...xInit('td'), amount: '-5000000' }, touched: true } : O));
    if (sid === 'o-fu') setOut((O) => (O ? { ...O, outcome: 'follow_up', nextFu: '', touched: true } : O));
  } }) : undefined), [registerHooks]);

  const env = useMemo(() => ({ opps: D.OPPS, customers: D.CUS, lang: prefs.lang, outs: D.OUTS }), [D, prefs.lang, rev]);
  const ok = load1.status === 'ok';
  const base = useMemo(() => (ok ? aBase(D.ACTS, role, sess?.name ?? null, { empty: fxFlag('empty') }, { noteam: af.noteam }) : []), [ok, D, role, sess?.name, af, sc?.active, rev]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = useMemo(() => (ok ? alist(base, A, env) : []), [ok, base, A, env]);
  const ex = useExportOptional();
  const exSrc = () => ({ all, sel: A.sel, filtState: { q: A.q, f: A.f as unknown as Record<string, string>, tab: A.tab }, tbl: 'atbl' });
  const exportIds = (ids: string[]) => { if (onExport) onExport(ids); else ex?.open('acts', { ids, sel: true }, exSrc()); };
  const exportAll = () => { if (onExportAll) onExportAll(); else ex?.open('acts', {}, exSrc()); };
  const pages = pageOf(all, A.page, A.rpp).pages;
  useEffect(() => { if (A.page > pages) setA((s) => ({ ...s, page: pages })); }, [A.page, pages]);

  const set = (p: Partial<ActListState>) => setA((s) => ({ ...s, ...p }));
  const perms = { complete: roleHas(role, 'act.complete'), canComplete: can(role, 'act.complete', af), manage: roleHas(role, 'act.manage'), canManage: can(role, 'act.manage', af), export: roleHas(role, 'export'), canExport: can(role, 'export', af) };
  const guard = (perm: string) => { if (!can(role, perm, af)) { log?.denied(perm); toast(t('perm.action')); return false; } return true; };
  const ids = () => [...A.sel];
  const doRow = (a: string, id: string) => {
    setMenu(null);
    if (!guard(permOf(a))) return;
    if (a === 'reschedule') openRsc([id]); else if (a === 'export') exportIds([id]);
  };
  const openRsc = (ids: string[]) => {
    if (!guard('act.manage')) return;
    const R = rscOpen(ids, D.ACTS, role, sess?.name ?? null, af);
    if (!R) { toast(t('rsc.none')); return; }
    setRsc(R); onReschedule?.(ids);
  };
  const saveRsc = () => {
    if (!rsc || !guard('act.manage')) return;
    const R = { ...rsc, touched: true, err: '' };
    if (rscErr(R)) { setRsc(R); return; }
    const d = R.dt.slice(0, 10), at = R.dt.slice(11);
    const was = Dref.current.ACTS.filter((a) => R.ids.includes(a.id));
    mutate((x) => { x.seed = { ...x.seed, ACTS: x.seed.ACTS.map((a) => (R.ids.includes(a.id) ? { ...a, due: d, at } : a)) }; });
    was.forEach((a) => log?.write({ cat: 'chg', a: 'resched', o: { t: 'act', id: a.id }, d: [['lg.f.due', dfmt(a.due, lang) + ' · ' + (a.at || '—'), dfmt(d, lang) + ' · ' + at]] }));
    setA((s) => ({ ...s, sel: new Set() })); setRsc(null);
    toast(fill(t('rsc.done'), { n: R.ids.length, d: dfmt(d, lang) + ' · ' + at }));
  };
  const openOut = (id: string) => { setOut(initOut(id)); onComplete?.(id); };
  const confirmOut = () => {
    const O0 = outRef.current; if (!O0 || O0.busy) return;
    const O = { ...O0, touched: true, err: '' };
    if (Object.keys(outErr(O)).length) { setOut(O); return; }
    if (O.outcome === 'agreed') { const A0 = Dref.current.ACTS.find((x) => x.id === O.aid), cu = A0 && Dref.current.CUS.find((c) => c.id === Dref.current.OPPS[A0.oi]!.cid), ix = cu ? Dref.current.CUS.indexOf(cu) : -1; if (cu && riskCheck(cu.risk, kyc(ix).valid, infoOf(String(O.xf.product ?? ''))?.risk ?? 0, TODAY)) { setOut(O); return; } }   // rule XR-04: an expired profile or a riskier product holds the save
    setOut({ ...O, busy: true });
    const check = (fxOn: (x: string) => boolean) => { const c = outCheck(Dref.current.ACTS.find((x) => x.id === O.aid) ?? { state: 'open' }, fxOn('duplicate')); if (c) throw c; return true; };
    const run = api ? api('activity-outcome', check) : Promise.resolve(check(() => false));
    run.then(() => {
      let freshIds: string[] = [];
      let made: { id: string; ok: boolean; reason?: string; oppId: string; team: string; cat: string } | null = null;
      let handedNow: Handover[] = [];
      mutate((d) => {
        const A = d.seed.ACTS.find((x) => x.id === O.aid); if (!A) return;
        const ef = outEffect(O, A, d.seed.OPPS[A.oi]!, d.seed.ACTS, d.seed.OUTS); if (ef.followUp) ef.followUp = hoFollowUp(d.leave, A.id, ef.followUp); freshIds = [A.id, ...(ef.followUp ? [ef.followUp.id] : [])];
        d.seed = { ...d.seed, ACTS: [...d.seed.ACTS.map((x) => (x.id === A.id ? ef.act : x)), ...(ef.followUp ? [ef.followUp] : [])], OUTS: [...d.seed.OUTS, ef.out], OPPS: d.seed.OPPS.map((x, i) => (i === A.oi ? { ...x, status: ef.status as typeof x.status } : x)) };
        if (O.outcome === 'agreed') {   // rules XR-01, XR-05: "customer agreed" makes the request and sends its email; the opportunity stays in progress until the source confirms it
          const opp = d.seed.OPPS[A.oi]!, cat = O.xc as ProductCat, route = loadRoutes()[cat];
          const c = xrCreate(d.exec, { oppId: opp.id, actId: A.id, cid: opp.cid, rm: A.rm, cat, fields: O.xf, today: TODAY, within: route.within });
          const dl = xrDeliver(c.st, c.req.id, { route, lang, today: TODAY, by: A.rm });
          d.exec = dl.st; made = { id: c.req.id, ok: dl.ok, reason: dl.reason, oppId: opp.id, team: route.team, cat };
        }
        if (ef.followUp) handedNow = hoRun(d, currentOrg(), TODAY);   // HO-05: a follow-up dated inside an absence is handed over at once
      });
      log?.write({ cat: 'biz', a: 'outcome', o: { t: 'act', id: O.aid }, m: { out: O.outcome, amt: O.cs === 'converted' ? Number(O.amt) : null } });
      hoLogs(handedNow).forEach((l) => log?.write(l));
      setFresh(freshIds); window.setTimeout(() => setFresh([]), 1800);
      const mk = made as { id: string; ok: boolean; reason?: string; oppId: string; team: string; cat: string } | null;
      if (mk) {
        log?.write({ cat: 'biz', a: 'xrcreated', o: { t: 'opp', id: mk.oppId }, m: { id: mk.id, cat: mk.cat } });
        log?.write({ cat: 'biz', a: mk.ok ? 'xrsent' : 'xrfailed', o: { t: 'opp', id: mk.oppId }, m: { id: mk.id, team: mk.team, why: mk.reason ?? '' }, ok: mk.ok });
      }
      setOut((c) => (c ? { ...c, busy: false, done: true, rid: mk?.id ?? '', rsend: mk ? (mk.ok ? 'sent' : 'failed') : '' } : c));
    }, (e) => setOut((c) => (c ? { ...c, busy: false, err: typeof e === 'string' ? e : 'save' } : c)));
  };
  // rules HO-07 to HO-09: the substitute refuses a handed task, the Branch Manager decides
  const [hoRej, setHoRej] = useState<string | null>(null), [hoDec, setHoDec] = useState<string | null>(null);
  const hoCtx = (): HoCtx => ({ acts: Dref.current.ACTS, opps: Dref.current.OPPS, org: currentOrg(), today: TODAY });
  const hoTask = (id: string) => { const a = D.ACTS.find((x) => x.id === id); return { id, title: a ? aTitle(a, lang) : id }; };
  const sendReject = (id: string, kind: RejectKind | '', why: string): HoErr | '' => {
    if (!guard('act.complete')) return '';
    const r = hoReject(HD.leave, id, sess?.name ?? '', kind, why, TODAY);
    if (!r.ok) return r.err;
    mutate((d) => { d.leave = r.state; });
    log?.write({ cat: 'biz', a: 'horeject', o: { t: 'act', id }, m: { kind, why: why.trim() } });
    setHoRej(null); toast(t('ho.sent')); return '';
  };
  const saveDecision = (id: string, dec: { to?: string; why?: string }): HoErr | '' => {
    if (!guard('opp.assign')) return '';
    const r = hoDecide(HD.leave, id, sess?.name ?? '', dec, hoCtx());
    if (!r.ok) return r.err;
    const was = HD.leave.items.find((h) => h.act === id && h.status === 'rejected')!;
    mutate((d) => { d.leave = r.state; d.seed = { ...d.seed, ACTS: hoApply(r.state, d.seed.ACTS) }; });
    log?.write({ cat: 'biz', a: 'hodecide', o: { t: 'act', id }, m: dec.to ? { from: was.to, to: dec.to } : { why: (dec.why ?? '').trim() } });
    setHoDec(null); toast(t('ho.saved')); return '';
  };
  const handed = Object.fromEntries(HD.leave.items.filter((h) => h.status === 'active' || h.status === 'rejected').map((h) => [h.act, { from: h.from, canReject: role === 'rm' && hoMayReject(HD.leave, h.act, sess?.name ?? ''), waiting: h.status === 'rejected' }]));
  const refusals = ok && role === 'sup' ? HD.leave.items.filter((h) => h.status === 'rejected' && h.rej && inScope(role, h.from, sess?.name ?? '')).map((h) => ({ h, task: hoTask(h.act) })) : [];
  const decH = hoDec ? HD.leave.items.find((h) => h.act === hoDec && h.status === 'rejected') : undefined;
  const page = (v: PgTarget) => {
    if (fxFlag('pagefail')) { setPgErr(String(v)); return; }
    setPgErr(null); set({ page: pgTarget(v, A.page, pages) });
  };
  const reload = () => { sc?.heal(SCR); load(); };
  const actions: ActListActions = {
    onField: (v) => set({ field: v as ActListState['field'], page: 1 }), onQuery: (v) => set({ q: v, page: 1 }), onClearQuery: () => { set({ q: '', page: 1 }); document.getElementById('aq')?.focus(); },
    onStat: (k) => { setPgErr(null); setA((s) => applyActStat(s, k)); },
    onFilters: () => setDrawer('filter'), onCols: () => setDrawer('cols'), onExport: () => { if (guard('export')) exportAll(); },
    onBulk: (a) => { if (a === 'clear') { set({ sel: new Set() }); return; } if (!guard(permOf(a))) return; if (a === 'export') exportIds(ids()); else openRsc(ids()); },
    onSel: (id, on) => setA((s) => { const x = new Set(s.sel); if (on) x.add(id); else x.delete(id); return { ...s, sel: x }; }),
    onSelAll: (on) => setA((s) => { const x = new Set(s.sel); all.forEach((a) => (on ? x.add(a.id) : x.delete(a.id))); return { ...s, sel: x }; }),
    onComplete: (id) => { if (guard('act.complete')) openOut(id); }, onRow: (a, id) => doRow(a, id), onViewOutcome: (id) => setView1(id), onRejectHandover: (id) => { if (guard('act.complete')) setHoRej(id); },
    onMenu: (id, el) => {
      if (menu && menu.id === id) { setMenu(null); return; }
      const n = ACT_MENU_ITEMS.filter((x) => roleHas(role, permOf(x[0]))).length, r = el.getBoundingClientRect();
      setMenu({ id, ...menuTop(r, n, window.innerHeight, window.innerWidth) });
    },
    onPage: page, onRpp: (n) => set({ rpp: n, page: 1 }),
    onOrder: (k, d) => set({ order: [k, d], page: 1 }),
    onClear: () => set({ q: '', f: emptyActFilters(), page: 1 }),
    onRefresh: reload, onResolve: reload, onRetryLoad: reload,
    onRetryPage: () => { sc?.heal(SCR); const v = pgErr; setPgErr(null); if (v) set({ page: pgTarget(v as PgTarget, A.page, pages) }); },
    onDtFail: () => setDtFail(true),
  };
  const outA = out ? D.ACTS.find((x) => x.id === out.aid) : undefined, outO = outA ? D.OPPS[outA.oi] : undefined;
  const outCu = outO ? D.CUS.find((c) => c.id === outO.cid) : undefined, outIx = outCu ? D.CUS.indexOf(outCu) : -1;
  const xr: XrKit | undefined = outCu ? { held: (cat) => heldIn(portfolioOf(outCu, { opps: D.OPPS, reqs: HD.exec.reqs }), cat), products: (cat) => availableProducts(cat, HD.catalog, lang), route: (cat) => loadRoutes()[cat], account: kyc(outIx).acct, profile: { level: outCu.risk, valid: kyc(outIx).valid }, risk: (_c, code) => riskCheck(outCu.risk, kyc(outIx).valid, infoOf(code)?.risk ?? 0, TODAY), rec: xrFromRec(recSnapsOf(outA, outO ? HD.rxsel[outO.id] : undefined)) } : undefined;
  const vA = view1 ? D.ACTS.find((x) => x.id === view1) : undefined, vO = vA ? D.OPPS[vA.oi] : undefined, vOut = vA ? D.OUTS.find((z) => z.aid === vA.id) : undefined;
  const vFz = vO && vOut ? freezeOf(frz?.state ?? emptyFreeze(), vO, vOut, qpFromRules(app?.data.rules ?? [])) : null, vXr = vA ? HD.exec.reqs.find((r) => r.actId === vA.id) : undefined;
  return (
    <>
      <HoRefusals rows={refusals} onDecide={(id) => { if (guard('opp.assign')) setHoDec(id); }} />
      <ActListView state={A} status={load1.status} err={load1.err} base={base} all={all} env={env} role={role} me={sess?.name} view={view} fx={{ stale: fxFlag('stale'), conflict: fxFlag('conflict'), noteam: fxFlag('noteam') }} perms={perms} fresh={fresh} handed={handed} pgErr={pgErr} dtFail={dtFail} rebuild={rebuild} dtLib={dtLib} actions={actions} />
      {hoRej && handed[hoRej] ? <RejectDrawer task={hoTask(hoRej)} from={handed[hoRej]!.from} onSend={(k, why) => sendReject(hoRej, k, why)} onClose={() => setHoRej(null)} /> : null}
      {hoDec && decH ? <DecideDrawer task={hoTask(hoDec)} h={decH} places={hoPlaces(HD.leave, hoDec, hoCtx())} onSave={(d) => saveDecision(hoDec, d)} onClose={() => setHoDec(null)} /> : null}
      {drawer === 'filter' ? <ActFilterDrawer f={A.f} onChange={(k: keyof ActFilters, v) => setA((s) => ({ ...s, f: { ...s.f, [k]: v }, page: 1 }))} onReset={() => set({ f: emptyActFilters(), page: 1 })} onClose={() => setDrawer(null)} /> : null}
      {drawer === 'cols' ? <ActColsDrawer cols={A.cols} onToggle={(k, on) => setA((s) => ({ ...s, cols: { ...s.cols, [k]: on } }))} onReset={() => set({ cols: defaultActCols() })} onClose={() => setDrawer(null)} /> : null}
      {vA && vO ? <OutcomeViewDrawer A={vA} o={vO} customer={D.CUS.find((c) => c.id === vO.cid)!} out={vOut} opps={D.OPPS} catalog={HD.catalog} xr={vXr ? { id: vXr.id, status: vXr.status } : undefined} freeze={vFz ? { days: vFz.days, until: vFz.until } : null} onClose={() => setView1(null)} /> : null}
      {rsc ? <RescheduleDrawer R={rsc} acts={D.ACTS} opps={D.OPPS} customers={D.CUS} canManage={perms.canManage} onChange={(p) => setRsc((c) => (c ? { ...c, ...p } : c))} onClose={() => setRsc(null)} onSave={saveRsc} /> : null}
      {outA && outO && out ? <OutcomeDrawer O={out} A={outA} o={outO} xrOpen={xrAwaiting(HD.exec, outO.id)} customer={D.CUS.find((c) => c.id === outO.cid)!} opps={D.OPPS} acts={D.ACTS} outs={D.OUTS} catalog={HD.catalog}
        onChange={(p) => setOut((c) => (c ? { ...c, ...p } : c))} onPick={(v) => setOut((c) => (c ? outPick(c, v, D.OPPS[D.ACTS.find((x) => x.id === c.aid)!.oi]!.product, xrFromRec(((a) => recSnapsOf(a, a ? HD.rxsel[D.OPPS[a.oi]!.id] : undefined))(D.ACTS.find((x) => x.id === c.aid)))) : c))}
        onClose={() => setOut(null)} onConfirm={confirmOut} onRetry={() => { sc?.heal('activity-outcome'); confirmOut(); }} xr={xr} /> : null}
      {menu ? <ActionMenu pos={menu} items={ACT_MENU_ITEMS.filter((x) => roleHas(role, permOf(x[0])))} perm={(a) => can(role, permOf(a), af)} onPick={doRow} onClose={() => setMenu(null)} /> : null}
    </>
  );
}
