// Branch Manager Home (prototype supHome): hero -> KPIs -> team priority list -> workload / overdue -> requests -> RX monitor -> charts -> signals -> rail.
import { type MouseEventHandler, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import type { ChartCtor, ChartOptions } from '../../design-system/adapters/chartTypes';
import { chartBase } from '../../design-system/adapters/chartBase';
import { Alert } from '../../design-system/components/Alert';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { AStBadge } from '../../design-system/components/DomainBadges';
import { Badge } from '../../design-system/components/Badge';
import { IconTile } from '../../design-system/components/Hints';
import { Meter } from '../../design-system/components/States';
import { KPI } from '../../design-system/components/Widgets';
import { CHI } from '../../domain/badgeMaps';
import { aStatus } from '../../domain/data/derive.ts';
import { agoLabel, dueLabel, oTitle } from '../../domain/data/format.ts';
import type { HomeData } from '../../domain/home/data.ts';
import { CHINT } from '../../domain/home/schedule.ts';
import { noActHi, statusOptions, supProposals, supSets, type SupFlags } from '../../domain/home/supHome.ts';
import { aTitle, cusName } from '../../domain/home/util.ts';
import { segName } from '../../domain/marketing';
import { TEAM } from '../../domain/roles/roles';
import { teamMembers } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles';
import { cv } from '../../lib/cssVar';
import { fill } from '../../i18n/fill.ts';
import type { Lang } from '../../i18n';
import { Avatar, HAct, HLink, HPartial, HStale, HomeShell, MiniBtn, MiniC, MiniErr, MiniLink, PrioRow, RailErr, RoleHeroRich, StateErr } from './HomeParts';
import { RxMonitorCard, SupReqCard } from './HomeCards';
import { ChartBox, fillNodes } from './RmHome';
import { CustomerName, UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';

type Click = MouseEventHandler<HTMLElement>;
const DASH = '—';

export interface SupPerms { roleTake: boolean; canTake: boolean; roleAssign: boolean; canAssign: boolean; roleReview: boolean; canReview: boolean; rxView: boolean }
export interface SupHomeProps {
  name: string; hour: number; lang: Lang; data: HomeData; flags: SupFlags; perms: SupPerms; role: RoleKey; rail: ReactNode; logCard?: ReactNode; /** the Signal rules & data card (rule HM-03) */ rulesCard?: ReactNode; chartLib?: ChartCtor;
  /** Options of the analytics chart `an-rm` (arrives with the Analytics milestone); the container is rendered either way. */
  anRmBuild?: (base: ReturnType<typeof chartBase>) => ChartOptions;
  onRetry?: Click; onRemGo?: (tab: string) => void; onTake?: (oppId: string) => void; onAssign?: (oppId: string) => void; onReqOpen?: (id: string) => void; onRmOpps?: (rm: string) => void;
}
export function SupHome({ name, hour, lang, data, flags, perms, role, rail, logCard, rulesCard, chartLib, anRmBuild, onRetry, onRemGo, onTake, onAssign, onReqOpen, onRmOpps }: SupHomeProps) {
  const { t } = usePrefs(), S = data.seed, X = supSets(teamMembers({}, name), TEAM.id, S.OPPS, S.ACTS, S.OUTS, data.mkt, flags), eo = !!flags.opp, ek = !!flags.kpi, part = !!flags.partial;
  const PR = supProposals(data.rules, name), o1 = X.hpNo[0], b1 = X.pend[0] && data.mkt.briefs.find((b) => b.id === X.pend[0].briefId);
  const sum = eo ? t('hm.oppErr') : fillNodes(t('hr.sup.sum'), { a: <HLink label={fill(t('hr.sup.a'), { n: X.A.length })} href="#/opportunities" />, h: X.H.length, d: X.due, o: <HAct label={fill(t('hr.sup.o'), { n: X.over.length })} onClick={() => onRemGo?.('over')} /> });
  const m1 = <MiniC icon="person_add" title={t('hr.sup.m1')}>{eo ? <MiniErr onRetry={onRetry} /> : o1
    ? <><span className="mut">{fill(t('hr.sup.m1n'), { n: X.hpNo.length })}</span><span className="mut"><span className="fw6"><CustomerName name={cusName(S.CUS, o1.cid)} id={o1.cid} /></span> · {oTitle(o1, lang)} · <UserName name={o1.rm} /></span>
      {perms.roleAssign ? <MiniBtn label={t('hr.assign')} disabled={!perms.canAssign} onClick={() => onAssign?.(o1.id)} /> : <MiniLink label={t('tbl.view')} href={'#/opportunities/' + o1.id} />}</>
    : <span className="mut">{t('hr.sup.m1none')}</span>}</MiniC>;
  const p0 = X.pend[0];
  const m2 = <MiniC icon="outbox" title={t('hr.sup.m2')}>{X.pend.length
    ? <><span className="mut">{fill(t('hr.reqN'), { n: X.pend.length })}</span><span className="mut"><span className="fw6">{b1 ? b1.name : p0.briefId}</span> · {segName(data.mkt.segs, p0.seg)} · {t('pri.' + p0.pri)}</span><MiniBtn label={t('rq.review')} disabled={!perms.canReview} onClick={() => onReqOpen?.(p0.id)} /></>
    : <span className="mut">{t('hr.reqNone')}</span>}</MiniC>;
  const hero = <RoleHeroRich name={name} hour={hour} tag={fill(t('sh.team'), { id: TEAM.id, n: X.mem.length, lead: TEAM.lead })} sum={sum} cta={<LinkButton label={t('hr.sup.cta')} href="#/opportunities" icon="arrow_forward" size="md" />} side={<>{m1}{m2}</>} />;
  const kp = ek ? <Card title={t('hm.kpiT')} body={<StateErr code="error" size="sm" onAction={onRetry} />} /> : (
    <div className="kpis k4">
      <KPI label={t('sh.k1')} n={PR.waiting} note={t('sh.k1n')} /><KPI label={t('sh.k2')} n={PR.rejected} note={t('sh.k2n')} />
      <KPI label={t('sh.k3')} n={PR.published} note={t('sh.k3n')} /><KPI label={t('sh.k4')} n={PR.draft} note={t('sh.k4n')} />
    </div>
  );
  const prioRows = X.top.slice(0, 6).map((o) => <PrioRow key={o.id} o={o} lang={lang} customer={cusName(S.CUS, o.cid)} opt={{ rm: true, assign: perms.roleAssign }} noActHi={noActHi(o, S.OPPS, S.ACTS)}
    roleTake={perms.roleTake} canTake={perms.canTake} onTake={() => onTake?.(o.id)} roleAssign={perms.roleAssign} canAssign={perms.canAssign} onAssign={() => onAssign?.(o.id)} />);
  const prio = <Card title={t('hr.sup.prio')} flush actions={<LinkButton label={t('home.viewAll')} href="#/opportunities" type="link" size="sm" iconRight="arrow_forward" />} body={eo ? <StateErr code="error" size="sm" onAction={onRetry} /> : prioRows.length ? <>{prioRows}</> : <div className="li mut">{t('hm.noOpp')}</div>} />;
  const wl0 = X.load.map((r) => {
    const ov = r.a.filter((x) => aStatus(x) === 'overdue').length, h = r.o.filter((x) => x.pri === 'high').length, cvn = S.OUTS.filter((x) => x.key === 'converted' && S.OPPS[x.oi].rm === r.rm).length;
    return (
      <div className="li" key={r.rm}><Avatar name={r.rm} /><div className="m"><span className="t"><UserName name={r.rm} /></span><span className="mut">{fill(t('hr.wl.line'), { o: r.o.length, h, a: r.a.length, c: cvn })}</span><Meter v={Math.round(r.o.length / X.maxLoad * 100)} /></div>
        <div className="x">{ov ? <Badge label={fill(t('hr.wl.over'), { n: ov })} {...badgeProps('fixed', 'hr.wl.over')} /> : <Badge label={t('hr.wl.ok')} {...badgeProps('fixed', 'hr.wl.ok')} />}</div>
        <Button icon="chevron_right" type="transparent" intent="neutral" size="sm" aria={fill(t('hr.wl.open'), { n: r.rm })} onClick={() => onRmOpps?.(r.rm)} /></div>
    );
  });
  const wl = <Card title={t('sh.wl')} flush actions={<LinkButton label={t('nav.analytics')} href="#/analytics" type="link" size="sm" iconRight="arrow_forward" />} body={<>{flags.noteam ? <Alert intent="warning" text={t('hr.noteam')} /> : null}{eo ? <StateErr code="error" size="sm" onAction={onRetry} /> : <>{wl0}</>}</>} />;
  const ol = X.over.slice().sort((x, y) => x.due.localeCompare(y.due)).map((a) => {
    const o = S.OPPS[a.oi];
    return (
      <div className="li" key={a.id}><IconTile icon={CHI[a.ch]} intent={CHINT[a.ch] || 'info'} /><div className="m"><span className="t">{aTitle(a, lang)} <span className="mut">· <CustomerName name={cusName(S.CUS, o.cid)} id={o.cid} /></span></span><span className="mut"><UserName name={a.rm} /> · {oTitle(o, lang)}</span></div>
        <div className="x"><AStBadge st="overdue" size="sm" /><span className="mut">{dueLabel(a.due, lang)}</span></div><LinkButton icon="chevron_right" href={'#/opportunities/' + o.id} type="transparent" intent="neutral" size="sm" aria={t('tbl.view')} title={t('tbl.view')} /></div>
    );
  });
  const ovc = <Card title={t('sh.over')} flush body={part ? <StateErr code="error" size="sm" onAction={onRetry} /> : ol.length ? <>{ol}</> : <div className="li mut">{t('sh.noOver')}</div>} actions={<Button label={t('home.viewAll')} type="link" size="sm" onClick={() => onRemGo?.('over')} />} />;
  const sigRows = X.signals.map((o, i) => <div className="li" key={o.id}><div className="m"><span className="t">{t('sig.' + o.type)}</span><span className="mut">{part && i % 2 ? DASH : <><CustomerName name={cusName(S.CUS, o.cid)} id={o.cid} /> · <UserName name={o.rm} /></>}</span></div><span className="mut">{part && i % 2 ? DASH : agoLabel(o.created, lang)}</span></div>);
  const sigs = <Card title={t('hr.sup.sigs')} flush body={eo ? <StateErr code="error" size="sm" onAction={onRetry} /> : sigRows.length ? <>{sigRows}</> : <div className="li mut">{t('hm.noSig')}</div>} />;
  const main = <>
    {hero}<HPartial on={part} onRetry={onRetry} /><HStale on={!!flags.stale} lang={lang} onRetry={onRetry} />{kp}{prio}{rulesCard}
    <div className="grid2">{wl}{ovc}</div>
    <SupReqCard data={data} team={TEAM.id} lang={lang} reviewer={perms.roleReview} onOpen={onReqOpen} />
    <RxMonitorCard data={data} role={role} sessName={name} lang={lang} rxView={perms.rxView} noteam={flags.noteam} />
    <div className="grid2">
      <ChartBox id="h-status" title={t('sh.st')} q={t('sh.stQ')} failed={flags.chart} onRetry={onRetry} lib={chartLib} dataKey={S.OPPS.map((o) => o.status).join()} build={(base) => statusOptions(base, cv, X.mem, S.OPPS, lang)} />
      <ChartBox id="an-rm" title={t('an.c.rm')} q={t('an.q.rm')} failed={flags.chart} onRetry={onRetry} lib={chartLib} build={(base) => anRmBuild?.(base) ?? base} />
    </div>
    {sigs}{logCard}
  </>;
  return <HomeShell main={main} rail={rail} railError={flags.rail ? <RailErr onRetry={onRetry} /> : undefined} />;
}
