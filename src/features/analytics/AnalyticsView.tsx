// Analytics (prototype anView / AChart / pageHead('analytics')). Presentational: state and actions come in as props.
// Markup equals the prototype (golden: baseline/golden/analytics.json); charts are the ApexChart adapter, so the library is created in an effect.
import { useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { ApexChart } from '../../design-system/adapters/ApexChart';
import type { ChartCtor } from '../../design-system/adapters/chartTypes';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { Select } from '../../design-system/components/Controls';
import { Tabs } from '../../design-system/components/Tabs';
import { AlertAction, EmptyState, ErrorState, LoadingState, RetryButton } from '../../design-system/components/States';
import { anBad, anChartOptions, anData, anFc, anFilt, anPeriod, type AnState, type RmRow, type RmTableState } from '../../domain/analytics/anState.ts';
import { PRESETS } from '../../domain/analytics/period.ts';
import { perfModel, type PerfEnv } from '../../domain/analytics/perf.ts';
import { can, roleHas } from '../../domain/roles/access.ts';
import { ROLES } from '../../domain/roles/roles.ts';
import type { HomeData } from '../../domain/home/data.ts';
import { RxMonitorCard } from '../home/HomeCards';
import { StateErr } from '../home/HomeParts';
import { ActCard, ExecCard, FindCard, FunnelCard, PerBar, PerfAlerts, ScoreTable, type PerfActions } from './AnParts';
import { TeamTable, type TeamActions } from './AnTeamTable';

export type AnStatus = 'idle' | 'loading' | 'ok' | 'error';
export interface AnHeadProps { A: AnState; env: PerfEnv; onPeriod(v: string): void; onFilters(): void; onExport(): void }
/** pageHead('analytics'). */
export function AnHead({ A, env, onPeriod, onFilters, onExport }: AnHeadProps) {
  const { t } = usePrefs(), n = anFc(A), P = anPeriod(A), exp = roleHas(env.role, 'export');
  return (
    <PageHeader crumbs={[['#/home', t('nav.home')], ['#/analytics', t('nav.analytics')]]} title={t('nav.analytics')} sub={t('an.sub') + ' · ' + t('scope.' + ROLES[env.role].an)}
      actions={<>
        <Select opts={PRESETS.map((p) => [p, t('pm.pre.' + p)] as const)} val={A.per} size="md" aria={t('an.range')} onChange={onPeriod} />
        <Button label={t('tbl.adv')} count={n} icon="filter_list" type="outlined" intent="neutral" onClick={onFilters} />
        {exp ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" disabled={!can(env.role, 'export') || !!P.err} onClick={onExport} /> : null}
      </>} />);
}

export interface AnViewProps {
  env: PerfEnv; A: AnState; status: AnStatus; err: string; meta: { empty: boolean; partial: boolean };
  chartFail: Readonly<Record<string, boolean>>; chartScn: boolean; noteamScn: boolean; crit: boolean; resetKey: number; chartLib?: ChartCtor;
  HD: HomeData; rmRows: readonly RmRow[]; rmState: RmTableState; dtFail: boolean; rebuild: number; dtLib?: DtLib | null; canExport: boolean;
  perf: PerfActions; team: TeamActions; onRetry(): void; onReset(): void; onChartFail(id: string): void;
}

function AChart({ id, title, q, nodata, partial, h = 260, p }: { id: string; title: string; q: string; nodata?: boolean; partial?: boolean; h?: number; p: AnViewProps }) {
  const { t } = usePrefs(), fail = !!p.chartFail[id] || p.chartScn;
  let body: ReactNode;
  if (fail) body = <ErrorState size="md" icon="bar_chart" title={t('chart.fail')} desc={t('chart.failD')} cta={<RetryButton onClick={p.onRetry as never} />} />;
  else if (nodata) body = <EmptyState size="md" icon="bar_chart" title={t('an.nodataC')} desc={t('an.noResD')} />;
  else {
    const part = !!p.meta.partial;
    body = <ApexChart id={id} minHeight={h} lib={p.chartLib} resetKey={p.resetKey} onFail={(cid) => p.onChartFail(cid)}
      dataKey={JSON.stringify([p.A, part, p.env.role, p.env.lang, p.rmState.page])} build={(b) => anChartOptions(id, b, cvRead, p.env, p.A, part)}
      fallback={<EmptyState size="sm" icon="bar_chart" title={t('chart.na')} desc={t('chart.naD')} />} />;
  }
  return <Card title={title} body={<><p className="mut">{q}</p>{partial && !fail ? <Alert intent="warning" text={t('an.partialC')} /> : null}{body}</>} />;
}
import { cv as cvRead } from '../../lib/cssVar';

// Analytics sections are tabs (owner 2026-11-25, AN-01): one section at a time; the tab names it, so the section keeps only its one-line description.
function AnTabs({ groups }: { groups: readonly (readonly [string, string, ReactNode])[] }) {
  const { t } = usePrefs(), [cur, setCur] = useState(0), i = Math.min(cur, groups.length - 1), g = groups[i]!;
  return (<>
    <div className="srtabs" data-testid="an-tabs"><Tabs items={groups.map(([h], n) => [String(n), t(h)] as const)} active={String(i)} size="md" onChange={(v) => setCur(Number(v))} /></div>
    <div id={`an-g${i + 1}`} key={i} className="anv-g" role="tabpanel"><Alert intent="info" role="status" text={t(g[1])} />{g[2]}</div>
  </>);
}

export function AnalyticsView(p: AnViewProps) {
  const { t } = usePrefs(), { env, A } = p, ttl = t('nav.analytics'), role = env.role;
  if (p.status === 'loading' || p.status === 'idle') return <Card title={ttl} body={<LoadingState size="lg" />} />;
  if (p.status === 'error') return <Card title={ttl} body={<StateErr code={p.err} back={['#/home', t('nav.home')]} onAction={p.onRetry as never} />} />;
  const reset = <div style={{ textAlign: 'center' }}><Button label={t('an.reset')} type="outlined" intent="neutral" onClick={p.onReset} /></div>;
  if (anBad(A)) return <Card title={t('an.invalidT')} body={<><EmptyState size="lg" icon="event_busy" title={t('an.invalidT')} desc={t('an.invalidD')} />{reset}</>} />;
  if (p.meta.empty) return <Card title={ttl} body={<EmptyState size="lg" icon="insights" title={t('an.noData')} desc={t('an.noDataD')} />} />;
  const D = anData(env, A), M = perfModel(env, anPeriod(A), anFilt(A));
  if (!D.opps.length && !D.acts.length && !D.eng.length) return <Card title={ttl} body={<><EmptyState size="lg" icon="search_off" title={t('an.noRes')} desc={t('an.noResD')} />{reset}</>} />;
  const part = !!p.meta.partial, n = D.opps.length;
  const outs = D.eng.filter((e) => e.out).length;
  const G: [string, string, ReactNode][] = [
    ['an.g.sum', 'an.g.sumD', <><PerBar M={M} env={env} /><ExecCard M={M} env={env} crit={p.crit} A={p.perf} /><Card title={t('pm.scoreT')} body={<ScoreTable M={M} env={env} />} /></>],
    ['an.h1', 'an.h1d', <><AChart id="an-trend" title={t('an.c.trend')} q={t('an.q.trend')} nodata={!n && !D.acts.length} h={280} p={p} /><div className="grid2"><AChart id="an-type" title={t('an.c.type')} q={t('an.q.type')} nodata={!n} p={p} /><AChart id="an-pri" title={t('an.c.pri')} q={t('an.q.pri')} nodata={!n} p={p} /></div></>],
    ['an.h2', 'an.h2d', <div className="grid2"><AChart id="an-action" title={t('an.c.action')} q={t('an.q.action')} nodata={!D.acts.length} partial={part} p={p} /><AChart id="an-rm" title={t('an.c.rm')} q={t('an.q.rm')} nodata={!n && !D.acts.length} p={p} /></div>],
    ['an.h3', 'an.h3d', <><div className="grid2"><AChart id="an-funnel" title={t('an.c.funnel')} q={t('an.q.funnel')} nodata={!n} p={p} /><AChart id="an-out" title={t('an.c.out')} q={t('an.q.out')} nodata={!outs} partial={part} p={p} /></div><FunnelCard M={M} env={env} A={p.perf} /></>],
    ['an.g.find', 'an.g.findD', <><FindCard M={M} env={env} A={p.perf} /><ActCard M={M} env={env} A={p.perf} /><RxMonitorCard data={p.HD} role={role} sessName={env.sessName} lang={env.lang} rxView={roleHas(role, 'rx.view')} noteam={env.flags.noteam} /></>],
    ['an.tbl', 'an.tblD', <Card body={<TeamTable rows={p.rmRows} state={p.rmState} fc={anFc(A)} role={role} canExport={p.canExport} dtFail={p.dtFail} rebuild={p.rebuild} dtLib={p.dtLib} actions={p.team} />} />],
  ];
  return (
    <>
      {ROLES[role].an === 'team' && p.noteamScn ? <Alert intent="warning" text={t('team.alert')} /> : null}
      {part ? <Alert intent="warning" text={t('an.partial')} extra={<AlertAction k="det.refresh" onClick={p.onRetry as never} />} /> : null}
      <PerfAlerts M={M} env={env} A={p.perf} />
      <AnTabs groups={G} />
    </>);
}
