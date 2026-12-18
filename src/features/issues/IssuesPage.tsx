// Problem reports, the Administrator screen (rules IR-05 to IR-08, IR-10, IR-11): the reports by status, a drawer to read one, hold it or lift the hold, and the export to one CSV.
// The reports hold no customer data (IR-03) and this screen has none; every hold, release and export is written to the activity log (IR-07).
import { useRememberedValue } from '../../lib/listMemory';
import { useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, DetailRow, Disclaimers } from '../../design-system/components/Card';
import { DetailLayout, DetailPanel } from '../../design-system/components/DetailLayout';
import { Drawer } from '../../design-system/components/Drawer';
import { Icon } from '../../design-system/components/Icon';
import { Textarea } from '../../design-system/components/Field';
import { LinkButton } from '../../design-system/components/Button';
import { EmptyState, ErrorState } from '../../design-system/components/States';
import { Tabs } from '../../design-system/components/Tabs';
import { RowSummaryPanel } from '../../design-system/components/RowSummary';
import { StatCards, type StatItem } from '../../design-system/components/Widgets';
import { badgeProps } from '../../domain/badgeIcons';
import { exportIssues, holdIssue, listIssues, releaseIssue, scanSensitive, statusOf, type IssueReport, type IssueStatus } from '../../domain/issues';
import { ROLE_KEYS } from '../../domain/roles/roles';
import { fill } from '../../i18n/fill';
import { dfmt } from '../../lib/dateFormat';
import { saveBlob } from '../../lib/download';
import { Table } from '../home/HomeCards';
import { useLogOptional } from '../log/LogProvider';
import { DetailItem } from '../../design-system/components/DetailList';
import { ListTable, type LtCol, type LtFilter } from '../shared/ListTable';
import { goBack } from '../../app/routing/navHistory';

const TABS: readonly IssueStatus[] = ['new', 'held', 'exported'];
const day = (at: string): string => at.slice(0, 10);

/** `#/issues` is the list; `#/issues/<report>` is the page of one report (a detail page since DS 2.67, owner revision 2026-11-11). */
export function IssuesRoute({ id }: { id?: string }) { return id ? <ReportPage id={id} /> : <IssuesList />; }

function IssuesList() {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { sess } = useSession(), { toast } = useToast(), log = useLogOptional(), by = sess?.name ?? '';
  const [rev, setRev] = useState(0), [tab, setTab] = useRememberedValue<IssueStatus>('issues-tab', 'new'), [exp, setExp] = useState<null | 'new' | 'again'>(null);
  const all = useMemo(() => listIssues(), [rev]);   // eslint-disable-line react-hooks/exhaustive-deps
  const by3 = (s: IssueStatus) => all.filter((r) => statusOf(r) === s);
  const rows = by3(tab).slice().reverse();
  const audit = (a: string, d: [string, string, string][]) => log?.write({ cat: a === 'irexport' ? 'exp' : 'cfg', a, o: { t: 'cfg', id: 'issues' }, d });
  const done = () => setRev((n) => n + 1);

  const doExport = (again: boolean) => {
    const ids = by3(again ? 'exported' : 'new').map((r) => r.id), out = exportIssues(ids, by, { includeExported: again });
    if (!out) { toast(t('ir.a.noExpWhy')); return; }
    saveBlob(new Blob([out.csv], { type: 'text/csv;charset=utf-8' }), `problem-reports-${new Date().toISOString().slice(0, 10)}.csv`);
    audit('irexport', [[t('ir.th.id'), '', out.ids.join(', ')]]);
    toast(fill(t('ir.a.exported'), { n: out.ids.length })); setExp(null); done();
  };
  const noNew = by3('new').length === 0, total = all.length, pc = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const stats: StatItem[] = [{ k: 'new', on: tab === 'new', intent: 'info', n: by3('new').length, label: t('ir.s.new'), pct: pc(by3('new').length) }, { k: 'held', on: tab === 'held', intent: 'warning', n: by3('held').length, label: t('ir.s.held'), pct: pc(by3('held').length) }, { k: 'exported', on: tab === 'exported', intent: 'success', n: by3('exported').length, label: t('ir.s.exported'), pct: pc(by3('exported').length) }];   // TB-31: a stat card above the table is a filter: it opens the tab of its status
  const pageOfR = (r: IssueReport) => (r.page ? t('nav.' + r.page.replace(/^#\//, '')) : '—');
  const first: LtCol<IssueReport> = { k: 'id', h: t('ir.th.id'), cell: (r) => <span className="fw6">{r.id}</span>, text: (r) => r.id };
  const cols: LtCol<IssueReport>[] = [
    { k: 'time', h: t('ir.th.time'), cell: (r) => dfmt(day(r.at), lang), text: (r) => dfmt(day(r.at), lang), sort: (r) => r.at },
    { k: 'kind', h: t('ir.th.kind'), cell: (r) => t('ir.k.' + r.kind), text: (r) => t('ir.k.' + r.kind) },
    { k: 'role', h: t('ir.th.role'), cell: (r) => t('role.' + r.role + '.name'), text: (r) => t('role.' + r.role + '.name') },
    { k: 'name', h: t('ir.th.name'), cell: (r) => r.name, text: (r) => r.name },
    { k: 'page', h: t('ir.th.page'), cell: pageOfR, text: pageOfR },
    { k: 'st', h: t('ir.th.st'), cell: (r) => <Badge label={t('ir.s.' + statusOf(r))} {...badgeProps('fixed', 'ir.s.' + statusOf(r))} />, text: (r) => t('ir.s.' + statusOf(r)) },
  ];
  const filters: LtFilter<IssueReport>[] = [
    { k: 'kind', label: t('ir.th.kind'), opts: (['bug', 'data', 'idea'] as const).map((k) => [k, t('ir.k.' + k)] as const), pick: (r) => r.kind },
    { k: 'role', label: t('ir.th.role'), opts: ROLE_KEYS.map((k) => [k, t('role.' + k + '.name')] as const), pick: (r) => r.role },
  ];
  const tabs = <div className="srtabs"><Tabs items={TABS.map((s) => [s, t('ir.s.' + s), by3(s).length] as const)} active={tab} size="md" onChange={(v) => setTab(v as IssueStatus)} /></div>;
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ['#/issues', t('nav.issues')]]} title={t('nav.issues')} sub={t('ir.a.sub')} actions={<Button label={t('ir.a.export')} icon="download" disabled={noNew} onClick={() => setExp('new')} />} />
      {noNew ? <p className="mut">{t('ir.a.noExpWhy')}</p> : null}
      <StatCards items={stats} onStat={(k) => setTab(k as IssueStatus)} />
      <Card body={<>{tabs}{rows.length ? <ListTable id="issues" rows={rows} rowKey={(r) => r.id} first={first} cols={cols} filters={filters} minW={960} rpp={10}
        tools={tab === 'exported' ? <Button label={t('ir.a.again')} icon="download" type="outlined" intent="neutral" size="md" onClick={() => setExp('again')} /> : undefined}
        summary={(r, close) => <RowSummaryPanel reveal title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={close} name={r.id} sub={t('ir.k.' + r.kind)}
          badges={<Badge label={t('ir.s.' + statusOf(r))} {...badgeProps('fixed', 'ir.s.' + statusOf(r))} />}
          items={[[t('ir.th.time'), dfmt(day(r.at), lang)], [t('ir.th.kind'), t('ir.k.' + r.kind)], [t('ir.th.role'), t('role.' + r.role + '.name')], [t('ir.th.name'), r.name], [t('ir.th.page'), pageOfR(r)]]}
          actions={<LinkButton label={t('ir.a.view')} href={'#/issues/' + r.id} size="md" cls="full" />} />}
        action={(r) => <Button label={t('ir.a.view')} type="transparent" size="md" testid={'ir-view-' + r.id} onClick={() => { window.location.hash = '#/issues/' + r.id; }} />} /> : null}
        {!rows.length ? <EmptyState size="lg" icon="inbox" title={t('ir.a.emptyT')} desc={t('ir.a.emptyD')} cta={tab === 'exported' && by3('exported').length ? <Button label={t('ir.a.again')} type="outlined" intent="neutral" onClick={() => setExp('again')} /> : undefined} /> : null}
</>} />
      <Disclaimers items={[t('ir.a.note'), t('ir.a.note2')]} />
      {exp ? <ExportDrawer n={by3(exp === 'again' ? 'exported' : 'new').length} onGo={() => doExport(exp === 'again')} onClose={() => setExp(null)} /> : null}
    </>
  );
}

function ReportPage({ id }: { id: string }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { sess } = useSession(), { toast } = useToast(), log = useLogOptional(), by = sess?.name ?? '';
  const [rev, setRev] = useState(0), [reason, setReason] = useState(''), [touched, setTouched] = useState(false), [failed, setFailed] = useState(false);
  const r = useMemo(() => listIssues().find((x) => x.id === id) ?? null, [id, rev]);   // eslint-disable-line react-hooks/exhaustive-deps
  const crumbs: [string, string][] = [['#/home', t('nav.home')], ['#/issues', t('nav.issues')], ['#/issues/' + id, id]];
  const back = () => goBack('#/issues');
  if (!r) return <><PageHeader crumbs={crumbs} title={t('ir.d.title')} sub={id} onBack={back} backLabel={t('hdr.back')} /><Card body={<ErrorState size="lg" icon="error_outline" title={t('ir.d.goneT')} desc={t('ir.d.goneD')} cta={<LinkButton label={t('ir.d.backList')} href="#/issues" type="outlined" intent="neutral" />} />} /></>;
  const st = statusOf(r), tone = st === 'held' ? 'warning' : st === 'exported' ? 'success' : 'info';
  const bad = touched && (reason.trim().length < 1 || reason.trim().length > 300) ? t('ir.a.err') : touched && scanSensitive(reason).length ? t('ir.a.errSens') : failed ? t('ir.err.store') : '';
  const act = (hold: boolean) => {
    setTouched(true); setFailed(false);
    const ok = hold ? holdIssue(r.id, reason, by) : releaseIssue(r.id, reason, by);
    if (ok) {
      log?.write({ cat: 'cfg', a: hold ? 'irhold' : 'irrelease', o: { t: 'cfg', id: 'issues' }, d: [[t('ir.th.id'), '', r.id]] });   // the log keeps the report number, never the reason
      toast(fill(t(hold ? 'ir.a.held' : 'ir.a.lifted'), { id: r.id })); setReason(''); setTouched(false); setRev((n) => n + 1);
    } else if (reason.trim().length >= 1 && reason.trim().length <= 300 && !scanSensitive(reason).length) setFailed(true);
  };
  const info = (
    <DetailPanel label={t('ir.d.sum')}
      head={<div className="c3id"><span className={`odav i-${tone}`} title={t('ir.s.' + st)}><Icon name="bug_report" /></span><span className="c3sub">{t('ir.th.st')}</span><h2>{t('ir.s.' + st)}</h2>
        <div className="odbdg"><Badge label={t('ir.s.' + st)} {...badgeProps('fixed', 'ir.s.' + st)} /></div></div>}
      body={<>
        <DetailItem label={t('ir.th.id')}>{r.id}</DetailItem><DetailItem label={t('ir.th.kind')}>{t('ir.k.' + r.kind)}</DetailItem><DetailItem label={t('ir.th.time')}>{dfmt(day(r.at), lang)}</DetailItem>
        <DetailItem label={t('ir.th.name')}>{r.name}</DetailItem><DetailItem label={t('ir.th.role')}>{t('role.' + r.role + '.name')}</DetailItem><DetailItem label={t('ir.th.page')}>{r.page ? t('nav.' + r.page.replace(/^#\//, '')) : '—'}</DetailItem>
      </>} />);
  // three columns (information, the report, the hold) as Customer 360; an exported report has no hold card and is two columns (owner revision 2026-11-11, DK-18)
  const hold = st !== 'exported' ? (
    <Card title={t(st === 'held' ? 'ir.d.relT' : 'ir.d.holdT')}
      body={<Textarea id="ir-reason" label={t('ir.a.reason')} val={reason} max={300} hint={t('ir.a.reasonH')} err={bad} onChange={setReason} />}
      footer={st === 'new' ? <Button label={t('ir.a.hold')} intent="warning" onClick={() => act(true)} /> : <Button label={t('ir.a.release')} onClick={() => act(false)} />} />) : null;
  const f = (k: string, v: string) => <DetailRow key={k} label={k}>{v || '—'}</DetailRow>;
  return (
    <>
      <PageHeader crumbs={crumbs} title={t('ir.d.title')} sub={fill(t('ir.d.sub'), { id: r.id, d: dfmt(day(r.at), lang) })} onBack={back} backLabel={t('hdr.back')} />
      <DetailLayout panel={info} third={hold}>
        <Card title={t('ir.d.det')} body={<>{f(t('ir.a.text'), r.what)}{f(t('ir.a.expected'), r.expected)}{f(t('ir.a.error'), r.lastError)}</>} />
        <Card title={t('ir.a.hist')} flush body={<Table minW={0} head={<><th>{t('ir.th.time')}</th><th>{t('ir.th.st')}</th><th>{t('ir.th.name')}</th><th>{t('ir.a.reason')}</th></>} rows={<>{r.events.map((e, i) => <tr key={i}><td>{dfmt(day(e.at), lang)}</td><td>{t('ir.ev.' + e.type)}</td><td>{e.by}</td><td style={{ whiteSpace: 'normal' }}>{e.reason ?? (e.batch ?? '—')}</td></tr>)}</>} />} />
      </DetailLayout>
    </>);
}

function ExportDrawer({ n, onGo, onClose }: { n: number; onGo: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('ir.a.exportT')} size="sm" id="irexport" layer="l2" onClose={onClose}
      footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('ir.a.download')} icon="download" disabled={n === 0} onClick={onGo} /></>}>
      <p>{fill(t('ir.a.exportN'), { n })}</p>
      <p className="mut">{t('ir.a.exportOnly')}</p>
    </Drawer>);
}
