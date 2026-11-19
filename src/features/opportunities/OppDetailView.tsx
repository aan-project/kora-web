// Opportunity detail, loaded state (prototype detailView after the loading / error / not-found / restricted branches): customer panel on the left;
// alerts, the opportunity summary, content tabs and the decision bar on the right. Presentational: data, flags, permissions and the current tab come in; changes go out as callbacks.
// The recommendation tab body (plan cards, drawers) is a slot filled by the recommendation slice (7.2b); Take Action opens from `onTake` (7.2c).
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { badgeProps } from '../../domain/badgeIcons';
import { OutBadge, AStBadge } from '../../design-system/components/DomainBadges';
import { DetailLayout } from '../../design-system/components/DetailLayout';
import { Card } from '../../design-system/components/Card';
import { Meter, AlertAction, EmptyState } from '../../design-system/components/States';
import { Tabs, type TabItem } from '../../design-system/components/Tabs';
import { can, navOk, roleHas } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles';
import { ASSIGNED_OWNER, canTakeOpp, detailTab, type OppDetailFlags } from '../../domain/opportunities';
import { idr } from '../../domain/data/format.ts';
import { txOf } from '../../domain/data/seed.ts';
import { classesOf, portfolioOf } from '../../domain/products/portfolio.ts';
import type { Opportunity, SeedData } from '../../domain/data/types.ts';
import { engOf } from '../../domain/marketing/audience.ts';
import type { LogEntry, LogLabelEnv } from '../../domain/log';
import type { RxResult, Product, RxSel } from '../../domain/rx';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { CustPanel } from '../customers/CustPanel';
import { HistCard } from '../log/LogList';
import { XrRequests, type XrRequestsProps } from './XrRequestCard';
import { DecisionBar, OdOpp, RunSource, RxExplain, RxSummary, Table, TakeBlock, type MktPerms } from './OppDetailParts';

export interface OppDetailPerms {
  take: boolean; canTake: boolean; rxView: boolean; actView: boolean; custSource: boolean; navCustomers: boolean; rxSelect: boolean; canRxSelect: boolean; mkt: MktPerms;
  /** may open the rule that made the opportunity (rule RN-14) */ ruleView?: boolean;
}
/** Permissions the detail needs (prototype roleHas / can / navOk checks). `roleName` = display name of the role. */
export function detailPerms(role: RoleKey, actdeny: boolean, roleName: string): OppDetailPerms {
  const af = { actdeny };
  return { ruleView: roleHas(role, 'sig.view'), take: roleHas(role, 'opp.take'), canTake: can(role, 'opp.take', af), rxView: roleHas(role, 'rx.view'), actView: roleHas(role, 'act.view'), custSource: roleHas(role, 'cust.source'), navCustomers: navOk(role, 'customers'),
    rxSelect: roleHas(role, 'rx.select'), canRxSelect: can(role, 'rx.select', af),
    mkt: { segCreate: roleHas(role, 'segment.create'), canSegCreate: can(role, 'segment.create', af), briefCreate: roleHas(role, 'engagementBrief.create'), canBriefCreate: can(role, 'engagementBrief.create', af), roleName } };
}
/** Scenario flags of the detail screen from an `isOn(flag)` reader. */
export function detailFlags(f: (name: string) => boolean): OppDetailFlags {
  const RX = ['insuff', 'riskexp', 'noheld', 'overalloc', 'stalebal', 'norate', 'noscore', 'norec', 'unavail'] as const;
  return { expired: f('expired'), missing: f('missing'), stale: f('stale'), assigned: f('assigned'), nosignal: f('nosignal'), odside: f('odside'), odnoact: f('odnoact'), actdeny: f('actdeny'), rxdeny: f('rxdeny'), declined: f('declined'), rx: Object.fromEntries(RX.map((k) => [k, f(k)])) };
}
export interface OppDetailActions {
  onTab?: (v: string) => void; onLt?: (v: string) => void; onQuick?: (ch: string, id?: string) => void; onTake?: () => void; onRetry?: () => void; onSideRetry?: () => void;
  onBar?: () => void; onBarClear?: () => void; onBarContinue?: () => void; onHeal?: (flag: string) => void; onAudience?: () => void; onBrief?: () => void; onLog?: (id: string) => void;
}
export interface OppDetailViewProps {
  o: Opportunity; data: SeedData; /** the execution requests, for the holdings (DA-02) */ reqs?: readonly import('../../domain/execution/request.ts').ExecutionRequest[]; catalog: readonly Product[]; rxsel: Readonly<Record<string, RxSel>>; R: RxResult; fx: OppDetailFlags; perms: OppDetailPerms;
  tab?: string; lt: string; barOpen: boolean; hist: readonly LogEntry[]; logEnv: Omit<LogLabelEnv, 'lang'>; actions: OppDetailActions; recBody?: ReactNode;
  /** the execution requests of the opportunity (rules XR-01, XR-09); without it none is shown */ xr?: XrRequestsProps;
}
export function OppDetailView(p: OppDetailViewProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { o, data: D, fx, perms: P, actions: A, R } = p, x = R.x, c = x.c;
  const tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md';
  const st = fx.expired ? 'expired' : o.status, owner = fx.assigned ? ASSIGNED_OWNER : o.rm, canTakeIt = canTakeOpp(o, fx), ok = canTakeIt && P.canTake;
  const why = !canTakeIt ? t(fx.awaiting ? 'xr.noTake' : 'det.noAct') : !P.canTake ? t('perm.action') : '';
  const tab = detailTab(p.tab, P.rxView), sel = p.rxsel[o.id];
  const tx = txOf(D.TXN, c.id), hold = classesOf(portfolioOf(c, { opps: D.OPPS, reqs: p.reqs ?? [] })), eg = engOf(c.id, D, lang).slice(0, 5);
  const items: TabItem[] = [...(P.rxView ? [['rec', t('od.t.rec'), R.ranked.length] as TabItem] : []), ['why', t('od.t.why')], ['tx', t('det.tx'), tx.length], ['pf', t('det.pf'), hold.length], ['en', t('ct.engagement'), eg.length], ['hist', t('lg.hist'), p.hist.length]];
  const th = (k: string, num?: boolean) => <th className={num ? 'num' : undefined}>{t(k)}</th>;
  const txT = <Table tsz={tsz} head={<>{th('tx.date')}{th('tx.type')}{th('tx.product')}{th('tx.amount', true)}</>}>{tx.slice(0, 5).map((z) => <tr key={z.id}><td>{dfmt(z.date, lang)}</td><td>{t('txn.' + z.type)}</td><td>{z.product}</td><td className="num">{idr(z.amt, lang)}</td></tr>)}</Table>;
  const pfT = <Table tsz={tsz} head={<>{th('tx.product')}{th('pf.value', true)}{th('pf.alloc')}</>}>{hold.map((h) => { const pc = Math.round(h.value / (c.aum * 1e9) * 100); return <tr key={h.cat}><td>{t('pd.cat.' + h.cat)}</td><td className="num">{idr(h.value / 1e9, lang)}</td><td><div className="rw" style={{ flexWrap: 'nowrap' }}><Meter v={pc} /><span className="mut">{pc}%</span></div></td></tr>; })}</Table>;
  const enT = eg.length ? <Table tsz={tsz} head={<>{th('tx.date')}{th('col.ch')}{th('col.act')}{th('out.outcome')}</>}>{eg.map((e, i) => <tr key={i}><td>{dfmt(e.date, lang)}</td><td><Badge label={t('ch.' + e.ch)} {...badgeProps('channel', e.ch)} /></td><td style={{ whiteSpace: 'normal' }}>{e.act}</td><td>{e.out ? <OutBadge k={e.out} size="sm" /> : e.sched ? <AStBadge st={e.ast as string} size="sm" /> : '—'}</td></tr>)}</Table> : <EmptyState size="sm" icon="forum" title={t('en.none')} />;
  const body = tab === 'hist' ? <HistCard entries={p.hist} env={p.logEnv} onOpen={A.onLog} />
    : tab === 'rec' ? p.recBody ?? null
    : tab === 'why' ? <><RunSource o={o} canRule={!!P.ruleView} /><RxExplain o={o} x={x} /><RxSummary o={o} x={x} nosignal={fx.nosignal} riskexpFlag={!!fx.rx.riskexp} source={P.custSource} onRetry={A.onRetry} onHeal={A.onHeal} /></>
    : <Card title={tab === 'tx' ? t('det.tx') : tab === 'pf' ? t('det.pf') : t('ct.engagement')} flush body={tab === 'tx' ? txT : tab === 'pf' ? pfT : enT} />;
  return (
    <DetailLayout panel={<CustPanel c={c} data={D} lt={p.lt} onLt={A.onLt} quick={P.take} source={P.custSource} qId={o.id} qDis={!ok} qWhy={why} onQuick={A.onQuick} unavail={fx.missing} link={P.navCustomers ? '#/customers/' + o.cid : ''} stale={fx.stale} label={t('od.left')} onRetry={A.onRetry} />}>
      <>
        {fx.stale ? <Alert intent="warning" text={t('det.stale')} extra={<AlertAction k="det.refresh" onClick={A.onRetry} />} /> : null}
        {st === 'expired' ? <Alert intent="danger" text={t('det.expired')} /> : null}
        {fx.assigned ? <Alert intent="info" text={fill(t('det.assignedO'), { rm: owner })} /> : null}
        <OdOpp o={o} st={st} owner={owner} acts={D.ACTS} opps={D.OPPS} side={fx.odside} noact={fx.odnoact} actView={P.actView} onSideRetry={A.onSideRetry}
          take={<TakeBlock o={o} sel={sel} roleTake={P.take} canAct={P.canTake} canTakeIt={canTakeIt} awaiting={fx.awaiting} mkt={P.mkt} onTake={A.onTake} onAudience={A.onAudience} onBrief={A.onBrief} />} />
        {p.xr ? <XrRequests {...p.xr} /> : null}
        <div className="c3tabs"><Tabs items={items} active={tab} size="md" variant="seg" onChange={A.onTab} /></div>
        <div className="odbody">{body}</div>
        {sel ? <DecisionBar o={o} sel={sel} acts={D.ACTS} outs={D.OUTS} opps={D.OPPS} catalog={p.catalog} open={p.barOpen} canTakeIt={canTakeIt} canAct={P.canTake} canSelect={P.rxSelect} actView={P.actView} canRxSelect={P.canRxSelect} onToggle={A.onBar} onClear={A.onBarClear} onContinue={A.onBarContinue} /> : null}
      </>
    </DetailLayout>
  );
}
