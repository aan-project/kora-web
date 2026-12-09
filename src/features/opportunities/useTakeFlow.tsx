// Take Action flow shared by Opportunity detail and Customer 360 (prototype takeDrawer / tconfirm / c3take): the form is page state; saving goes through api('take-action')
// and adds an activity (and the selected recommendation) to the shared records. The page passes what differs between screens: permissions, scenario flags and the "can this opportunity be taken" rule.
import { rxPerf } from '../../domain/home/data.ts';
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { RecommendationPickDrawer, type PickItem } from '../../design-system/components/RecommendationPickDrawer';
import { DrawerSummary } from '../../design-system/components/DrawerSummary';
import { StBadge } from '../../design-system/components/DomainBadges';
import { oTitle } from '../../domain/data/format.ts';
import { RMS } from '../../domain/data/seed.ts';
import type { Activity, Opportunity } from '../../domain/data/types.ts';
import type { HomeData } from '../../domain/home/data.ts';
import { rpv } from '../../domain/data/format.ts';
import { fill } from '../../i18n/fill.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { editTake, initTake, openActOf, takeCheck, takeEffect, takeFromSel, takeGone, takeValid, type TakeForm } from '../../domain/opportunities';
import { inScope } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';
import { rxFor, rxSelectPlan, rxSnap, type RxEnv, type RxResult, type RxSel } from '../../domain/rx';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { rxTitle } from '../../domain/rx';
import { useLogOptional } from '../log/LogProvider';
import { TakeDrawer } from './TakeDrawer';
import { respHistory, respSuggest } from '../../domain/response/history';
import { respIsOff } from '../../domain/response/off';
import { CustomerName } from '../shared/UserName';
import { addBriefMail, briefFileNames, briefRecipients, buildBriefMail, newPassword, type BriefMail, type BriefCtx } from '../../domain/briefing';
import { TODAY } from '../../domain/data/dates.ts';
import { BriefMailDrawer } from '../briefing/BriefMailDrawer';

export interface TakeFlowCtx {
  HD: HomeData; Dref: MutableRefObject<HomeData['seed']>; mutate: (fn: (d: HomeData) => void) => void; role: RoleKey; sessName: string | null;
  /** the Rx recommendation was taken away (scenario `gone`); the Take drawer asks for a new selection */
  gone: boolean; noteam: boolean; canTake: boolean; canAssign: boolean; canTakeOpp: (o: Opportunity) => boolean;
  /** the page's own recommendation environment (scenario flags, capped ids); a plain one is built from the records when absent */ rxEnv?: RxEnv; rxdeny?: boolean;
}
/** Step before Take Action when the opportunity has no selected recommendation (docs/design-system/rules-register.md OP-03). */
interface PickState { oid: string; ch?: string; ids: string[]; err: string }
export function useTakeFlow(c: TakeFlowCtx) {
  const { prefs, t } = usePrefs(), lang = prefs.lang, sc = useScenarioOptional(), log = useLogOptional(), api = sc?.api, isOn = sc?.isOn, registerHooks = sc?.registerHooks, setDrawerId = sc?.setDrawerId;
  const { HD, Dref, mutate } = c, D = HD.seed;
  const [take, setTake] = useState<TakeForm | null>(null);
  const [bmail, setBmail] = useState<BriefMail | null>(null), [bview, setBview] = useState(false);   // the briefing email of the last confirmed action (rule SH-01)
  const [pick, setPick] = useState<PickState | null>(null), [back, setBack] = useState<PickState | null>(null);   // `back`: where Back goes when the Take drawer came from the pick drawer
  useEffect(() => { if (!setDrawerId) return undefined; setDrawerId(take ? 'take' : null); return () => setDrawerId(null); }, [!!take, setDrawerId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => (registerHooks ? registerHooks({ onApply: (sid) => {
    if (sid === 't-missing') setTake((T) => (T ? { ...T, action: '', touched: true } : T));
    if (sid === 't-date') setTake((T) => (T ? { ...T, dt: '2026-09-01T10:00', touched: true } : T));
  } }) : undefined), [registerHooks]);
  // Focus goes back to the Take Action button when the flow closes. The list re-renders (and replaces its buttons) when the selection is recorded, so the opener is remembered by its row and label too.
  const opener = useRef<{ el: HTMLElement; row: string | null; tbl: string | null; idx: number; label: string } | null>(null), wasOpen = useRef(false);
  const rememberOpener = () => { const el = document.activeElement as HTMLElement | null; if (el && el !== document.body && el.tagName === 'BUTTON') opener.current = { el, row: el.closest('[data-id]')?.getAttribute('data-id') ?? null, tbl: el.closest('table')?.id || null, idx: (() => { const tr = el.closest('tr'); return tr ? Array.from(tr.parentElement?.children ?? []).indexOf(tr) : -1; })(), label: el.getAttribute('aria-label') ?? el.textContent ?? '' }; };
  useEffect(() => {
    if (pick || take) { wasOpen.current = true; return; }
    if (!wasOpen.current) return; wasOpen.current = false; const o = opener.current; opener.current = null; if (!o || o.el.isConnected) return;
    // the list may be reloading right now (it re-reads the records after a selection is recorded): look again for a moment
    let tries = 0; const find = () => {
      const scope: ParentNode | null = o.row ? document.querySelector(`[data-id="${o.row}"]`) : o.tbl && o.idx >= 0 ? document.querySelectorAll(`#${o.tbl} tbody tr`)[o.idx] ?? null : null;
      const b = Array.from(scope?.querySelectorAll<HTMLElement>('button') ?? []).find((x) => (x.getAttribute('aria-label') ?? x.textContent) === o.label);
      if (b) { b.focus(); return; } if (++tries < 20) tm = window.setTimeout(find, 100);
    }; let tm = window.setTimeout(find, 0); return () => window.clearTimeout(tm);
  }, [pick, take]);
  /** RS-09: the form opens with the channel and the time that worked for this customer, when his history has a pattern. */
  const suggest = (T: TakeForm, o: Opportunity): TakeForm => { const cid = o.cid; if (respIsOff(cid)) return T; return respSuggest(T, respHistory(cid, Dref.current.OUTS, Dref.current.ACTS, Dref.current.OPPS)); };
  /** Rule OS-02: an opportunity that has an open activity opens Change next step, filled from that activity. */
  const openActFor = (o: Opportunity) => openActOf(o, Dref.current.OPPS, Dref.current.ACTS);
  const openTakeDirect = (o: Opportunity, ch?: string) => { setBmail(null); setBview(false); let T = initTake(o, lang); const open = openActFor(o); if (open) T = editTake(T, open); if (ch && ['phone', 'whatsapp', 'email'].includes(ch)) T.ch = ch; else if (!open) T = suggest(T, o); setBack(null); setTake(T); };
  const rxEnv = (): RxEnv => c.rxEnv ?? { lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, capped: new Set<string>(), perf: rxPerf(HD) };
  const hasSel = (oid: string) => { const sl = HD.rxsel[oid]; return !!sl && sl.status !== 'unavailable'; };
  /** Take Action: with a selected recommendation (or when a recommendation cannot be selected by this role / for this opportunity) the Take drawer opens at once; otherwise the pick drawer comes first. */
  const openTake = (o: Opportunity, ch?: string) => {
    rememberOpener();
    if (hasSel(o.id) || !roleHas(c.role, 'rx.select') || !c.canTake || !c.canTakeOpp(o) || openActFor(o)) { openTakeDirect(o, ch); return; }
    setBack(null); setPick({ oid: o.id, ch, ids: [], err: '' });
  };
  const openTakeSel = (o: Opportunity, R: RxResult, sel: RxSel) => { const T0 = takeFromSel(o, sel, R, D.OPPS, HD.catalog, lang, t), open = openActFor(o); setTake(open ? { ...T0, ch: open.ch, dt: open.due + 'T' + (open.at || '13:00'), rm: open.rm, editId: open.id, ...(open.dur ? { dur: open.dur } : {}) } : suggest(T0, o)); };
  const confirmTake = () => {
    const T0 = take; if (!T0 || T0.busy || !c.canTake) return;
    const T = { ...T0, touched: true, err: '' };
    if (!takeValid(T)) { setTake(T); return; }
    if (T.recIds && takeGone(c.gone || !!isOn?.('take-action', 'gone'), HD.rxsel[T.oid], HD.catalog)) { setTake({ ...T, err: 'gone' }); return; }
    setTake({ ...T, busy: true });
    const check = (fxOn: (x: string) => boolean) => { const code = takeCheck(T, Dref.current.OPPS, Dref.current.ACTS, { duplicate: fxOn('duplicate'), conflict: fxOn('conflict'), assign: fxOn('assign') }); if (code) throw code; return true; };
    const run = api ? api('take-action', check) : new Promise<boolean>((res, rej) => { try { res(check(() => false)); } catch (e) { rej(e); } });
    run.then(() => {
      let newId = '', snap0: RxSel['snap'][number] | undefined, before: Activity | undefined;
      mutate((d) => {
        const oi = d.seed.OPPS.findIndex((z) => z.id === T.oid), oo = d.seed.OPPS[oi]; if (!oo) return;
        const e = takeEffect(T, oo, oi, d.seed.ACTS, d.rxsel[T.oid], d.leave.items.some((h) => h.act === T.editId && (h.status === 'active' || h.status === 'rejected'))); newId = e.act.id; snap0 = d.rxsel[T.oid]?.snap?.[0];
        d.seed = { ...d.seed, OPPS: d.seed.OPPS.map((z, i) => (i === oi ? { ...z, status: e.status as typeof z.status, rm: e.rm } : z)), ACTS: e.before ? d.seed.ACTS.map((a) => (a.id === e.act.id ? e.act : a)) : [...d.seed.ACTS, e.act] };
        if (e.before) before = e.before;
        if (e.sel) d.rxsel = { ...d.rxsel, [T.oid]: e.sel };
      });
      if (newId) {   // prototype: logA('biz','take') and, for a selected recommendation, logA('biz','rxsel')
        if (before) log?.write({ cat: 'biz', a: 'takechg', o: { t: 'opp', id: T.oid }, m: { fd: before.due, fc: before.ch, td: T.dt.slice(0, 10), tc: T.ch } });   // OS-02: one entry, from where to where
        else log?.write({ cat: 'biz', a: 'take', o: { t: 'opp', id: T.oid }, m: { ch: T.ch } });
        if (T.recIds && snap0) log?.write({ cat: 'biz', a: 'rxsel', o: { t: 'opp', id: T.oid }, m: { t: rxTitle(snap0, D.OPPS, HD.catalog, lang) } });
        // rule SH-01: one email, only to the RM of the action and the Branch Manager of the RM, with the form and the files (a simulation: nothing leaves the device)
        try {
          const oo = Dref.current.OPPS.find((z) => z.id === T.oid);
          if (oo) {
            const bc: BriefCtx = { lang, seed: Dref.current, catalog: HD.catalog, rxEnv: rxEnv(), today: TODAY }, rc = briefRecipients(T.rm);
            if (rc.to.length) {
              const m = buildBriefMail('confirm', bc, { cid: oo.cid, oid: oo.id, what: 'all', password: newPassword(), files: briefFileNames('all', bc, oo.cid, oo.id), to: rc.to, cc: rc.cc, planned: { id: newId, ch: T.ch, due: T.dt.slice(0, 10), at: T.dt.slice(11, 16), rm: T.rm, title: T.action, notes: T.notes } });
              addBriefMail(m); setBmail(m); log?.write({ cat: 'biz', a: 'briefsend', o: { t: 'opp', id: T.oid }, m: { n: m.files.length } });
            }
          }
        } catch { /* the action is saved; the drawer shows no email */ }
      }
      setTake((x) => (x ? { ...x, busy: false, done: newId || x.done } : x));
    }, (e) => setTake((x) => (x ? { ...x, busy: false, err: typeof e === 'string' ? e : 'save' } : x)));
  };
  const retryTake = () => { sc?.heal('take-action'); confirmTake(); };
  const backToRecs = () => { if (take) { const oid = take.oid; mutate((d) => { const sl = d.rxsel[oid]; if (sl) d.rxsel = { ...d.rxsel, [oid]: { ...sl, status: 'unavailable' } }; }); } setTake(null); };
  const backToPick = () => {   // the selection made in the pick step is dropped again: Cancel there leaves no trace, and the choice stays selected in the pick drawer
    if (!take || !back) return; const b = back; mutate((d) => { const n = { ...d.rxsel }; delete n[b.oid]; d.rxsel = n; }); setTake(null); setPick({ ...b, err: '' });
  };
  const tkO = take ? D.OPPS.find((z) => z.id === take.oid) : undefined, tkC = tkO ? D.CUS.find((z) => z.id === tkO.cid) : undefined;
  const drawer: ReactNode = take && tkO && tkC ? <TakeDrawer o={tkO} customer={tkC} T={take} opps={D.OPPS} acts={D.ACTS} catalog={HD.catalog} sel={take.recIds ? HD.rxsel[take.oid] : undefined} doneAct={take.done ? D.ACTS.find((a) => a.id === take.done) : undefined}
    rms={RMS.filter((r) => r === take.rm || inScope(c.role, r, c.sessName, { noteam: c.noteam }))} flags={{ forbidden: !!isOn?.('take-action', 'forbidden'), canTakeOpp: c.canTakeOpp(tkO), canTake: c.canTake, canAssign: c.canAssign }}
    onChange={(pp) => setTake((x) => (x ? { ...x, ...pp } : x))} onClose={() => setTake(null)} onConfirm={confirmTake} onRetry={retryTake} onBackRecs={backToRecs} onBack={back && back.oid === take.oid && !take.done ? backToPick : undefined} onView={() => { setTake(null); window.location.hash = '#/activities'; }} briefMail={take.done ? bmail : null} onMail={() => setBview(true)} /> : null;
  // the pick drawer (OP-03): recommendations from the rx engine of the opportunity; Continue records the selection and opens the Take drawer with it
  let pickR: RxResult | null = null, pickFailed = false;
  const pickO = pick ? D.OPPS.find((z) => z.id === pick.oid) : undefined;
  if (pick && pickO) { try { pickR = rxFor(pickO, rxEnv()); } catch { pickFailed = true; } }
  const items: PickItem[] = pickR && pickO ? pickR.ranked.map((r) => ({ id: r.id, title: rxTitle(rxSnap(r), D.OPPS, HD.catalog, lang), desc: [r.amt != null ? rpv(r.amt, lang) : '', fill(t('rpk.score'), { n: String(Math.round(r.score ?? 0)) })].filter(Boolean).join(' · '), tags: [], rank: r.rank, stars: r.stars, score: r.score == null ? null : Math.round(r.score) })) : [];
  const pickContinue = () => {
    if (!pick || !pickO || !pickR || !pick.ids.length) return;
    const r = rxSelectPlan(pick.ids, pickR, { canSelect: roleHas(c.role, 'rx.select'), rxdeny: !!c.rxdeny, canTake: c.canTake && c.canTakeOpp(pickO), by: c.sessName ?? '' });
    if (r.kind !== 'ok') { setPick({ ...pick, err: r.kind === 'err' ? r.err : 'unauth' }); return; }
    mutate((d) => { d.rxsel = { ...d.rxsel, [pickO.id]: r.sel }; });
    const T = takeFromSel(pickO, r.sel, pickR, D.OPPS, HD.catalog, lang, t); if (pick.ch && ['phone', 'whatsapp', 'email'].includes(pick.ch)) T.ch = pick.ch;
    setBack(pick); setPick(null); setTake(T);
  };
  const pickDrawer: ReactNode = pick && pickO ? <RecommendationPickDrawer items={items} chosen={pick.ids[0] ?? null} error={pick.err ? t('rx.err.' + pick.err) : undefined} failed={pickFailed} summary={(() => { const z = D.CUS.find((x) => x.id === pickO.cid); return z ? <DrawerSummary icon="lightbulb" title={<CustomerName name={z.name} id={z.id} />} sub={oTitle(pickO, lang)} meta={pickO.id} badge={<StBadge st={pickO.status} size="sm" />} /> : undefined; })()}
    onChoose={(id) => setPick({ ...pick, ids: [id], err: '' })} onContinue={pickContinue} onCancel={() => setPick(null)} onRetry={() => setPick({ ...pick })} /> : null;
  const closeAll = () => { setTake(null); setPick(null); setBack(null); setBmail(null); setBview(false); };
  const mailDrawer: ReactNode = bview && bmail ? <BriefMailDrawer mail={bmail} ctx={{ lang, seed: Dref.current, catalog: HD.catalog, rxEnv: rxEnv(), today: TODAY }} onClose={() => setBview(false)} /> : null;
  return { take, setTake, pick, setPick, closeAll, openTake, openTakeSel, drawer: <>{pickDrawer ?? drawer}{mailDrawer}</> };
}
