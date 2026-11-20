// Home route: loads like the prototype (api('home') with a version guard: 600 ms, or 3.5 s with the `slow` scenario; a failed load still shows the page,
// where the scenario flags explain what is wrong), then shows the view of the signed-in role. Only the RM view exists so far (M6.5); the other roles
// are rendered by `renderRole` (Branch Manager, marketing and admin arrive in slice 6.6).
import { rxPerf } from '../../domain/home/data.ts';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { Card } from '../../design-system/components/Card';
import type { ChartCtor } from '../../design-system/adapters/chartTypes';
import { can, roleHas, teamMembers } from '../../domain/roles/access';
import type { SeedData } from '../../domain/data/types';
import { minutesOf, reminders, calNav, calSelect, initialCal, type CalState } from '../../domain/home/schedule';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useMarketingOptional } from '../marketing/MarketingProvider';
import { HomeLoading, RailCard, RoleHero, StateErr, SupRem } from './HomeParts';
import { RmHome } from './RmHome';
import { SupHome, type SupHomeProps } from './SupHome';
import { MktHome, MktRail, type MktHomeProps } from './MktHome';
import { AdmHome, AdmRail } from './AdmHome';
import { defaultUsers } from '../../domain/home/admHome';
import type { RmHomeFlags } from '../../domain/home/rmHome';
import { createHomeData, type HomeData } from '../../domain/home/data';
import { supSets, teamOf } from '../../domain/home/supHome';
import { TEAM } from '../../domain/roles/roles';
import { anChartOptions, initialAn } from '../../domain/analytics/anState';
import type { PerfEnv } from '../../domain/analytics/perf';
import { cv } from '../../lib/cssVar';
import { intHealthy, intRows } from '../../domain/integration/status';
import { TODAY } from '../../domain/time';
import { useIntegration } from '../integration/useIntegration';
import { HomeRulesCard } from './HomeRulesCard';

const FLAGS = ['opp', 'kpi', 'partial', 'noopp', 'noact', 'stale', 'rail', 'chart', 'roledata', 'noteam', 'cfgchk'] as const;
const go = (hash: string) => { if (typeof location !== 'undefined') location.hash = hash; };

export interface HomeScreenProps {
  data?: SeedData; homeData?: HomeData; logCard?: ReactNode; anRmBuild?: SupHomeProps['anRmBuild']; anFunnelBuild?: MktHomeProps['anFunnelBuild']; chartLib?: ChartCtor; now?: () => Date;
  onTake?: (oppId: string) => void; onReengage?: () => void; onRemGo?: (tab: string) => void; onSchedule?: (actId: string) => void;
  onAssign?: (oppId: string) => void; onReqOpen?: (id: string) => void; onRmOpps?: (rm: string) => void;
  onAudOpen?: (otype?: string) => void; onBriefOpen?: (o: { id?: string; seg?: string }) => void;
}
export function HomeScreen({ data, homeData, logCard, anRmBuild, anFunnelBuild, onAudOpen: pAudOpen, onBriefOpen: pBriefOpen, onAssign, onReqOpen: pReqOpen, onRmOpps, chartLib, now = () => new Date(), onTake, onReengage, onRemGo, onSchedule }: HomeScreenProps) {
  const { prefs, t, brand } = usePrefs(), { sess, role } = useSession(), sc = useScenarioOptional(), mkt = useMarketingOptional();
  const onAudOpen = pAudOpen ?? ((otype?: string) => mkt?.openAud({ otype }));
  const onBriefOpen = pBriefOpen ?? ((o: { id?: string; seg?: string }) => mkt?.openBrief(o.id ?? null, { seg: o.seg }));
  const onReqOpen = pReqOpen ?? ((id: string) => mkt?.openReq(id));
  const app = useAppDataOptional(), shared = app?.data, rev = app?.rev;
  // The shared application records (M7) when the app provides them; otherwise the Home builds its own (tests, stand-alone use).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const HD = useMemo<HomeData>(() => homeData ?? (data ? { ...createHomeData(), seed: data } : shared ?? createHomeData()), [homeData, data, shared, rev]);
  const D = HD.seed, int = useIntegration();
  const rulesCard = <HomeRulesCard data={HD} />;   // rule HM-03: every Home has the Signal rules & data card
  const [status, setStatus] = useState<'loading' | 'ok'>('loading'), [cal, setCal] = useState<CalState>(initialCal), ver = useRef(0);
  const api = sc?.api;
  const load = useCallback(() => {
    const v = ++ver.current; setStatus('loading');
    const done = () => { if (v === ver.current) setStatus('ok'); };
    if (!api) { done(); return; }
    api('home', () => true).then(done, done);
  }, [api]);
  useEffect(() => { load(); return () => { ver.current++; }; }, [load]);
  const registerHooks = sc?.registerHooks;
  useEffect(() => (registerHooks ? registerHooks({ onChange: load }) : undefined), [registerHooks, load]);

  const flags = useMemo<RmHomeFlags & { noteam?: boolean }>(() => Object.fromEntries(FLAGS.map((f) => [f, !!sc?.isOn('home', f)])), [sc]);
  const retry = useCallback(() => { sc?.heal('home'); load(); }, [sc, load]);
  const me = sess?.name ?? '', d = now(), hour = d.getHours(), nowMin = minutesOf(d);

  // The charts `an-rm` (Branch Manager) and `an-funnel` (Marketing) are the Analytics charts shown on Home: the prototype draws them with anChart() from the Analytics state,
  // which here is the default state (last 30 days, no filters) because that state lives with the Analytics page.
  const anBuild = (id: string): NonNullable<SupHomeProps['anRmBuild']> => (base) => {
    const rxEnv = { lang: prefs.lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) };
    const env: PerfEnv = { lang: prefs.lang, role, sessName: me, flags: { noteam: !!sc?.isOn('analytics', 'noteam') }, active: sc?.active ?? new Set<string>(), seed: D, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: d };
    return anChartOptions(id, base, cv, env, initialAn(), false);
  };
  if (status === 'loading') return <HomeLoading />;
  if (flags.roledata) return <><RoleHero name={me} hour={hour} roleKey={role} /><Card title={t('rd.t')} body={<StateErr code="error" size="lg" onAction={retry} />} /></>;
  const goTab = onRemGo ?? (() => go('#/activities'));
  if (role === 'sup') {
    const rms = teamMembers({}, me), mem = teamOf(rms, flags), supActs = flags.noact ? [] : D.ACTS.filter((a) => mem.includes(a.rm));
    const X = supSets(rms, TEAM.id, D.OPPS, D.ACTS, D.OUTS, HD.mkt, flags);
    const rail = <RailCard cal={cal} acts={supActs} opps={D.OPPS} customers={D.CUS} now={nowMin} lang={prefs.lang} sup onSel={(iso) => setCal(calSelect(iso))} onNav={(v) => setCal((c) => calNav(c, v))} onGo={onSchedule}
      supRem={<SupRem reminders={{ overN: X.over.length, overRms: new Set(X.over.map((a) => a.rm)).size, pend: X.pend, hpNo: X.hpNo.length }} onGo={goTab} onReq={onReqOpen} onAn={() => go('#/analytics')} />} />;
    return <SupHome name={me} hour={hour} lang={prefs.lang} data={HD} flags={flags} role={role} rail={rail} logCard={logCard} rulesCard={rulesCard} chartLib={chartLib} anRmBuild={anRmBuild ?? anBuild('an-rm')} onRetry={retry} onRemGo={goTab} onAssign={onAssign}
      onReqOpen={onReqOpen} onRmOpps={onRmOpps} onTake={onTake} perms={{ roleTake: roleHas(role, 'opp.take'), canTake: can(role, 'opp.take'), roleAssign: roleHas(role, 'opp.assign'), canAssign: can(role, 'opp.assign'), roleReview: roleHas(role, 'engagementRequest.review'), canReview: can(role, 'engagementRequest.review'), rxView: roleHas(role, 'rx.view') }} />;
  }
  if (role === 'mkt') {
    const mp = { segCreate: roleHas(role, 'segment.create'), canSegCreate: can(role, 'segment.create'), briefCreate: roleHas(role, 'engagementBrief.create'), canBriefCreate: can(role, 'engagementBrief.create'),
      briefUpdate: roleHas(role, 'engagementBrief.update'), canBriefUpdate: can(role, 'engagementBrief.update'), rxView: roleHas(role, 'rx.view') };
    const rail = <MktRail cal={cal} data={HD} lang={prefs.lang} perms={mp} onSel={(iso) => setCal(calSelect(iso))} onNav={(v) => setCal((c) => calNav(c, v))} onBrief={onBriefOpen} />;
    return <MktHome name={me} hour={hour} lang={prefs.lang} data={HD} flags={flags} role={role} perms={mp} rail={rail} logCard={logCard} rulesCard={rulesCard} chartLib={chartLib} anFunnelBuild={anFunnelBuild ?? anBuild('an-funnel')} onRetry={retry} onAudOpen={onAudOpen} onBriefOpen={onBriefOpen} />;
  }
  if (role === 'adm') {
    const sr = intRows(int, TODAY), inputs = { brand, users: defaultUsers(), catalog: HD.catalog, weights: HD.weights, src: { conn: sr.filter((x) => x.conn === 'connected').length, total: sr.length, ok: intHealthy(int, TODAY) } };
    return <AdmHome name={me} hour={hour} lang={prefs.lang} inputs={inputs} data={D} flags={flags} logCard={logCard} rulesCard={rulesCard} onRetry={retry} rail={<AdmRail inputs={inputs} data={D} flags={flags} onRetry={retry} />} />;
  }
  const railActs = flags.noact ? [] : D.ACTS.filter((a) => a.rm === me);
  const rail = <RailCard cal={cal} acts={railActs} opps={D.OPPS} customers={D.CUS} now={nowMin} lang={prefs.lang} rem={reminders(railActs, D.OPPS, D.CUS, nowMin, prefs.lang)}
    onSel={(iso) => setCal(calSelect(iso))} onNav={(v) => setCal((c) => calNav(c, v))} onGo={onSchedule} onRem={onRemGo ?? (() => go('#/activities'))} />;
  return <RmHome me={me} hour={hour} lang={prefs.lang} opps={D.OPPS} acts={D.ACTS} customers={D.CUS} flags={flags} roleTake={roleHas(role, 'opp.take')} canTake={can(role, 'opp.take')}
    rail={rail} rulesCard={rulesCard} chartLib={chartLib} onRetry={retry} onTake={onTake} onReengage={onReengage ?? (() => go('#/customers'))} />;
}
