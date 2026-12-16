// The Signal-rules list (prototype srHead() for the list, srListPage(), srMonitor(), srCfDrawer()): alerts, stat cards, tabs Library / Monitoring (the Review queue and the governance drawer are gone, rule RL-02), and the confirmation dialog. Presentational.
import { DotText } from '../../design-system/components/DotText';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Alert } from '../../design-system/components/Alert';

import { Button, LinkButton } from '../../design-system/components/Button';
import { Disclaimers, Card } from '../../design-system/components/Card';
import { AlertAction, EmptyState } from '../../design-system/components/States';
import { Tabs } from '../../design-system/components/Tabs';
import { KPI, Spark, StatCards } from '../../design-system/components/Widgets';
import { dAdd } from '../../domain/data/dates.ts';
import { pctOf } from '../../domain/ids.ts';
import type { KitState } from '../../domain/kitState.ts';
import { can, roleHas } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';
import { srActionRows, srIsAdm, srKitList, srMonitorModel, srStats, srVisibleList, type SrKitPre, type SrListCtx } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { RulesKitTable, SrStBadge, type RulesKitActions } from './RulesKitTable';
import { ExtPerfCard, PerfCard, PerfSimHeading } from './PerfCard';
import { DataImpactCard } from './DataImpactCard';
import { RunCard } from './RunCard';
import { Chip } from '../../design-system/components/Chip';
import { ListTable, type LtCol, type LtFilter } from '../shared/ListTable';

export type RulesTab = 'lib' | 'act' | 'mon';

/** srHead() in list mode. */
export function RulesListHead({ role, anyRule, empty, onNew }: { role: RoleKey; anyRule: boolean; empty: boolean; onNew(): void }) {
  const { t } = usePrefs(), adm = srIsAdm(role);
  const crumbs: [string, string][] = [['#/home', t('nav.home')]];
  if (adm) crumbs.push(['#/rules', t('nav.rules')]);
  crumbs.push(['#/rules', t('nav.rulesL')]);
  const hint = adm ? 'sr.hintA' : roleHas(role, 'sig.propose') ? 'sr.hintP' : 'sr.hintV';
  const acts = <>
    {roleHas(role, 'sig.propose') && anyRule && !empty ? <Button label={t(adm ? 'sr.new' : 'sr.newP')} icon="add" disabled={!can(role, 'sig.propose')} onClick={onNew} /> : null}
  </>;
  return <PageHeader crumbs={crumbs} title={t('nav.rulesL')} sub={t(hint)} actions={roleHas(role, 'sig.propose') && anyRule && !empty ? acts : undefined} />;
}

export interface RulesListViewProps {
  ctx: SrListCtx; tab: RulesTab; kit: Record<SrKitPre, KitState>; actions: Record<SrKitPre, RulesKitActions>; recovered: boolean;
  dtFail: boolean; rebuild: number; dtLib?: DtLib | null; onTab(v: RulesTab): void; onRecOk(): void; onNew(): void;
}
export function RulesListView(p: RulesListViewProps) {
  const { t } = usePrefs(), c = p.ctx, V = srVisibleList(c), fx = c.fx, run = fx('srrun');
  const al = <>
    {run ? <Alert intent="danger" text={fill(t('sr.runFailT'), { d: dfmt(dAdd(-4), c.lang) })} /> : null}
    {fx('srsrc') ? <Alert intent="warning" text={t('sr.srcOffT')} /> : null}
    {fx('srstore') ? <Alert intent="warning" text={t('sr.storeT')} /> : null}
    {p.recovered ? <Alert intent="warning" text={t('sr.recoveredT')} extra={<AlertAction k="sr.dismiss" onClick={p.onRecOk as never} />} /> : null}
  </>;
  const note = t('sr.protoT2') + ' ' + t('sr.k.run') + ' 06:10 · ' + fill(t(run ? 'sr.k.runFail' : 'sr.k.runOk'), { d: dfmt(run ? dAdd(-4) : dAdd(-1), c.lang) });   // rule DC-01: a standing note of the page goes to the Disclaimers card at the bottom
  if (!V.length || fx('srempty')) {
    return <>{al}<Card body={<><EmptyState size="lg" icon="rule" title={t('sr.emptyT')} desc={t('sr.emptyD')} />{roleHas(c.role, 'sig.propose') ? <div style={{ textAlign: 'center' }}><Button label={t(srIsAdm(c.role) ? 'sr.new' : 'sr.newP')} icon="add" disabled={!can(c.role, 'sig.propose')} onClick={p.onNew} /></div> : null}</>} /><Disclaimers items={[note]} /></>;
  }
  const S = srStats(c), N = S.n, A = srActionRows(c), tab: RulesTab = p.tab === 'act' && !A.length ? 'lib' : p.tab;   // rule AC-01: the tab Needs my action is there only while something waits for the person
  const tabs = <Tabs items={[['lib', t('sr.tab.lib'), N], ...(A.length ? [['act', t('sr.tab.act'), A.length] as [string, string, number]] : []), ['mon', t('sr.tab.mon')]]} active={tab} size="md" onChange={(v) => p.onTab(v as RulesTab)} />;
  const stats = <StatCards items={[{ intent: 'success', n: S.active, label: t('sr.st.active'), pct: pctOf(S.active, N) }, { intent: 'info', n: S.pending, label: t('sr.st.proposed'), pct: pctOf(S.pending, N) }, { intent: 'danger', n: S.rejected, label: t('sr.st.rejected'), pct: pctOf(S.rejected, N) }, { intent: 'warning', n: S.paused, label: t('sr.st.paused'), pct: pctOf(S.paused, N) }]} />;
  const table = (pre: SrKitPre) => <RulesKitTable pre={pre} rows={tab === 'act' ? srKitList(pre, p.kit[pre], c).filter((r) => A.includes(r)) : srKitList(pre, p.kit[pre], c)} state={p.kit[pre]} ctx={c} dtFail={p.dtFail} rebuild={p.rebuild} dtLib={p.dtLib} actions={p.actions[pre]} />;
  const body = tab === 'mon' ? <><RunCard /><DataImpactCard /><PerfCard /><ExtPerfCard /><PerfSimHeading /><RulesMonitor ctx={c} /></> : table('sr');
  return <>{al}{stats}<Card body={<><div className="srtabs">{tabs}</div>{body}</>} /><Disclaimers items={[note]} /></>;
}

/** srMonitor(): execution monitoring, simulated history derived from the demo data. */
export function RulesMonitor({ ctx: c }: { ctx: SrListCtx }) {
  const { t, prefs } = usePrefs(), M = srMonitorModel(c), run = c.fx('srrun'), tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md', { tot } = M;
  const kp = <div className="kpis k4">
    <KPI icon="play_circle" label={t('sr.mon.k1')} n={M.active} note={fill(t('sr.mon.k1n'), { n: M.total })} intent="success" />
    <KPI icon="groups" label={t('sr.mon.k2')} n={tot.m} note={fill(t('sr.mon.k2n'), { e: tot.ev })} intent="brand" />
    <KPI icon="help_outline" label={t('sr.mon.k3')} n={tot.ne} note={t('sr.mon.k3n')} intent={tot.ne ? 'warning' : 'neutral'} />
    <KPI icon="error_outline" label={t('sr.mon.k4')} n={run ? tot.er : 0} note={t('sr.mon.k4n')} intent={run ? 'danger' : 'neutral'} />
  </div>;
  type MRow = (typeof M.rows)[number];
  const dash = '—', rate = (x: MRow['x']) => (x.last.ev ? Math.round(x.last.m / x.last.ev * 100) : 0), val = (v: string | number) => (run ? dash : String(v));
  const first: LtCol<MRow> = { k: 'rule', h: t('sr.th.rule'), text: ({ r }) => r.name + ' ' + r.id, cell: ({ r }) => <><a className="srlk" href={'#/rules/' + r.id}>{r.name}</a><div className="mut"><DotText>{r.id} · <SrStBadge s={r.status} size="sm" /></DotText></div></> };
  const cols: LtCol<MRow>[] = [
    { k: 'ver', h: t('sr.th.ver'), text: ({ r }) => 'v' + r.ver, cell: ({ r, x }) => <>v{r.ver}{x.chg ? <div className="mut">{fill(t('sr.mon.chg'), { d: dfmt(x.chg.date, c.lang) })}</div> : null}</> },
    { k: 'last', h: t('sr.mon.last'), sort: ({ x }) => x.last.d, text: ({ x }) => dfmt(x.last.d, c.lang), cell: ({ x }) => dfmt(x.last.d, c.lang) },
    { k: 'ev', h: t('sr.mon.ev'), num: true, text: ({ x }) => String(x.last.ev), cell: ({ x }) => val(x.last.ev) },
    { k: 'hit', h: t('sr.th.hit'), num: true, text: ({ x }) => String(x.last.m), cell: ({ x }) => val(x.last.m) },
    { k: 'rate', h: t('sr.mon.rate'), num: true, text: ({ x }) => rate(x) + '%', cell: ({ x }) => val(rate(x) + '%') },
    { k: 'ne', h: t('sr.mon.ne'), num: true, text: ({ x }) => String(x.last.ne), cell: ({ x }) => val(x.last.ne) },
    { k: 'err', h: t('sr.mon.err'), num: true, text: ({ x }) => String(x.last.err), cell: ({ x }) => (x.last.err ? <Chip label={String(x.last.err)} /> : 0) },
    { k: 'safe', h: t('sr.mon.safe'), num: true, text: ({ x }) => String(x.safe), cell: ({ x }) => val(x.safe) },
    { k: 'trend', h: t('sr.mon.trend'), sort: false, text: () => '', cell: ({ x }) => (x.days.length > 1 ? <Spark vals={x.days.map((d) => d.m)} intent="brand" w={110} h={32} label={t('sr.mon.trend')} /> : <span className="mut">—</span>) },
  ];
  const filters: LtFilter<MRow>[] = [{ k: 'st', label: t('tbl.status'), opts: [...new Set(M.rows.map(({ r }) => r.status))].map((st) => [st, t('sr.st.' + st)] as const), pick: ({ r }) => r.status }];
  return <>
    {kp}
    {M.rows.length
      ? <ListTable id="srmon" rows={M.rows} rowKey={({ r }) => r.id} first={first} cols={cols} filters={filters} minW={1080} rpp={10}
          action={({ r }) => <LinkButton label={t('tbl.view')} href={'#/rules/' + r.id} type="transparent" size={tsz} />} />
      : <p className="mut">{t('sr.mon.none')}</p>}
  </>;
}

export { RulesConfirm, type SrConfirm, type SrConfirmKind } from './RulesConfirm';
