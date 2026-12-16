// Rules area, configuration pages (prototype rlCards / logPolicyGroup / placeholderView + pageHead): Scoring, Catalog, Detection, Log policy, Integration.
// Presentational: the weights draft, the catalogue and the opportunities come from the page; edits go back through the handlers.
import { DotText } from '../../design-system/components/DotText';
import { useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, GroupTitle } from '../../design-system/components/Card';
import { StatCards, type StatItem } from '../../design-system/components/Widgets';
import { ListTable, type LtCol } from '../shared/ListTable';
import { DetailItem, DetailList } from '../../design-system/components/DetailList';
import { DetailLayout } from '../../design-system/components/DetailLayout';
import { IconTile } from '../../design-system/components/Hints';
import { Icon } from '../../design-system/components/Icon';
import { isActive } from '../../domain/data/derive.ts';
import type { Opportunity } from '../../domain/data/types.ts';
import { TYPES } from '../../domain/home/rmHome.ts';
import { LGCAT } from '../../domain/log';
import { type RxWeights } from '../../domain/rx';
import { RX_F, STAR_MIN, rxwOk } from '../../domain/rx/weights.ts';
import { weightsOf } from '../../domain/rx/config.ts';
import { roleHas } from '../../domain/roles/access.ts';
import { INT_PAGES, type IntPage } from '../../domain/integration/pages.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';
import { fill } from '../../i18n/fill.ts';
import { Table } from '../home/HomeCards';
import { Bul } from '../rx/RxPanel';
import { Stars } from '../rx/RxParts';
import { badgeProps } from '../../domain/badgeIcons';

export type RulesCfgRoute = 'scoring' | 'detection' | 'quiet' | 'logpolicy' | 'integration';

/** Page head: Home / Rules (Admin only, for the four Rules pages) / the page. */
export function RulesCfgHead({ route, role, sub }: { route: RulesCfgRoute; role: RoleKey; sub?: IntPage }) {
  const { t } = usePrefs();
  const crumbs: [string, string][] = [['#/home', t('nav.home')]];
  if (route !== 'integration' && role === 'adm') crumbs.push(['#/rules', t('nav.rules')]);
  if (route === 'integration' && sub) { crumbs.push(['#/integration/' + INT_PAGES[0], t('nav.integration')], ['#/integration/' + sub, t('nav.int.' + sub)]); return <PageHeader crumbs={crumbs} title={t('nav.int.' + sub)} sub={t('sub.int.' + sub)} />; }   // rule DI-10: the page title is the submenu
  crumbs.push(['#/' + route, t('nav.' + route)]);
  return <PageHeader crumbs={crumbs} title={t('nav.' + route)} sub={t('sub.' + route)} />;
}

export interface WeightsDraft { v: Record<string, string | number>; touched: boolean }

export function ScoringView({ role, canAct, saved, draft, onField, onReset, onDiscard, onSave }: {
  role: RoleKey; canAct: boolean; saved: RxWeights; draft: WeightsDraft;
  onField: (k: string, v: string) => void; onReset: () => void; onDiscard: () => void; onSave: () => void;
}) {
  const { t } = usePrefs(), ed = roleHas(role, 'adm.rules');
  const sum = RX_F.reduce((n, k) => n + (Number(draft.v[k]) || 0), 0), wErr = draft.touched && !rxwOk(weightsOf(draft.v));
  const changed = RX_F.filter((k) => String(draft.v[k]) !== String(saved[k]));   // rule DK-35: what differs from the saved weights
  const rows = RX_F.map((k) => (
    <tr key={k}>
      <td><span className="fw6">{t('rx.f.' + k)}</span>{changed.includes(k) ? <> <Badge label={t('fz.changed')} tip={fill(t('fz.was'), { v: saved[k] + '%' })} /></> : null}<div className="mut" style={{ whiteSpace: 'normal' }}>{t('rx.fd.' + k)}</div></td>
      <td className="num" style={{ width: 120 }} data-lbl={ed ? undefined : t('rl.w.new')}>{ed
        ? <div className={`inp s-sm${wErr ? ' err' : ''}`}><input type="number" min={0} max={100} step={1} data-rxw={k} value={String(draft.v[k])} aria-label={t('rx.f.' + k)} disabled={!canAct} onChange={(e) => onField(k, e.target.value)} /></div>
        : saved[k] + '%'}</td>
      <td className="num" data-lbl={t('rl.w.cur')}>{saved[k]}%</td>
    </tr>));
  const total = <tr><td><span className="fw6">{t('rx.th.tot')}</span></td><td className="num" data-lbl={t('rl.w.new')}><span className="fw6">{sum}%</span></td><td className="num" data-lbl={t('rl.w.cur')}>100%</td></tr>;
  const ranges = [5, 4, 3, 2, 1].map((n, i) => ({ n, a: i < 4 ? STAR_MIN[i]! : 0, b: i ? STAR_MIN[i - 1]! - 1 : 100 }));
  const side = (
    <div className="odside">
      <Card title={t('rs.how')} body={<>{[1, 2].map((i) => <p key={i}><span className="fw6">{t('rs.q' + i)}</span><br /><span className="mut">{t('rs.a' + i)}</span></p>)}</>} />
      <Card title={t('rs.stars')} body={<>
        <p className="mut">{t('rs.starsIntro')}</p>
        <DetailList layout="rows">{ranges.map((r) => <DetailItem key={r.n} label={fill(t('rs.range'), { a: r.a, b: r.b })}><Stars n={r.n} sm /></DetailItem>)}</DetailList>
        <p className="mut">{t('rs.starsNote')}</p>
      </>} />
    </div>);
  return (
    <>
      <DetailLayout side="right" sideLast panel={side}>
        <Card title={t('rl.w.title')}
          actions={ed ? <Button label={t('rl.w.reset')} type="transparent" intent="neutral" size="sm" disabled={!canAct} onClick={onReset} /> : undefined}
          body={<>
            {wErr ? <Alert intent="danger" text={fill(t('rl.w.err'), { n: sum })} /> : null}
            <div className="frz"><Table head={<><th>{t('rx.th.f')}</th><th className="num">{t('rl.w.new')}</th><th className="num">{t('rl.w.cur')}</th></>} rows={<>{rows}{total}</>} minW={280} /></div>
          </>} />
        <Card title={t('rl.mand')} body={<Bul items={['m1', 'm2', 'm3', 'm4', 'm5', 'm6'].map((k) => t('rl.' + k))} />} />
      </DetailLayout>
      {ed && changed.length ? (
        <div className="odbar" role="region" aria-label={t('fz.unsaved')}><div className="odbar-r"><span className="odbar-ic"><Icon name="edit_note" /></span>
          <div className="m"><span className="odbar-l"><span className="fw6">{t('fz.unsaved')}</span><span className="mut" role="status">{changed.length === 1 ? t('fz.oneRow') : fill(t('fz.nRows'), { n: changed.length })}</span></span></div>
          <div className="odbar-a"><Button label={t('fz.reset')} type="transparent" intent="neutral" onClick={onDiscard} /><Button label={t('rl.w.save')} disabled={!canAct} onClick={onSave} /></div></div></div>) : null}
    </>);
}

export function DetectionView({ opps }: { opps: readonly Opportunity[] }) {
  const { t } = usePrefs(), [sf, setSf] = useState('');   // TB-31: a stat card above the table is a filter: Active keeps the types with an active opportunity, Closed the types with a closed one
  // the List pattern of the Signal rules page (DK-22, owner revision 2026-11-12): stat cards, one card with the toolbar and the table, the standard Pagination
  type Row = { k: string; act: number; tot: number };
  const rows: Row[] = TYPES.map((k) => ({ k, act: opps.filter((o) => o.type === k && isActive(o)).length, tot: opps.filter((o) => o.type === k).length }));
  const tot = rows.reduce((n, r) => n + r.tot, 0), act = rows.reduce((n, r) => n + r.act, 0), pc = (n: number) => (tot ? Math.round((n / tot) * 100) : 0);
  const stats: StatItem[] = [{ k: 'all', on: false, intent: 'brand', n: tot, label: t('rules.tot'), pct: 100 }, { k: 'act', on: sf === 'act', intent: 'success', n: act, label: t('rules.act'), pct: pc(act) }, { k: 'closed', on: sf === 'closed', intent: 'secondary', n: tot - act, label: t('rules.closed'), pct: pc(tot - act) }, { intent: 'info', n: rows.length, label: t('rules.type'), pct: 100 }];
  const first: LtCol<Row> = { k: 'type', h: t('rules.type'), cell: (r) => t('type.' + r.k), text: (r) => t('type.' + r.k) };
  const cols: LtCol<Row>[] = [
    { k: 'sig', h: t('rules.sig'), cell: (r) => <Badge label={t('sig.' + r.k)} {...badgeProps('signalType', r.k)} />, text: (r) => t('sig.' + r.k) },
    { k: 'act', h: t('rules.act'), num: true, cell: (r) => String(r.act), text: (r) => String(r.act) },
    { k: 'tot', h: t('rules.tot'), num: true, cell: (r) => String(r.tot), text: (r) => String(r.tot) },
  ];
  return <><StatCards items={stats} onStat={(k) => setSf((s) => (k === 'all' || s === k ? '' : k))} /><Card body={<ListTable id="detection" rows={sf === 'act' ? rows.filter((r) => r.act > 0) : sf === 'closed' ? rows.filter((r) => r.tot - r.act > 0) : rows} rowKey={(r) => r.k} first={first} cols={cols} minW={560} rpp={10} />} /></>;
}

const LAYERS: [string, string, string, [string, string]][] = [
  ['auth', 'lg.p.l1', 'lg.p.e1', ['lg.p.req', 'success']], ['biz', 'lg.p.l2', 'lg.p.e2', ['lg.p.req', 'success']], ['chg', 'lg.p.l3', 'lg.p.e3', ['lg.p.req', 'success']],
  ['read', 'lg.p.l4', 'lg.p.e4', ['lg.p.req', 'success']], ['exp', 'lg.p.l5', 'lg.p.e5', ['lg.p.req', 'success']], ['deny', 'lg.p.l6', 'lg.p.e6', ['lg.p.rec', 'info']],
  ['sys', 'lg.p.l7', 'lg.p.e7', ['lg.p.rec', 'info']], ['', 'lg.p.l8', 'lg.p.e8', ['lg.p.no', 'neutral']]];

/** Activity log policy: the read-only guide (prototype logPolicyGroup without its leading heading). */
export function LogPolicyView() {
  const { t } = usePrefs();
  const Y = <span className="alog-y" title={t('lg.p.all')}><Icon name="check_circle" /><span className="sr-only">{t('lg.p.all')}</span></span>;
  const N = <><span className="mut" aria-hidden="true">—</span><span className="sr-only">{t('lg.p.none')}</span></>;
  const P = (k: string) => <><span className="alog-p"><Icon name="adjust" /></span><div className="mut" style={{ fontSize: 'var(--fs-xs)' }}>{t(k)}</div></>;
  const M: [string, ...ReactNode[]][] = [
    ['lg.p.l1', P('lg.p.own'), N, Y], ['lg.p.l2', P('lg.p.own'), P('lg.p.team'), Y], ['lg.p.l3d', P('lg.p.own'), P('lg.p.teamData'), Y], ['lg.p.l3c', N, N, Y],
    ['lg.p.l4', N, N, Y], ['lg.p.l5', P('lg.p.own'), P('lg.p.team'), Y], ['lg.p.l6', N, N, Y], ['lg.p.l7', P('lg.p.recOwn'), P('lg.p.recTeam'), Y]];
  const T1 = <Table minW={640} head={<><th>{t('lg.p.layer')}</th><th>{t('lg.p.ex')}</th><th>{t('lg.p.st')}</th></>}
    rows={LAYERS.map(([c, l, x, b]) => (
      <tr key={l}><td><span className="rw" style={{ flexWrap: 'nowrap', gap: 8 }}>{c ? <IconTile icon={LGCAT[c]![0]} intent={LGCAT[c]![1]} /> : <IconTile icon="do_not_disturb_on" intent="neutral" />}<span className="fw6">{t(l)}</span></span></td>
        <td style={{ whiteSpace: 'normal', minWidth: 240 }}>{t(x)}</td><td><Badge label={t(b[0])} {...badgeProps('fixed', b[0])} /></td></tr>))} />;
  const T2 = <div className="alog-mx"><Table minW={560} head={<><th>{t('lg.p.layer')}</th><th className="c">{t('lg.p.rmm')}</th><th className="c">{t('role.sup.name')}</th><th className="c">{t('role.adm.name')}</th></>}
    rows={M.map((r) => <tr key={r[0]}><td>{t(r[0])}</td>{r.slice(1).map((x, i) => <td key={i} className="c">{x}</td>)}</tr>)} /><p className="mut"><DotText>{t('lg.p.legend')}</DotText></p></div>;
  return (
    <>
      <DetailLayout side="right" sideLast panel={
        <div className="odside">
          <Card title={t('lg.p.fieldsT')} body={<p><span className="fw6">{t('lg.p.fieldsQ')}</span><br /><span className="mut">{t('lg.p.fields')}</span></p>} />
          <Card title={t('lg.p.where')} body={<>
            <div className="sec"><GroupTitle text={t('lg.p.whereT')} /><Bul items={['lg.p.w1', 'lg.p.w2', 'lg.p.w3'].map((k) => t(k))} /></div>
            <div className="sec"><GroupTitle text={t('lg.p.rulesT')} /><Bul items={['lg.p.r1', 'lg.p.r2', 'lg.p.r3', 'lg.p.r4'].map((k) => t(k))} /></div></>} />
        </div>}>
        <Card title={t('lg.p.what')} body={T1} />
        <Card title={t('lg.p.who')} body={T2} />
      </DetailLayout>
    </>);
}

const SOURCES = ['WMS', 'CRM', 'Core Banking', 'Transaction System', 'Customer Master', 'Digital Channel'];
/** The placeholder of the prototype (kept for the golden of the prototype pages, tests/unit/rulesCfgView.test.tsx). The route now shows the real page, `features/integration/IntegrationPage.tsx` (rules DI-06, DI-07). */
export function IntegrationView() {
  const { t } = usePrefs();
  return (
    <>
      <p className="mut">{t('ph.integration')}</p>
      <Card title={t('int.t')} flush actions={<Badge label={t('ph.badge')} {...badgeProps('fixed', 'ph.badge')} />}
        body={<>{SOURCES.map((x) => <div className="li" key={x}><IconTile icon="hub" /><div className="m"><span className="t">{x}</span><span className="mut">{t('int.planned')}</span></div><Badge label={t('int.nc')} {...badgeProps('fixed', 'int.nc')} /></div>)}</>} />
    </>);
}
