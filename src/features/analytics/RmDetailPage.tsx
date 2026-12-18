// The `analytics/:rm` route: the detail page of one Relationship Manager (rule RD-01, owner decision 2026-11-25): three panels like Customer 360 (DK-18): the person on the left, tabs in the middle, AUM and
// revenue on the right. A Branch Manager opens the RMs of the team, the Administrator everyone, an RM only himself (the scope of Analytics, `ROLES[role].an`). The figures are the ones of the team table
// of Analytics (the same functions), for the period of the last 30 days.
import { DotText } from '../../design-system/components/DotText';
import { Avatar } from '../../design-system/components/Avatar';
import { useMemo, useState, type ReactNode } from 'react';
import { goBack } from '../../app/routing/navHistory';
import { useAppDataOptional } from '../../app/providers/AppDataProvider';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Card, PlainSection } from '../../design-system/components/Card';
import { Icon } from '../../design-system/components/Icon';
import { AStBadge, OutBadge, PriBadge, StBadge } from '../../design-system/components/DomainBadges';
import { StatCards, WProgressList, WSegments, type StatItem } from '../../design-system/components/Widgets';
import { DetailItem, DetailList } from '../../design-system/components/DetailList';
import { DetailLayout, DetailPanel } from '../../design-system/components/DetailLayout';
import { IconTile } from '../../design-system/components/Hints';
import { Tabs, type TabItem } from '../../design-system/components/Tabs';
import { RM_HEAD, initialAn, initialRmTable, rmRows } from '../../domain/analytics/anState.ts';
import type { PerfEnv } from '../../domain/analytics/perf.ts';
import { badgeFor, badgeProps } from '../../domain/badgeIcons';
import { CHI } from '../../domain/badgeMaps.ts';
import { certItems } from '../../domain/certs/certs.ts';
import { aBadge } from '../../domain/activities/list.ts';
import { aStatus, isActive } from '../../domain/data/derive.ts';
import { dueLabel, idr, oTitle } from '../../domain/data/format.ts';
import { aTitle } from '../../domain/home/util.ts';
import { RMS } from '../../domain/data/seed.ts';
import type { Customer, Opportunity } from '../../domain/data/types.ts';
import { createHomeData, rxPerf, type HomeData } from '../../domain/home/data.ts';
import { inScope } from '../../domain/roles/access.ts';
import { ROLES } from '../../domain/roles/roles.ts';
import type { RxEnv } from '../../domain/rx';
import { sheetMoney } from '../../domain/sheet/sheet.ts';
import { dfmt } from '../../lib/dateFormat';
import { C3Sec } from '../customers/Cust360Parts';
import { ActRow } from '../customers/CustPanel';
import { RestrictedBox } from '../opportunities/OppDetailPage';
import { CustomerName, useUserCard } from '../shared/UserName';
import { useLoadMore } from '../shared/useLoadMore';
import { ListTable, type LtCol } from '../shared/ListTable';

type Tab = 'overview' | 'opportunities' | 'customers' | 'activities';
const TABS: readonly Tab[] = ['overview', 'opportunities', 'customers', 'activities'];

export function RmDetailPage({ id, homeData }: { id: string; homeData?: HomeData }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { sess, role } = useSession(), app = useAppDataOptional();
  const fallback = useMemo(() => (homeData || app ? null : createHomeData()), [homeData, app]);
  const HD = homeData ?? app?.data ?? (fallback as HomeData), D = HD.seed;
  const [tab, setTab] = useState<Tab>('overview'), [lt, setLt] = useState('profile');
  const card = useUserCard(RMS.includes(id) ? id : '');
  const sessName = sess?.name ?? null;
  const shown = RMS.includes(id) && inScope(role, id, sessName, {}, ROLES[role].an);
  const env = useMemo<PerfEnv>(() => {
    const rxEnv: RxEnv = { lang, flags: {}, weights: HD.weights, rules: HD.rules, catalog: HD.catalog, customers: D.CUS, opps: D.OPPS, perf: rxPerf(HD) };
    return { lang, role, sessName: sessName ?? '', flags: {}, active: new Set<string>(), seed: D, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: new Date() };
  }, [lang, role, sessName, HD, D]);
  const row = useMemo(() => (shown ? rmRows(env, initialAn(), initialRmTable()).find((r) => r.rm === id) : undefined), [env, shown, id]);
  const opps = useMemo(() => D.OPPS.filter((o) => o.rm === id).sort((a, b) => b.score - a.score), [D, id]);
  const active = opps.filter((o) => isActive(o)), custs = D.CUS.filter((c) => c.rm === id);
  const acts = useMemo(() => D.ACTS.filter((a) => D.OPPS[a.oi]?.rm === id && a.state !== 'done').sort((x, y) => (x.due + x.at).localeCompare(y.due + y.at)), [D, id]);
  const certs = shown ? certItems(id, lang) : [], actList = useLoadMore(acts);   // LS-02
  const head = <PageHeader crumbs={[['#/home', t('nav.home')], ['#/analytics', t('nav.analytics')], ['#/analytics/' + encodeURIComponent(id), id]]} title={shown ? t('rm.title') : id} sub={t('rm.sub')} onBack={() => goBack('#/analytics')} backLabel={t('hdr.back')} />;
  if (!shown) return <>{head}<RestrictedBox k="rs.rec" role={role} /></>;

  const P = (k: keyof typeof RM_HEAD) => t(RM_HEAD[k]);
  const cnt: Record<Tab, number | undefined> = { overview: undefined, opportunities: active.length, customers: custs.length, activities: acts.length };
  const items = TABS.map((k): TabItem => (cnt[k] === undefined ? [k, t('rm.t.' + k)] : [k, t('rm.t.' + k), cnt[k] as number]));
  const profile = (<>
    {(card?.rows ?? []).map(([k, v]) => <DetailItem key={k} label={k}>{v}</DetailItem>)}
    <DetailItem label={t('nav.customers')}>{custs.length}</DetailItem>
    <DetailItem label={t('rm.activeOpps')}>{active.length}</DetailItem>
  </>);
  const certBody = certs.length ? certs.map((c) => (
    <div key={c.id} className="c3a"><IconTile icon="workspace_premium" /><span className="m"><span className="fw6">{c.title}</span><span className="mut">{c.sub}</span><span className="mut">{t('pc.certU')} {dfmt(c.until, lang)}</span></span>
      <Badge label={t(c.valid ? 'pc.cert.on' : 'pc.cert.off')} {...badgeProps('fixed', c.valid ? 'pc.cert.on' : 'pc.cert.off')} /></div>)) : <p className="mut">{t('rm.noCert')}</p>;
  const panel = (
    <DetailPanel label={t('rm.left')}
      head={<div className="c3id"><Avatar name={id} variant="picture" cls="c3av" /><h2>{id}</h2><span className="c3sub">{card?.subtitle ?? t('role.rm.name')}</span></div>}
      tabs={<Tabs items={[['profile', t('c3.lt.profile')], ['cert', t('pc.cert'), certs.length]]} active={lt} size="md" onChange={setLt} />}
      body={lt === 'cert' ? certBody : profile} />);
  const count = <T,>(list: readonly T[], key: (x: T) => string): [string, number][] => { const m = new Map<string, number>(); list.forEach((x) => m.set(key(x), (m.get(key(x)) ?? 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);
  const rest = row ? (['over', 'eng', 'conv'] as const).map((k) => <DetailItem key={k} label={P(k)} hint={k === 'eng' ? t('dl.h.eng') : k === 'conv' ? t('dl.h.conv') : undefined}>{row[k]}</DetailItem>) : null;
  const overdue = acts.filter((a) => aStatus(a) === 'overdue').length, high = active.filter((o) => o.pri === 'high').length;
  const totAum = custs.reduce((n, c) => n + c.aum, 0), withOpp = custs.filter((c) => active.some((o) => o.cid === c.id)).length;
  const stats: Record<Tab, StatItem[]> = {
    overview: row ? [{ intent: 'brand', n: row.opps, label: P('opps'), pct: 100 }, { intent: 'danger', n: row.high, label: P('high'), pct: pct(Number(row.high), Number(row.opps)) }, { intent: 'info', n: row.acts, label: P('acts'), pct: 100 }, { intent: 'success', n: row.done, label: P('done'), pct: pct(Number(row.done), Number(row.acts)) }] : [],
    opportunities: [{ intent: 'brand', n: active.length, label: t('rm.activeOpps'), pct: 100 }, { intent: 'danger', n: high, label: P('high'), pct: pct(high, active.length) }, { intent: 'secondary', n: opps.length - active.length, label: t('rm.closedOpps'), pct: pct(opps.length - active.length, opps.length) }],
    customers: [{ intent: 'brand', n: custs.length, label: t('nav.customers'), pct: 100 }, { intent: 'success', n: idr(totAum, lang), label: t('det.aum'), pct: 100 }, { intent: 'info', n: withOpp, label: t('rm.withOpp'), pct: pct(withOpp, custs.length) }],
    activities: [{ intent: 'brand', n: acts.length, label: t('rm.t.activities'), pct: 100 }, { intent: 'danger', n: overdue, label: t('as.overdue'), pct: pct(overdue, acts.length) }, { intent: 'info', n: acts.length - overdue, label: t('as.open'), pct: pct(acts.length - overdue, acts.length) }],
  };
  const oFirst: LtCol<Opportunity> = { k: 'title', h: t('col.opp'), cell: (o) => <a href={'#/opportunities/' + o.id}>{oTitle(o, lang)}</a>, text: (o) => oTitle(o, lang) };
  const oCols: LtCol<Opportunity>[] = [
    { k: 'cust', h: t('tbl.customer'), cell: (o) => <CustomerName name={D.CUS.find((c) => c.id === o.cid)?.name ?? o.cid} id={o.cid} />, text: (o) => D.CUS.find((c) => c.id === o.cid)?.name ?? o.cid },
    { k: 'st', h: t('tbl.status'), cell: (o) => <StBadge st={o.status} />, text: (o) => t('os.' + o.status) },
    { k: 'pri', h: t('col.pri'), cell: (o) => <PriBadge pri={o.pri} />, text: (o) => t('pri.' + o.pri) },
    { k: 'score', h: t('det.score'), num: true, cell: (o) => String(o.score), text: (o) => String(o.score) },
    { k: 'due', h: t('col.due'), cell: (o) => dueLabel(o.due, lang), text: (o) => dueLabel(o.due, lang) },
  ];
  const cFirst: LtCol<Customer> = { k: 'name', h: t('tbl.customer'), cell: (c) => <CustomerName name={c.name} id={c.id} />, text: (c) => c.name };
  const cCols: LtCol<Customer>[] = [
    { k: 'seg', h: t('det.seg'), cell: (c) => c.seg, text: (c) => c.seg },
    { k: 'aum', h: t('det.aum'), num: true, cell: (c) => idr(c.aum, lang), text: (c) => String(c.aum) },
    { k: 'risk', h: t('det.risk'), cell: (c) => t('risk.' + c.risk), text: (c) => t('risk.' + c.risk) },
  ];
  const list = (title: string, table: ReactNode) => <PlainSection title={title} body={table} />;   // DT-20: the toolbar, the table and the pagination are three blocks, not one card
  const body = (<>
    <StatCards slot="statDetail" items={stats[tab]} />
    {tab === 'overview'
      ? <>
        <PlainSection title={t('rm.pipeline')} body={<div className="g2">
          <WSegments title={t('rm.byStatus')} segs={count(opps, (o) => o.status).map(([k, v]) => ({ label: t('os.' + k), v, intent: badgeFor('oppStatus', k).intent }))} center={String(opps.length)} />
          <WProgressList title={t('rm.byPri')} items={(['high', 'medium', 'low'] as const).map((k) => { const n = active.filter((o) => o.pri === k).length; return { label: t('pri.' + k), value: String(n), target: String(active.length), v: n, of: active.length || 1, intent: badgeFor('priority', k).intent }; })} />
        </div>} />
        <PlainSection title={t('rm.base')} body={<div className="g2">
          <WSegments title={t('rm.bySeg')} segs={count(custs, (c) => c.seg).map(([k, v]) => ({ label: k, v, intent: badgeFor('segment', k).intent }))} center={String(custs.length)} />
          <WProgressList title={t('rm.byRisk')} items={count(custs, (c) => c.risk).map(([k, v]) => ({ label: t('risk.' + k), value: String(v), target: String(custs.length), v, of: custs.length || 1, intent: badgeFor('risk', k).intent }))} />
        </div>} />
        <Card title={t('rm.perf')} body={<><Alert intent="info" role="status" text={t('rm.ovD')} /><DetailList layout="grid">{rest}{row ? <DetailItem label={P('rate')} hint={t('dl.h.rate')}>{row.rate}%</DetailItem> : null}</DetailList></>} />
      </>
      : tab === 'opportunities' ? list(t('nav.opportunities'), <ListTable id="rm-opps" rows={active} rowKey={(o) => o.id} first={oFirst} cols={oCols} minW={640} rpp={5} />)
        : tab === 'customers' ? list(t('nav.customers'), <ListTable id="rm-custs" rows={custs} rowKey={(c) => c.id} first={cFirst} cols={cCols} minW={560} rpp={5} />)
          : <Card title={t('act.entity')} flush body={acts.length ? <><div className="tl">{actList.shown.map((a) => {
            const o = D.OPPS[a.oi]!, cu = D.CUS.find((c) => c.id === o.cid), out = D.OUTS.find((x) => x.aid === a.id);
            return (<div className="ti" key={a.id}>
              <div className="tc"><span className="fw6">{dfmt(a.due, lang)}</span><AStBadge st={aBadge(a)} size="sm" /></div>
              <span className="tdot"><Icon name={CHI[a.ch]!} /></span>
              <div className="tc"><div className="t" style={{ fontWeight: 'calc(500 + var(--fw-shift,0))' }}>{aTitle(a, lang)}</div><div className="mut"><DotText>{cu ? cu.name + ' · ' : ''}{oTitle(o, lang)}</DotText></div>
                <div className="rw"><Badge label={t('ch.' + a.ch)} {...badgeProps('channel', a.ch)} />{out ? <OutBadge k={out.key} size="sm" /> : <span className="mut">{t('en.out')}: —</span>}<span className="mut">{a.at}</span></div></div>
            </div>);
          })}</div>{actList.tail}</> : <p className="mut">{t('c3.noActs')}</p>} />}
  </>);
  const third = row ? (
    <div className="card" aria-label={t('rm.right')}>
      <C3Sec title={t('rm.money')}>
        <div className="c3aum"><span className="fw6">{idr(row.aum, lang)}</span></div>
        <DetailList layout="rows"><DetailItem label={P('est')} hint={t('dl.h.est')}>{sheetMoney(row.est, lang)}</DetailItem><DetailItem label={P('bank')} hint={t('dl.h.bank')}>{sheetMoney(row.bank, lang)}</DetailItem></DetailList>
        <div className="c3bar" role="img" aria-label={P('kora') + ' ' + row.kora + '%, ' + P('other') + ' ' + row.other + '%'}><i className="i-brand" style={{ flex: Math.max(row.kora, 0.0001) }} /><i className="i-neutral" style={{ flex: Math.max(row.other, 0.0001) }} /></div>
        <div className="c3leg"><span><i className="i-brand" />{P('kora')}<span className="fw6">{row.kora}%</span></span><span><i className="i-neutral" />{P('other')}<span className="fw6">{row.other}%</span></span></div>
      </C3Sec>
      <C3Sec title={t('rm.upcoming')} n={acts.length}>{acts.length ? acts.slice(0, 3).map((a) => <ActRow key={a.id} a={a} />) : <p className="mut">{t('c3.noActs')}</p>}</C3Sec>
    </div>) : null;
  return <>{head}<DetailLayout panel={panel} third={third}><div className="c3tabs"><Tabs items={items} active={tab} size="md" variant="seg" onChange={(v) => setTab(v as Tab)} /></div>{body}</DetailLayout></>;
}
