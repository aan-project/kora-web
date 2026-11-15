// Marketing Home (prototype mktHome / mktRail / BriefRow): hero -> KPIs -> campaign pipeline -> audience opportunities -> five charts -> saved segments / requests -> RX monitor.
import { type MouseEventHandler, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import type { ChartCtor, ChartOptions } from '../../design-system/adapters/chartTypes';
import type { chartBase } from '../../design-system/adapters/chartBase';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { BStBadge } from '../../design-system/components/DomainBadges';
import { Icon } from '../../design-system/components/Icon';
import { IconTile } from '../../design-system/components/Hints';
import { EmptyState } from '../../design-system/components/States';
import { KPI } from '../../design-system/components/Widgets';
import { BSI } from '../../domain/badgeMaps';
import { TODAY } from '../../domain/data/dates.ts';
import { idr } from '../../domain/data/format.ts';
import type { HomeData } from '../../domain/home/data.ts';
import { distOptions } from '../../domain/home/rmHome.ts';
import { briefView, engOptions, mktRailSets, mktSets, segCounts, segOptions, segPerfOptions, type MktSets } from '../../domain/home/mktHome.ts';
import type { CalState } from '../../domain/home/schedule.ts';
import { segName, mktDot, type Brief } from '../../domain/marketing';
import { critSummary, audMatch } from '../../domain/marketing/audience.ts';
import { cv } from '../../lib/cssVar';
import { dfmt } from '../../lib/dateFormat';
import { fill } from '../../i18n/fill.ts';
import type { Lang } from '../../i18n';
import type { SupFlags } from '../../domain/home/supHome.ts';
import { CalBlock, HLink, HPartial, HStale, HomeShell, MiniBtn, MiniC, MiniErr, MiniLink, RailErr, RemB, RemD, RoleHeroRich, StateErr } from './HomeParts';
import { ReqLi, RxMonitorCard, Table } from './HomeCards';
import { ChartBox, fillNodes } from './RmHome';
import { badgeProps } from '../../domain/badgeIcons';

type Click = MouseEventHandler<HTMLElement>;
type Base = ReturnType<typeof chartBase>;
const DASH = '—';
const BCHI: Record<string, string> = { email: 'mail_outline', whatsapp: 'chat', callcenter: 'support_agent', branch: 'storefront', other: 'hub' };

export interface MktPerms { segCreate: boolean; canSegCreate: boolean; briefCreate: boolean; canBriefCreate: boolean; briefUpdate: boolean; canBriefUpdate: boolean; rxView: boolean }

export function BriefRow({ b, data, perms, onOpen }: { b: Brief; data: HomeData; perms: MktPerms; onOpen?: (id: string) => void }) {
  const { t } = usePrefs(), { prefs } = usePrefs(), lang = prefs.lang, v = briefView(b, data.seed, data.mkt);
  const when = v.whenKey === 'in' ? fill(t('hr.mkt.inN'), { n: v.whenN }) : v.whenKey === 'left' ? fill(t('hr.mkt.leftN'), { n: v.whenN }) : t('hr.mkt.done');
  const tip = fill(t('hr.mkt.prog'), { p: v.p, s: dfmt(b.start, lang), e: dfmt(b.end, lang) }), edit = ['draft', 'rejected'].includes(b.status) && perms.briefUpdate;
  return (
    <div className="hp"><span className={`hp-ic i-${b.status === 'draft' ? 'purple' : BSI[b.status] || 'neutral'}`} title={t('brf.ch.' + b.ch)}><Icon name={BCHI[b.ch] || 'campaign'} /></span>
      <button type="button" className="hp-m" title={b.id + ' · ' + tip} onClick={() => onOpen?.(b.id)}>
        <span className="hp-t"><span className="fw6">{b.name}</span><BStBadge st={b.status} size="sm" /></span><span className="hp-s">{segName(data.mkt.segs, b.seg)} · {b.product}</span>
        <span className="hp-meta"><span><Icon name="groups" />{fill(t('mh.custN'), { n: v.audience })}</span><span className={`hp-due${v.today ? ' today' : ''}`}><Icon name="date_range" />{when}</span><span><Icon name="flag" />{t('pri.' + b.pri)}</span>{v.req ? <span><Icon name="outbox" />{v.req.id}</span> : null}</span></button>
      <span className="hp-sc pct" style={{ ['--ring-v' as string]: v.p }} role="img" aria-label={tip} title={tip}><span className="fw6">{v.p}%</span></span>
      <span className="hp-x"><Button icon={edit ? 'edit' : 'visibility'} type="soft" intent="brand" size="sm" title={t(edit ? 'hr.mkt.cont' : 'tbl.view')} aria={t(edit ? 'hr.mkt.cont' : 'tbl.view') + ' · ' + b.name} disabled={edit && !perms.canBriefUpdate} onClick={() => onOpen?.(b.id)} /></span></div>
  );
}

export interface MktRailProps { cal: CalState; data: HomeData; lang: Lang; perms: MktPerms; onSel?: (iso: string) => void; onNav?: (v: number) => void; onBrief?: (o: { id?: string; seg?: string }) => void }
export function MktRail({ cal, data, lang, perms, onSel, onNav, onBrief }: MktRailProps) {
  const { t } = usePrefs(), sel = cal.sel, R = mktRailSets(data.mkt, sel), rj = R.rj[0], dr = R.dr[0], idle = R.idle[0];
  const day = (b: Brief) => b.start === sel ? t('hr.mkt.starts') : b.end === sel ? t('hr.mkt.ends') : fill(t('hr.mkt.dayN'), { a: Math.round((Date.parse(sel) - Date.parse(b.start)) / 864e5) + 1, b: Math.round((Date.parse(b.end) - Date.parse(b.start)) / 864e5) + 1 });
  const items = R.L.length ? R.L.map((b) => (
    <button key={b.id} type="button" className={`si2 i-${b.status === 'rejected' ? 'warning' : b.status === 'draft' ? 'purple' : 'info'}`} onClick={() => onBrief?.({ id: b.id })}><span className="tm"><span className="fw6">{day(b)}</span></span>
      <span className="bd"><span className="fw6">{b.name}</span><span>{segName(data.mkt.segs, b.seg)} · {t('brf.ch.' + b.ch)}</span></span><span className="st"><BStBadge st={b.status} size="sm" /></span></button>
  )) : <EmptyState size="sm" icon="campaign" title={t('hr.mkt.calNone')} desc={t('hr.mkt.calNoneD')} />;
  return (
    <section className="card rail" tabIndex={0} aria-label={t('hr.rail')}><div className="cb">
      <CalBlock title={t('hr.mkt.cal')} cal={cal} acts={[]} lang={lang} onSel={onSel} onNav={onNav} dotFn={(iso) => mktDot(data.mkt.briefs, iso)} />
      <div className="rs"><div className="rs-h"><h2>{sel === TODAY ? t('hr.mkt.today') : fill(t('hr.mkt.on'), { d: dfmt(sel, lang) })}</h2><LinkButton label={t('mh.viewAll')} href="#/marketing" type="link" size="sm" iconRight="arrow_forward" /></div><div className="sch">{items}</div></div>
      <div className="rs"><div className="rs-h"><h2>{t('hr.mkt.remT')}</h2></div><div>
        {rj ? <RemB cls="i-warning" ic="undo" ti={t('hr.mkt.rj')} sub={fill(t('hr.mkt.rjN'), { n: R.rj.length, b: rj.name })} onClick={() => onBrief?.({ id: rj.id })} /> : <RemD cls="i-warning" ic="undo" ti={t('hr.mkt.rj')} sub={t('hr.mkt.rjNone')} />}
        {dr ? <RemB cls="i-purple" ic="edit_note" ti={t('hr.mkt.dr')} sub={fill(t('hr.mkt.drN'), { n: R.dr.length, b: dr.name })} onClick={() => onBrief?.({ id: dr.id })} /> : <RemD cls="i-purple" ic="edit_note" ti={t('hr.mkt.dr')} sub={t('hr.mkt.drNone')} />}
        <RemD cls="i-info" ic="hourglass_top" ti={t('hr.mkt.pr')} sub={R.pr.length ? fill(t('hr.mkt.prN'), { n: R.pr.length }) : t('hr.mkt.prNone')} />
        {idle && perms.briefCreate ? <RemB cls="i-success" ic="group" ti={t('hr.mkt.idle')} sub={fill(t('hr.mkt.idleN'), { n: R.idle.length, s: idle.name })} onClick={() => onBrief?.({ seg: idle.id })} /> : <RemD cls="i-success" ic="group" ti={t('hr.mkt.idle')} sub={t('hr.mkt.idleNone')} />}
      </div></div>
    </div></section>
  );
}

export interface MktHomeProps {
  name: string; hour: number; lang: Lang; data: HomeData; flags: SupFlags; role?: string; perms: MktPerms; rail: ReactNode; logCard?: ReactNode; /** the Signal rules & data card (rule HM-03) */ rulesCard?: ReactNode; chartLib?: ChartCtor;
  /** Options of the analytics chart `an-funnel` (arrive with the Analytics milestone); the container is rendered either way. */
  anFunnelBuild?: (base: Base) => ChartOptions;
  onRetry?: Click; onAudOpen?: (otype?: string) => void; onBriefOpen?: (o: { id?: string; seg?: string }) => void;
}
export function MktHome({ name,  hour, lang, data, flags, perms, rail, logCard, rulesCard, chartLib, anFunnelBuild, onRetry, onAudOpen, onBriefOpen }: MktHomeProps) {
  const { t, prefs } = usePrefs(), S = data.seed, X: MktSets = mktSets(S, data.mkt, flags), eo = !!flags.opp, ek = !!flags.kpi, part = !!flags.partial, ts = ['sm', 'md', 'lg'].includes(prefs.table) ? prefs.table : 'md';
  const sum = eo ? t('hm.oppErr') : fillNodes(t('hr.mkt.sum'), { c: X.reach, s: <HLink label={fill(t('hr.mkt.s'), { n: X.segA.length })} href="#/marketing" />, b: <HLink label={fill(t('hr.mkt.b'), { n: X.live.length })} href="#/marketing" />, r: X.pr.length });
  const bt = X.byT[0], f1 = X.fin[0], rq1 = f1 && data.mkt.reqs.find((r) => r.id === f1.reqId);
  const m1 = <MiniC icon="group_add" title={t('hr.mkt.m1')}>{eo ? <MiniErr onRetry={onRetry} /> : bt && bt.cs.length
    ? <><span className="mut"><span className="fw6">{t('type.' + bt.k)}</span> · {fill(t('mh.custN'), { n: bt.cs.length })}</span><span className="mut">{segCounts(bt.cs)}</span>
      {perms.segCreate ? <MiniBtn label={t('aud.build')} disabled={!perms.canSegCreate} onClick={() => onAudOpen?.(bt.k)} /> : <MiniLink label={t('mh.viewAll')} href="#/marketing" />}</>
    : <span className="mut">{t('hr.mkt.m1none')}</span>}</MiniC>;
  const m2 = <MiniC icon="edit_note" title={t('hr.mkt.m2')}>{f1
    ? <><span className="mut"><span className="fw6">{f1.name}</span> · {t('bs.' + f1.status)}</span><span className="mut">{f1.status === 'rejected' && rq1 && rq1.notes ? rq1.notes : fill(t('hr.mkt.m2w'), { s: dfmt(f1.start, lang), e: dfmt(f1.end, lang) })}</span>
      <MiniBtn label={t('hr.mkt.cont')} disabled={!perms.canBriefUpdate} onClick={() => onBriefOpen?.({ id: f1.id })} /></>
    : <span className="mut">{t('hr.mkt.m2none')}</span>}</MiniC>;
  const cta = <div className="rw">{perms.segCreate ? <Button label={t('aud.build')} icon="group_add" disabled={!perms.canSegCreate} onClick={() => onAudOpen?.()} /> : null}{perms.briefCreate ? <Button label={t('brf.create')} icon="edit_note" type="outlined" intent="neutral" disabled={!perms.canBriefCreate} onClick={() => onBriefOpen?.({})} /> : null}</div>;
  const hero = <RoleHeroRich name={name} hour={hour} tag={t('role.mkt.q')} sum={sum} cta={cta} side={<>{m1}{m2}</>} />;
  const kp = ek ? <Card title={t('hm.kpiT')} body={<StateErr code="error" size="sm" onAction={onRetry} />} /> : (
    <div className="kpis k4">
      <KPI label={t('mh.k1')} n={eo ? DASH : X.A.length} note={t('mh.k1n')} /><KPI label={t('mh.k2')} n={eo ? DASH : X.ca.length} note={fill(t('mh.k2n'), { n: eo ? DASH : X.camp.length })} />
      <KPI label={t('mh.k3')} n={part ? DASH : X.e30} note={t('mh.k3n')} /><KPI label={t('mh.k4')} n={part ? DASH : X.conv.length} note={fill(t('an.n.conv'), { a: idr(X.amt, lang) })} />
    </div>
  );
  const viewAll = <LinkButton label={t('mh.viewAll')} href="#/marketing" type="link" size="sm" iconRight="arrow_forward" />;
  const pipe = <Card title={t('hr.mkt.pipe')} flush actions={viewAll} body={X.pipe.length ? <>{X.pipe.map((b) => <BriefRow key={b.id} b={b} data={data} perms={perms} onOpen={(id) => onBriefOpen?.({ id })} />)}</> : <EmptyState size="sm" icon="campaign" title={t('hr.mkt.pipeNone')} desc={t('hr.mkt.pipeNoneD')} />} />;
  const audRows = X.byT.map(({ k, cs }) => (
    <tr key={k}><td>{t('type.' + k)}</td><td><Badge label={t('sig.' + k)} {...badgeProps('signalType', k)} /></td><td className="num">{cs.length}</td><td>{segCounts(cs)}</td>
      <td className="fr">{perms.segCreate ? <Button label={t('aud.build')} type="transparent" size={ts} disabled={!perms.canSegCreate || !cs.length} onClick={() => onAudOpen?.(k)} /> : null}</td></tr>
  ));
  const aud = <Card title={t('mh.audT')} body={<><p className="mut">{t('mh.audQ')}</p>{eo ? <StateErr code="error" size="sm" onAction={onRetry} /> : <Table minW={720}
    head={<><th>{t('mh.th.type')}</th><th>{t('mh.th.sig')}</th><th className="num">{t('mh.th.n')}</th><th>{t('mh.th.seg')}</th><th className="fr"><span className="sr-only">{t('tbl.action')}</span></th></>} rows={audRows} />}</>} />;
  const saved = <Card title={t('mh.saved')} flush={X.segA.length > 0} actions={viewAll} body={X.segA.length ? <>{X.segA.slice(0, 4).map((x) => (
    <div className="li" key={x.id}><IconTile icon="group" /><div className="m"><span className="t">{x.name} <span className="mut">· {x.id}</span></span><span className="mut">{critSummary(x.crit, x.inc, lang)}</span></div>
      <div className="x"><span className="mut">{fill(t('mh.custN'), { n: audMatch(x.crit, x.inc, S, lang).length })}</span></div>
      {perms.briefCreate ? <Button label={t('mw.brief')} type="transparent" size="sm" disabled={!perms.canBriefCreate} onClick={() => onBriefOpen?.({ seg: x.id })} /> : null}</div>))}</>
    : <EmptyState size="sm" icon="group_add" title={t('mw.noSegT')} desc={t('mw.noSegD')} />} />;
  const reqs = <Card title={t('mh.reqs')} flush={X.reqs.length > 0} actions={viewAll} body={X.reqs.length ? <>{X.reqs.map((r) => <ReqLi key={r.id} r={r} data={data} lang={lang} reviewer={false} />)}</> : <EmptyState size="sm" icon="outbox" title={t('mw.noReqT')} desc={t('mw.noReqD')} />} />;
  const cb = { failed: flags.chart, onRetry, lib: chartLib } as const, dk = S.ENG.length + ':' + S.ACTS.map((a) => a.state).join();
  const main = <>
    {hero}<HPartial on={part} onRetry={onRetry} /><HStale on={!!flags.stale} lang={lang} onRetry={onRetry} />{kp}{pipe}{rulesCard}{aud}
    <div className="grid2"><ChartBox id="h-segperf" title={t('mh.perf')} q={t('mh.perfQ')} {...cb} dataKey={dk} build={(b) => segPerfOptions(b, cv, S, lang)} /><ChartBox id="h-eng" title={t('mh.eng')} q={t('mh.engQ')} {...cb} dataKey={dk} build={(b) => engOptions(b, cv, S, lang)} /></div>
    <div className="grid2"><ChartBox id="h-seg" title={t('mh.seg')} q={t('mh.segQ')} {...cb} dataKey={S.OPPS.map((o) => o.type + o.status).join()} build={(b) => segOptions(b, cv, S, lang)} />
      <ChartBox id="dist" title={t('home.dist')} q={t('home.distQ')} {...cb} dataKey={S.OPPS.map((o) => o.type + o.status).join()} build={(b) => distOptions(b, cv, S.OPPS, lang)} /></div>
    <ChartBox id="an-funnel" title={t('an.c.funnel')} q={t('an.q.funnel')} {...cb} build={(b) => anFunnelBuild?.(b) ?? b} />
    <div className="grid2">{saved}{reqs}</div>
    <RxMonitorCard data={data} role="mkt" sessName={name} lang={lang} rxView={perms.rxView} />{logCard}
  </>;
  return <HomeShell main={main} rail={rail} railError={flags.rail ? <RailErr onRetry={onRetry} /> : undefined} />;
}
