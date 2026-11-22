// RM Home (prototype homeView for role rm): hero -> KPIs -> priority list -> charts -> recent signals -> activity log -> sticky rail.
// Presentational: data, scenario flags, clock and permissions come in as props; actions go out as callbacks.
import { Fragment, useState, type MouseEventHandler, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { ApexChart } from '../../design-system/adapters/ApexChart';
import type { ChartCtor } from '../../design-system/adapters/chartTypes';
import { cv } from '../../lib/cssVar';
import { Card } from '../../design-system/components/Card';
import { LinkButton } from '../../design-system/components/Button';
import { EmptyState, ErrorState, RetryButton } from '../../design-system/components/States';
import { KPI } from '../../design-system/components/Widgets';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { agoLabel, dueLabel, oWhat } from '../../domain/data/format.ts';
import type { Activity, Customer, Opportunity } from '../../domain/data/types.ts';
import { distOptions, prioTrend, prioTrendOptions, rmHomeSets, trendOptions, type RmHomeFlags } from '../../domain/home/rmHome.ts';
import { cusName } from '../../domain/home/util.ts';
import { fill } from '../../i18n/fill.ts';
import type { Lang } from '../../i18n';
import { HomeShell, HLink, HPartial, HStale, MiniBtn, MiniC, PrioRow, RailErr, RoleHeroRich, StateErr } from './HomeParts';
import { CustomerName } from '../shared/UserName';

type Click = MouseEventHandler<HTMLElement>;
const DASH = '—';

/** Replaces `{a}` / `{b}` of a translated sentence by elements (the prototype fills HTML links into an escaped template). */
export function fillNodes(tpl: string, nodes: Record<string, ReactNode>): ReactNode {
  return tpl.split(/(\{[a-z]\})/).map((p, i) => { const m = /^\{([a-z])\}$/.exec(p); return m && m[1] in nodes ? <Fragment key={i}>{nodes[m[1]]}</Fragment> : p; });
}

export function ChartBox({ id, title, q, failed, build, dataKey, onRetry, lib }: { id: string; title: string; q: string; failed?: boolean; build: Parameters<typeof ApexChart>[0]['build']; dataKey?: string; onRetry?: Click; lib?: ChartCtor }) {
  const { t } = usePrefs();
  return (
    <Card title={title} body={<>
      <p className="mut">{q} · {t('chart.team')}</p>
      {failed ? <ErrorState size="md" icon="bar_chart" title={t('hm.chartErr')} desc={t('chart.failD')} cta={<RetryButton onClick={onRetry as never} />} />
        : <ApexChart id={id} build={build} dataKey={dataKey} lib={lib} fallback={<EmptyState size="sm" icon="bar_chart" title={t('chart.na')} desc={t('chart.naD')} />} />}
    </>} />
  );
}

const PRIS_KEY = (tr: ReturnType<typeof prioTrend>): string => tr.series.high.join(',') + '/' + tr.series.medium.join(',') + '/' + tr.series.low.join(',');
export interface RmHomeProps {
  me: string; hour: number; lang: Lang; opps: readonly Opportunity[]; acts: readonly Activity[]; customers: readonly Customer[]; flags: RmHomeFlags;
  roleTake: boolean; canTake: boolean; rail: ReactNode; logCard?: ReactNode; /** the Signal rules & data card (rule HM-03) */ rulesCard?: ReactNode; chartLib?: ChartCtor;
  onRetry?: Click; onTake?: (oppId: string) => void; onReengage?: () => void;
}
export function RmHome({ me, hour, lang, opps, acts, customers, flags, roleTake, canTake, rail, logCard, rulesCard, chartLib, onRetry, onTake, onReengage}: RmHomeProps) {
  const { t } = usePrefs(), [wk, setWk] = useState('12');
  const S = rmHomeSets(me, opps, acts, customers, flags), eo = !!flags.opp, ek = !!flags.kpi, part = !!flags.partial, top0 = S.top[0];
  const eb = <><span className="mut">{t('hm.oppErr')}</span><RetryButton size="sm" onClick={onRetry as never} /></>;
  const sum = eo ? t('hm.oppErr') : fillNodes(t('hero.sum'), {
    a: <HLink label={fill(t('hero.a'), { n: S.A.length })} href="#/opportunities" />,
    b: <LinkButton label={fill(t('hero.b'), { n: S.due })} href="#/activities" type="link" size="md" />,
  });
  const side = <>
    <MiniC icon="bolt" title={t('nba.t')}>{top0 && !eo
      ? <><span className="mut"><CustomerName name={cusName(customers, top0.cid)} id={top0.cid} /> · {oWhat(top0, lang)}</span><span className="mut">{t('ch.' + top0.ch)} · {dueLabel(top0.due, lang)}</span><MiniBtn label={t('nba.cta')} onClick={() => onTake?.(top0.id)} /></>
      : eo ? eb : <span className="mut">{t('nba.none')}</span>}</MiniC>
    <MiniC icon="person_search" title={t('re.t')}>{S.reengage.length
      ? <><span className="mut">{fill(t('re.d'), { n: S.reengage.length })}</span><span className="mut">{S.reengage.slice(0, 2).map((c, i) => <Fragment key={c.id}>{i ? ', ' : ''}<CustomerName name={c.name} id={c.id} /></Fragment>)}{S.reengage.length > 2 ? '…' : ''}</span><MiniBtn label={t('re.cta')} onClick={onReengage as never} /></>
      : eo ? eb : <span className="mut">{t('re.none')}</span>}</MiniC>
  </>;
  const weeks = Number(wk), tr = prioTrend(S.mine, weeks);
  const chart = <>
    <div className="hero-chh"><h2>{t('hm.ptT')}</h2><SegmentedControl id="hm-period" aria={t('hm.ptA')} size="sm" val={wk} items={[['4', t('hm.pt4')], ['12', t('hm.pt12')], ['26', t('hm.pt26')]]} onChange={setWk} /></div>
    {flags.chart ? <ErrorState size="md" icon="bar_chart" title={t('hm.chartErr')} desc={t('chart.failD')} cta={<RetryButton onClick={onRetry as never} />} />
      : <ApexChart id="hm-prio" build={(b) => prioTrendOptions(b, cv, tr, lang)} dataKey={'p|' + lang + '|' + wk + '|' + PRIS_KEY(tr)} lib={chartLib} fallback={<EmptyState size="sm" icon="bar_chart" title={t('chart.na')} desc={t('chart.naD')} />} />}
  </>;
  const hero = <RoleHeroRich name={me} hour={hour} tag={t('hero.tag')} sum={sum} cta={<LinkButton label={t('hero.cta')} href="#/opportunities" icon="arrow_forward" size="md" />} side={side} chart={chart} />;
  const kpis = ek ? <Card title={t('hm.kpiT')} body={<StateErr code="error" size="sm" onAction={onRetry} />} /> : (
    <div className="kpis k4">
      <KPI label={t('home.kOpp')} n={eo ? DASH : S.A.length} note={fill(t('home.kOppN'), { n: S.newToday })} />
      <KPI label={t('home.kHigh')} n={eo ? DASH : S.H.length} note={t('home.kHighN')} />
      <KPI label={t('home.kDue')} n={part ? DASH : S.due} note={t('home.kDueN')} />
      <KPI label={t('home.kFu')} n={part ? DASH : S.fu} note={t('home.kFuN')} />
    </div>
  );
  const rows = S.top.map((o) => <PrioRow key={o.id} o={o} lang={lang} customer={cusName(customers, o.cid)} roleTake={roleTake} canTake={canTake} roleAssign={false} canAssign={false} onTake={() => onTake?.(o.id)} />);
  const prio = eo ? <StateErr code="error" size="sm" onAction={onRetry} /> : rows.length ? <>{rows}</> : <div className="li mut">{t('hm.noOpp')}</div>;
  const sigRows = S.signals.map((o, i) => (
    <div className="li" key={o.id}><div className="m"><span className="t">{t('sig.' + o.type)}</span><span className="mut">{part && i % 2 ? DASH : <CustomerName name={cusName(customers, o.cid)} id={o.cid} />}</span></div><span className="mut">{part && i % 2 ? DASH : agoLabel(o.created, lang)}</span></div>
  ));
  const sigs = eo ? <StateErr code="error" size="sm" onAction={onRetry} /> : sigRows.length ? <>{sigRows}</> : <div className="li mut">{t('hm.noSig')}</div>;
  const main = <>
    {hero}<HStale on={!!flags.stale} lang={lang} onRetry={onRetry} /><HPartial on={part} onRetry={onRetry} />{kpis}
    <Card title={t('home.prio')} flush actions={<LinkButton label={t('home.viewAll')} href="#/opportunities" type="link" size="sm" iconRight="arrow_forward" />} body={prio} />
    {rulesCard}
    <div className="grid2">
      <ChartBox id="dist" title={t('home.dist')} q={t('home.distQ')} failed={flags.chart} onRetry={onRetry} lib={chartLib} dataKey={opps.map((o) => o.type + o.status).join()} build={(base) => distOptions(base, cv, opps, lang)} />
      <ChartBox id="trend" title={t('home.trend')} q={t('home.trendQ')} failed={flags.chart} onRetry={onRetry} lib={chartLib} dataKey={opps.map((o) => o.created).join()} build={(base) => trendOptions(base, cv, opps, lang)} />
    </div>
    <Card title={t('home.sigs')} flush body={sigs} />
    {logCard}
  </>;
  return <HomeShell main={main} rail={rail} railError={flags.rail ? <RailErr onRetry={onRetry} /> : undefined} />;
}
