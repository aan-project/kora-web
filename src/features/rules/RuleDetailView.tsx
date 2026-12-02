// The Signal-rule detail page (prototype srHead() in detail mode, srDetailPage() with srTabOv / srTabLg / srTabRv / srTabVr / srTabAc, srAtAGlance, srEvList). Presentational:
// state and commands come in as props (RuleDetailPage supplies them from the RulesProvider).
import { AreaLabels } from './AreaLabels';
import { PerfFlagBadge, PerfRuleCard } from './PerfCard';
import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { PriBadge } from '../../design-system/components/DomainBadges';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card, DetailRow, GroupTitle, PlainSection } from '../../design-system/components/Card';
import { DetailLayout, DetailPanel, DetailSummary } from '../../design-system/components/DetailLayout';
import { Select } from '../../design-system/components/Controls';
import { Textarea } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { EmptyState, ErrorState, RetryButton } from '../../design-system/components/States';
import { Tabs } from '../../design-system/components/Tabs';
import { KPI } from '../../design-system/components/Widgets';
import { can, roleHas } from '../../domain/roles/access.ts';
import { ROLES } from '../../domain/roles/roles.ts';
import { RX_F, type RxWeights } from '../../domain/rx/weights.ts';
import {
  SR_FLOOD, SR_LV, SR_SI, srContent, srLogEntries, srContentDiff, srEval, srExpr, srFindings, srFld, srLeaves, srNums, srPrimary, srReady, srTreeOf, srVisible, srWhy, srWork, srCanEdit, srCanDelete, srEditPerm, srNeedsMe, srCanDecide, srPublishable, srAreasOf,
  type SrListCtx, type SrRule,
} from '../../domain/rules';
import { FREEZE_KEYS } from '../../domain/freeze/freeze.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { DetailItem } from '../../design-system/components/DetailList';
import { Table } from '../home/HomeCards';
import { SrCondList, SrDiffTable, SrFindPanel, type SrDiffRow } from './RulesLogic';
import { SrRdBadge, SrScoreBadge } from './RulesKitTable';
import { LogList } from '../log/LogList';
import type { Customer } from '../../domain/data/types.ts';
import { UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';
import { Chip } from '../../design-system/components/Chip';
import { Wizard } from '../../design-system/components/Wizard';
import type { RxEnv } from '../../domain/rx/engine.ts';
import { SrResInline, srResBaseOf, type SrResActions, type SrResState } from './RulesDrawers';
import { Fld } from '../shared/Fld';


export interface RuleDetailActions {
  /** `hl`: the index of the Versions row to mark (the link of an Activity log event, rule AL-03) */
  onTab(v: string, hl?: number): void; onShow(v: 'live' | 'rev'): void; onResult(id: string, rev: boolean): void; onToggle(id: string): void; onPrimary(act: string, id: string): void;
  onReason(v: string): void; onReject(): void; onPublish(id: string): void; onApprove(id: string): void; onEdit(id: string): void; onWithdraw(id: string): void; onDelete(id: string): void;
  onRestore(id: string, v: number): void; onCmp(k: 'a' | 'b', v: string): void; onRetry(): void; onBack(): void;
}
export interface SrDetailSrv { err: string; busy: boolean; touched: boolean; reason: string }
export type SrDiffFn = (a: any, b: any) => readonly SrDiffRow[];
export interface RuleDetailProps {
  ctx: SrListCtx; id: string; tab: string; show: 'live' | 'rev' | ''; srv: SrDetailSrv; cmp: { a: string; b: string }; weights: RxWeights;
  inScope(rm: string): boolean; deny: boolean; actions: RuleDetailActions; diff?: SrDiffFn;
  /** the result of the rule on the Overview tab, not in a drawer (rule DT-10): state, environment and actions from the provider */
  inline?: (id: string, rev: boolean) => { X: SrResState; env: RxEnv; actions: SrResActions };
  /** the Versions row to mark when the tab is opened from an Activity log link */
  hl?: number | null;
}

const nz = (x: RxWeights | null | undefined, k: string): number => (x as any)[k];

/** srHead() in detail mode. */
export function RuleDetailHead({ ctx, id, actions }: { ctx: SrListCtx; id: string; deny?: boolean; actions: Pick<RuleDetailActions, 'onResult' | 'onBack'> }) {
  const { t } = usePrefs(), { role, actor, fx, rules } = ctx;
  const crumbs: [string, string][] = [['#/home', t('nav.home')]];
  if (role === 'adm') crumbs.push(['#/rules', t('nav.rules')]);
  crumbs.push(['#/rules', t('nav.rulesL')], ['#/rules/' + id, id]);
  const x = rules.find((z) => z.id === id), back = { onBack: actions.onBack, backLabel: t('hdr.back') };
  if (!x || !srVisible(x, role, actor) || fx('srgone')) return <PageHeader crumbs={crumbs} title={t('sr.pg.detail')} sub={id} {...back} />;
  return <PageHeader crumbs={crumbs} title={t('sr.pg.detail')} sub={x.id + ' · ' + x.name} {...back} />;   // rule DT-10: no View result in the head, the result is the Overview tab
}


const ST_IC: Record<string, string> = { active: 'check_circle', paused: 'pause_circle', draft: 'edit_note', proposed: 'rate_review', approved: 'task_alt', rejected: 'block', archived: 'inventory_2', scheduled: 'schedule' };

/** The wide card on top of the left column (rules DT-01, DT-08): the rule as an entity, in the summary card frame: icon tile, `id · type`, the rule name (h2), the priority and the definition fields (business objective, tags) with the note that published versions are never overwritten. */
function RuleIdentity({ x, cur }: { x: SrRule; cur: SrRule }) {
  const { t } = usePrefs();
  return <DetailSummary testid="sr-identity" label={t('sr.d.left')} icon="rule" intent="brand" kicker={x.id + ' · ' + t('type.' + cur.type)} title={cur.name}
    badges={<PriBadge pri={cur.sev} size="sm" />}
    facts={<>
      <DetailItem label={t('sr.f.obj')}>{cur.obj || '—'}</DetailItem>
      {cur.tags && cur.tags.length ? <DetailItem label={t('sr.f.tags')}>{cur.tags.map((g, i) => <Fragment key={i}>{i ? ' ' : ''}<Chip label={g} /></Fragment>)}</DetailItem> : null}
    </>}
    next={<div className="odnx none"><Icon name="info" /><span className="mut">{t('sr.d.sep')}</span></div>} />;
}

/** The narrow column on the right (rules DT-01, DT-06, DT-08): a stack of cards, the lifecycle panel (status, badges, the actions of the role, facts, next step), the validity and the rationale. */
function RuleSide({ p, x, cur, w }: { p: Sub; x: SrRule; cur: SrRule; w: ReturnType<typeof srWork> }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { ctx, actions: A } = p, { role, actor, fx } = ctx, canA = (perm: string) => can(role, perm, { actdeny: p.deny });
  const ev = srEval(cur, ctx.d, {}, fx), failed = fx('srresfail'), rd = srReady(cur, ctx.d, fx, ctx.lang);
  const run = ['active', 'paused', 'scheduled'].includes(x.status);
  const exe = !run ? <Badge label={t('sr.ex.none')} {...badgeProps('ruleRun', 'none')} /> : x.status !== 'active' ? null : fx('srrun') ? <Badge label={t('sr.ex.fail')} {...badgeProps('ruleRun', 'fail')} /> : <Badge label={t('sr.ex.ok')} {...badgeProps('ruleRun', 'ok')} />;
  const next = x.status === 'draft' ? 'sr.sm.n.draft0' : x.status === 'proposed' ? 'sr.sm.n.proposed' : x.status === 'approved' ? 'sr.sm.n.approved' : x.status === 'rejected' ? 'sr.sm.n.rejected' : x.status === 'active' ? 'sr.sm.n.active' : x.status === 'archived' ? 'sr.sm.n.archived' : '';
  const res = failed ? t('sr.res.failT') : ev.evald ? fill(t('sr.sm.resLine'), { m: ev.matched, e: ev.evald, p: ev.pct }) : t('sr.sm.resNone');
  const P = srPrimary(x, role, actor), cta = <>
    {roleHas(role, 'sig.publish') && ['active', 'paused'].includes(x.status)
      ? <Button label={t(x.status === 'active' ? 'sr.pause' : 'sr.resume')} icon={x.status === 'active' ? 'pause_circle' : 'play_circle'} type="outlined" intent="neutral" disabled={!canA('sig.publish')} onClick={() => A.onToggle(x.id)} /> : null}
    {srCanDelete(x, role, actor) ? <Button label={t('tbl.srDelete')} icon="delete" type="outlined" intent="danger" disabled={!canA('sig.propose')} onClick={() => A.onDelete(x.id)} /> : null}   {/* rule RL-08 */}
    {srCanDecide(x, role, actor)   // rule DT-11: the Branch Manager can reject a proposal from here (never their own, RL-06); the reason is asked on the Proposal tab
      ? <Button label={t('sr.reject')} icon="block" type="outlined" intent="danger" disabled={!canA('sig.approve')} onClick={() => { A.onTab('rv'); setTimeout(() => document.getElementById('srv-reason')?.focus(), 50); }} /> : null}
    {P ? <Button label={t(P.label)} icon={P.icon} disabled={!canA(P.perm)} onClick={() => A.onPrimary(P.act, x.id)} /> : null}</>;
  return <div className="odside">
    <DetailPanel testid="sr-summary" label={t('sr.d.sum')}
      head={<div className="c3id"><span className={`odav i-${SR_SI[x.status] || 'neutral'}`} title={t('sr.st.' + x.status)}><Icon name={ST_IC[x.status] || 'rule'} /></span><span className="c3sub">{t('sr.d.life')}</span><h2 data-testid="sr-summary-name"><span data-testid="sr-summary-status">{t('sr.st.' + x.status)}</span></h2>
        <div className="odbdg"><SrRdBadge s={rd.st} size="sm" />{exe}{x.status === 'active' ? <PerfFlagBadge rule={x.id} ver={x.ver} /> : null}</div></div>}
      body={<>
        <div className="odmk"><div className="rw">{cta}</div></div>
        <DetailItem label={t('sr.th.ver')}>{x.ver ? 'v' + x.ver : t('sr.revNew')}</DetailItem><DetailItem label={t('sr.owner')}><UserName name={x.owner} role={x.ownerRole} /> · {t('role.' + x.ownerRole + '.name')}</DetailItem>
        <DetailItem label={t('sr.th.upd')}>{dfmt(x.updated, lang)}</DetailItem><DetailItem label={t('sr.sm.res')}><span data-testid="sr-summary-result">{res}</span></DetailItem>
      </>}
      note={next ? <span data-testid="sr-summary-next">{t(next)}</span> : undefined} />
    <Card title={t('sr.f.valid')} body={<>
      <p className="srv">{cur.from || cur.to ? (cur.from ? dfmt(cur.from, lang) : '…') + ' – ' + (cur.to ? dfmt(cur.to, lang) : '…') : t('sr.d.always')}</p>
      {cur.review ? <DetailRow label={t('sr.f.review')}>{dfmt(cur.review, lang)}</DetailRow> : null}</>} />
    {w && w.note ? <Card title={t('sr.f.rat')} body={<p className="srv">{w.note}</p>} /> : null}
  </div>;
}

export function RuleDetailView(p: RuleDetailProps) {
  const { t, prefs } = usePrefs(), { ctx, id, actions: A } = p, { role, actor, fx, rules, d, lang } = ctx;
  const x = rules.find((z) => z.id === id), canA = (perm: string) => can(role, perm, { actdeny: p.deny });
  if (fx('srgone') || !x || !srVisible(x, role, actor)) {
    return <Card body={<ErrorState size="lg" icon="error_outline" title={t('sr.goneT')} desc={t('sr.goneD')} cta={<LinkButton label={t('sr.backList')} href="#/rules" type="outlined" intent="neutral" />} />} />;
  }
  const w = srWork(x), hasRev = !!(w && w !== x), live = SR_LV.includes(x.status);
  const defTab = srNeedsMe(x, role, actor) && w ? 'rv' : 'ov', tab0 = p.tab || defTab;
  const tabs: [string, string][] | [string, string, number][] = [] as any, T = tabs as unknown as ([string, string] | [string, string, number])[];
  T.push(['ov', t('sr.dt.ov')], ['lg', t('sr.dt.lg')]);
  if (w) T.push(['rv', t('sr.dt.rv')]);
  T.push(['vr', t('sr.dt.vr'), (x.hist || []).length], ['ac', t('sr.dt.acl')]);
  const tab = T.some((z) => z[0] === tab0) ? tab0 : 'ov';
  const revShown = hasRev && p.show === 'rev';
  const sw = hasRev && live
    ? <div className="rw sbsw"><span className="mut">{t('sr.d.showing')}</span>
      <Button label={fill(t('sr.d.live'), { v: x.ver })} type={revShown ? 'outlined' : 'soft'} intent={revShown ? 'neutral' : 'brand'} size="sm" onClick={() => A.onShow('live')} />
      <Button label={fill(t('sr.d.revn'), { v: (w as any).n })} type={revShown ? 'soft' : 'outlined'} intent={revShown ? 'brand' : 'neutral'} size="sm" onClick={() => A.onShow('rev')} /></div> : null;
  const cur: SrRule = revShown ? Object.assign({}, w, { id: x.id }) as SrRule : x;
  const diff: SrDiffFn = p.diff || ((a, b) => srContentDiff(a, b, lang));
  let body: ReactNode;
  if (tab === 'ov') body = <TabOv {...p} x={x} cur={cur} w={w} />;
  else if (tab === 'lg') body = <TabLg {...p} x={x} cur={cur} />;
  else if (tab === 'rv') body = <TabRv {...p} x={x} w={w} diff={diff} canA={canA} />;
  else if (tab === 'vr') body = <TabVr {...p} x={x} w={w} diff={diff} canA={canA} />;
  else body = <TabAc {...p} x={x} />;
  const rej = !w && x.status === 'rejected' && x.rej ? <Alert intent="warning" text={fill(t('sr.rejNote'), { n: x.rej, u: '' })} /> : null;
  void d; void prefs;
  const run = ctx.fx('srrun') && x.status === 'active', revSt = w && w !== x ? w.status : '';
  const alerts = <>
    {rej}
    {x.status === 'paused' ? <Alert intent="warning" text={t('sr.sm.paused')} /> : null}
    {tab !== 'rv' && (x.status === 'rejected' || revSt === 'rejected') ? <Alert intent="warning" text={t('sr.sm.rejected')} /> : null}
    {run ? <Alert intent="danger" text={t('sr.sm.runfail')} /> : null}
  </>;
  return <DetailLayout side="right" panel={<RuleSide p={{ ...p, x }} x={x} cur={cur} w={w} />}>
    {alerts}
    <RuleIdentity x={x} cur={cur} />
    <div className="c3tabs srtabs"><Tabs items={T} active={tab} size="md" variant="seg" onChange={A.onTab} /></div>
    {sw}
    <div className="odbody">{body}</div>
  </DetailLayout>;
}

type Sub = RuleDetailProps & { x: SrRule };
const Kpis = ({ ev }: { ev: ReturnType<typeof srEval> }) => {
  const { t } = usePrefs();
  return <div className="kpis k4">
    <KPI icon="fact_check" slot="kpiCard" label={t('sr.res.kE')} n={ev.evald} note={fill(t('sr.res.kEn'), { n: ev.basis })} intent="neutral" />
    <KPI icon="check_circle" slot="kpiCard" label={t('sr.res.kM')} n={ev.matched} note={fill(t('sr.res.k1n'), { p: ev.pct, e: ev.evald })} intent="brand" />
    <KPI icon="block" slot="kpiCard" label={t('sr.res.kN')} n={ev.nomatch} note={t('sr.res.kNn')} intent="neutral" />
    <KPI icon="help_outline" slot="kpiCard" label={t('sr.res.kU')} n={ev.ne} note={fill(t('sr.res.kUn'), { s: ev.neStale, m: ev.neMiss })} intent={ev.ne ? 'warning' : 'neutral'} />
  </div>;
};
const wTxt = (t: (k: string) => string, w: RxWeights): string => RX_F.map((k) => t('hr.w.' + k) + ' ' + w[k]).join(' · ');

function TabOv(p: Sub & { cur: SrRule; w: ReturnType<typeof srWork> }) {
  const { t } = usePrefs(), { x, cur, ctx } = p, inl = p.inline ? p.inline(x.id, cur !== x) : null;
  const res = inl
    ? <PlainSection title={t('sr.sm.res')} body={<Card title="" body={<SrResInline B={srResBaseOf(ctx.rules, inl.X)} X={inl.X} ctx={ctx} env={inl.env} inScope={p.inScope} actions={inl.actions} />} />} />
    : <PlainSection title={t('sr.sm.res')} body={<Card title="" body={<ErrorState size="md" icon="error_outline" title={t('sr.res.failT')} desc={t('sr.res.failD')} cta={<RetryButton onClick={p.actions.onRetry} />} />} />} />;
  return <div className="srd2 one"><div className="srd2c">{res}<PerfRuleCard rule={x.id} /></div></div>;
}

/** The conditions of a rule as a card (rule DT-06): the AND / OR sentence in regular weight, the numbered conditions, and on the foot the effective logic and, when asked, the data sources as Chips. */
function CondCard({ title, tr, lang, sources }: { title: string; tr: ReturnType<typeof srTreeOf>; lang: 'en' | 'id'; sources?: boolean }) {
  const { t } = usePrefs();
  const srcs = sources ? [...new Set(srLeaves(tr).flatMap((c) => (c.ref ? [c.f, c.ref.f] : [c.f])).map((f) => (srFld(f) as any)[2] as string))] : [];
  return <PlainSection title={title} body={<Card title="" flush body={<div className="srcn"><p className="mut srlead">{t(tr.op === 'or' ? 'sr.sum.rootAny' : 'sr.sum.rootAll')}</p><SrCondList tree={tr} /></div>} footer={<div className="srcf">
      <div className="sbexp"><span className="mut">{t('sr.sum.eff')}</span><span className="srcf-c"><Chip label={srExpr(tr, srNums(tr), true, lang)} tone="soft" selected /></span></div>
      {srcs.length ? <div className="srcf-r"><span className="mut">{t('sr.cond.srcl')}</span><span className="srcf-c">{srcs.map((s) => <Chip key={s} label={s} tone="soft" selected />)}</span></div> : null}
    </div>} />} />;
}

function TabLg(p: Sub & { cur: SrRule }) {
  const { t, prefs } = usePrefs(), { x, cur, ctx } = p, lang = prefs.lang, tr = srTreeOf(cur), w = cur.w as RxWeights | null;
  void x;
  const cnd = <CondCard title={t('sr.d.cond')} tr={tr} lang={lang} sources />;
  const ev = srEval(cur, ctx.d, {}, ctx.fx), own = ev.rows.filter((r) => ROLES[ctx.role].scope === 'none' || p.inScope((r.c as any).rm)), sample = own[0] ? srWhy(cur, own[0].F, false, lang) : '';
  const msg = <PlainSection title={t('sr.d.msg')} body={<Card title="" body={<><DetailRow label={t('sr.f.why')}>{cur.why || t('sr.whyDef')}</DetailRow>{sample ? <DetailRow label={t('sr.d.sample')}>{sample}</DetailRow> : null}</>} />} />;
  const rows = RX_F.map((k) => <tr key={k}><td>{t('rx.f.' + k)}</td><td className="num">{w ? nz(w, k) : p.weights[k]}%</td><td className="num">{p.weights[k]}%</td></tr>);
  const rec = <PlainSection title={t('sr.d.rec')} body={<Card title="" body={<>
    <DetailRow label={t('sr.f.recs')}>{cur.recs ? cur.recs.map((k: string) => t('sr.cand.' + k)).join(', ') : t('sr.rec.all')}</DetailRow>
    {w ? <div className="rxi-tg" style={{ margin: '8px 0' }}><SrScoreBadge size="md" /><span className="mut">{fill(t('sr.res.wN'), { w: wTxt(t, w) })}</span></div> : <p className="mut">{t('sr.w.masterD')}: {wTxt(t, p.weights)}</p>}
    <Table head={<><th>{t('rx.th.f')}</th><th className="num">{t('sr.w.rule')}</th><th className="num">{t('sr.w.master')}</th></>} rows={rows} minW={420} /></>} />} />;
  const rcd = cur.rc ? <PlainSection title={t('rc.sum.t')} body={<Card title="" body={<><Alert intent="info" role="status" text={t('rc.sum.d')} />{cur.rc.items.map((it, i) => {
    const a = it.amt, nm = it.ref.kind === 'product' ? it.ref.code : it.ref.kind === 'class' ? t('pd.cat.' + it.ref.cls) : t('rc.cat.' + it.ref.cat);
    const am = a ? t('rc.basis.' + a.basis) + ' ' + (a.basis === 'fixed' ? a.fixed + ' ' + t('rc.bn') : a.pct + '%') + (a.min != null ? ' · ' + t('rc.min') + ' ' + a.min : '') + (a.max != null ? ' · ' + t('rc.max') + ' ' + a.max : '') : t('rc.sum.none');
    return <DetailRow key={it.id + i} label={fill(t('rc.n'), { n: i + 1 })}>{nm + ' · ' + t('rc.sum.ch') + ': ' + it.ch.map((c) => t('ch.' + c)).join(' > ') + ' · ' + am}</DetailRow>;
  })}</>} />} /> : null;
  const grd = <PlainSection title={t('sr.d.g')} body={<Card title="" body={<>
    <DetailRow label={t('sr.f.cool')}>{cur.g.cool + ' ' + t('sr.u.d')}</DetailRow><DetailRow label={t('sr.f.stale')}>{cur.g.stale + ' ' + t('sr.u.d')}</DetailRow><DetailRow label={t('sr.f.cap')}>{String(cur.g.cap)}</DetailRow>
    {cur.g.qp && Object.keys(cur.g.qp).length ? <DetailRow label={t('sr.f.qp')}>{FREEZE_KEYS.map((k) => <div key={k}>{t('out.' + k)}: <span className="fw6">{cur.g.qp![k] ?? '—'}</span> <span className="mut">{t('sr.u.d')}</span></div>)}</DetailRow> : null}
    <DetailRow label={t('sr.f.miss')}>{t('sr.miss.' + (cur.miss || 'ne'))}</DetailRow><p className="mut">{fill(t('sr.d.flood'), { p: SR_FLOOD.pct, m: SR_FLOOD.min })}</p></>} />} />;
  return <div className="srd2"><div className="srd2c">{cnd}{msg}</div><div className="srd2c">{rec}{rcd}{grd}</div></div>;
}

/** The proposal tab (rules RL-02, RL-03): what was proposed, the changes, the checks and the simulation; an Administrator publishes or rejects it with a reason, its owner revises or withdraws it. There is no review step and no approval. */
function TabRv(p: Sub & { w: ReturnType<typeof srWork>; diff: SrDiffFn; canA(perm: string): boolean }) {
  const { t, prefs } = usePrefs(), { x, w, ctx, srv: V, actions: A } = p, { role, actor, fx, lang } = ctx;
  if (!w) return <EmptyState size="lg" icon="rate_review" title={t('sr.rv.noneT')} desc={t('sr.rv.noneD')} />;
  const own = w.owner === actor, content: SrRule = w === x ? x : Object.assign({}, w, { id: x.id }) as SrRule;
  const F = srFindings(content as any, x.id, undefined, { rules: ctx.rules, d: ctx.d, fx, lang }), rd = F.rd, ev = F.ev, st = w.status;
  const alm: Record<string, [string, string]> = { proposed: ['info', 'sr.rv.s.proposed'], approved: ['success', 'sr.rv.s.approved'], rejected: ['danger', 'sr.rv.s.rejected'], draft: ['info', 'sr.rv.s.draft'] };
  const stAl = alm[st] as [string, string];
  const order: Record<string, number> = { draft: 0, rejected: 0, proposed: 1, approved: 2 }, curI = order[st] == null ? 0 : order[st] as number;
  const steps = ['draft', 'proposed', 'approved', 'active'].map((s, i) => ({ label: t('sr.stp.' + s), err: st === 'rejected' && i === curI }));   // a rejected proposal is the error mark on the step it stopped at
  const wa = w as any;
  const prop = <PlainSection title={t('sr.rv.prop')} body={<Card title="" flush body={<>
    <div className="srps"><Wizard id="srv-flow" variant="status" steps={steps} cur={curI} aria={t('sr.rv.flow')} readOnly /></div>
    <div className="srpb">
    {['info', 'success'].includes(stAl[0]) ? null : <Alert intent={stAl[0]} text={fill(t(stAl[1]), { n: w.owner })} />}
    <DetailRow label={t('sr.th.maker')}><UserName name={w.owner} role={w.ownerRole} /> · {t('role.' + w.ownerRole + '.name')}</DetailRow>
    <DetailRow label={t('sr.th.rev')}>{w === x ? t('sr.revNew') : 'v' + wa.n}</DetailRow>
    {w.submitted ? <DetailRow label={t('sr.th.sub')}>{dfmt(w.submitted.at, prefs.lang)}</DetailRow> : null}
    <DetailRow label={t('sr.f.area')}><AreaLabels areas={srAreasOf(x)} /></DetailRow>
    <DetailRow label={t('sr.f.obj')}>{content.obj || '—'}</DetailRow>
    <DetailRow label={t('sr.f.rat')}>{w.note || '—'}</DetailRow>
    {w.dec ? <DetailRow label={t('sr.rv.lastdec')}>{t('sr.ev.' + w.dec.kind)} · <UserName name={w.dec.by} /> · {dfmt(w.dec.at, prefs.lang)}<div className="mut" data-testid="sr-reject-reason">{w.dec.reason}</div></DetailRow> : null}
    </div>
  </>} />} />;
  const tr = srTreeOf(content);
  const lgc = <CondCard title={t('sr.rv.logic')} tr={tr} lang={lang} sources />;   // the same card as the Logic tab (DT-06)
  const D = w !== x && SR_LV.includes(x.status) ? p.diff(srContent(x), srContent(content)) : null;
  // rule DT-15: the changes of the proposal as the same table as Compare versions (Object, Before, After), with the customers each version matches today
  const chg = <PlainSection title={t('sr.rv.chg')} body={<Card title="" flush body={D ? <div className="srcm-d">{D.length ? <p className="mut">{fill(t('sr.rv.chgD'), { a: x.ver, b: wa.n })}</p> : null}<SrDiffTable rows={D} matched={[srEval(x, ctx.d, {}, fx).matched, ev.matched]} /></div> : <p className="mut">{t('sr.rv.newRule')}</p>} />} />;
  const chk = <PlainSection title={t('sr.rv.chk')} actions={<SrRdBadge s={rd.st} size="md" />} body={<Card title="" body={<><SrFindPanel touched hasTree={true} F={F} /><p className="mut">{t('sr.rv.chkD')}</p></>} />} />;
  const snap = wa.sim ? <p className="mut">{fill(t('sr.rv.simAt'), { d: dfmt(wa.sim.at, prefs.lang), m: wa.sim.m, e: wa.sim.e, n: wa.sim.ne })}</p> : null;
  const sim = <PlainSection title={t('sr.rv.sim')} actions={<Button label={t('sr.viewRes')} icon="visibility" type="outlined" intent="neutral" size="sm" onClick={() => A.onResult(x.id, w !== x)} />} body={<Card title="" body={<><Kpis ev={ev} />{snap}</>} />} />;
  let dp: ReactNode = null;
  const reasonErr = V.touched && !String(V.reason || '').trim() ? 'v.req' : '', pub = roleHas(role, 'sig.publish');
  if (srCanDecide(x, role, actor)) {
    dp = <PlainSection title={t('sr.rv.decide')} body={<Card title="" body={<>
      {rd.st === 'blocked' ? <Alert intent="danger" text={t('sr.rv.pubBlocked')} /> : null}
      {V.err ? <Alert intent="danger" text={fill(t('sr.e.' + V.err), { u: '' })} /> : null}
      <Textarea id="srv-reason" req label={t('sr.rv.reason')} val={V.reason || ''} max={300} err={reasonErr} hint={t('sr.rv.reasonH')} onChange={A.onReason} />
      <div className="rw"><Button label={t('sr.approve')} icon="check_circle" disabled={V.busy || !p.canA('sig.approve')} onClick={() => A.onApprove(x.id)} />
        <Button label={t('sr.reject')} icon="block" type="outlined" intent="danger" disabled={V.busy || !p.canA('sig.approve')} onClick={() => A.onReject()} /></div></>} />} />;
  } else if (pub && srPublishable(x)) {
    dp = <PlainSection title={t('sr.rv.publish')} body={<Card title="" body={<>
      <p className="mut">{t('sr.rv.pubD2')}</p>
      {rd.st === 'blocked' ? <Alert intent="danger" text={t('sr.rv.pubBlocked')} /> : null}
      {V.err ? <Alert intent="danger" text={fill(t('sr.e.' + V.err), { u: '' })} /> : null}
      <div className="rw"><Button label={t('sr.pub')} icon="publish" disabled={V.busy || !p.canA('sig.publish')} onClick={() => A.onPublish(x.id)} /></div></>} />} />;
  } else if (st === 'rejected' && own && roleHas(role, 'sig.propose')) {
    dp = <PlainSection title={t('sr.rv.respond')} body={<Card title="" body={<><p className="mut">{t('sr.rv.respondD')}</p><div className="rw"><Button label={t('sr.revise')} icon="edit" disabled={!p.canA('sig.propose')} onClick={() => A.onEdit(x.id)} /></div></>} />} />;
  } else if (st === 'approved') {
    dp = <PlainSection title={t('sr.rv.waitPub')} body={<Card title="" body={<p className="mut">{t('sr.rv.waitPubD')}</p>} />} />;
  } else if (st === 'proposed' && own && roleHas(role, 'sig.propose')) {
    dp = <PlainSection title={t('sr.rv.wait')} body={<Card title="" body={<><p className="mut">{t('sr.rv.waitD')}</p><div className="rw"><Button label={t('sr.withdraw')} icon="undo" type="outlined" intent="neutral" onClick={() => A.onWithdraw(x.id)} /></div></>} />} />;
  }
  return <div className="srd2"><div className="srd2c">{prop}{lgc}{chg}</div><div className="srd2c">{dp}{sim}{chk}</div></div>;
}

function TabVr(p: Sub & { w: ReturnType<typeof srWork>; diff: SrDiffFn; canA(perm: string): boolean }) {
  const { t, prefs } = usePrefs(), { x, w, actions: A } = p, H = x.hist || [], hlRow = useRef<HTMLTableRowElement>(null);
  useEffect(() => { if (p.hl != null) hlRow.current?.scrollIntoView?.({ block: 'center', behavior: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [p.hl]);
  const dif = (h: (typeof H)[number], i: number): readonly SrDiffRow[] => { let pv: any = null; for (let j = i - 1; j >= 0; j--) if (H[j]!.snap) { pv = H[j]!.snap; break; } return h.snap && pv ? p.diff(pv, h.snap) : []; };
  const roll = (h: (typeof H)[number]) => roleHas(p.ctx.role, 'sig.publish') && ['active', 'paused'].includes(x.status) && h.snap && h.v !== x.ver && !(w && w !== x);
  const rows = H.map((h, i) => ({ h, i })).reverse().map(({ h, i }) => {
    const D = dif(h, i);
    const on = p.hl === i;
    return <tr key={i} ref={on ? hlRow : undefined} data-hist={i} className={on ? 'vr-hl' : undefined} aria-current={on ? 'true' : undefined}><td><span className="fw6">v{h.v}</span>{h.v === x.ver ? <> <Badge label={t('sr.vr.cur')} {...badgeProps('fixed', 'sr.vr.cur')} /></> : null}</td>
      <td>{t('sr.h.' + h.act)}{(h as any).from ? <> <span className="mut">v{(h as any).from}</span></> : null}</td><td><UserName name={h.au || h.by} /></td>
      <td><UserName name={h.by} /> · {dfmt(h.date, prefs.lang)}</td>
      <td style={{ whiteSpace: 'normal', minWidth: 200 }}>{D.length ? D.map((c, k) => <div className="mut" key={k}>{t(c[0])}: {c[1]} → <span className="fw6">{c[2]}</span></div>) : <span className="mut">—</span>}</td>
      <td className="fr">{roll(h) ? <Button label={t('sr.rollback')} icon="history" type="transparent" intent="neutral" size="sm" disabled={!p.canA('sig.publish')} onClick={() => A.onRestore(x.id, h.v)} /> : null}</td></tr>;
  });
  const tbl = H.length
    ? <Table head={<><th>{t('sr.th.ver')}</th><th>{t('sr.th.act')}</th><th>{t('sr.th.author')}</th><th>{t('sr.th.by')}</th><th>{t('sr.th.chg')}</th><th className="fr"><span className="sr-only">{t('tbl.action')}</span></th></>} rows={rows} minW={760} />
    : <EmptyState size="md" icon="history" title={t('sr.vr.noneT')} desc={t('sr.vr.noneD')} />;
  const opts: [string, string][] = H.filter((h) => h.snap).map((h) => ['v' + h.v, 'v' + h.v + (h.v === x.ver ? ' (' + t('sr.vr.cur') + ')' : '')] as [string, string]).concat(w && w !== x ? [['rev', fill(t('sr.d.revn'), { v: (w as any).n })] as [string, string]] : []);
  const C = { ...p.cmp }, pick = (k: 'a' | 'b'): string => { if (!opts.some((o) => o[0] === C[k])) C[k] = k === 'a' ? (opts[Math.max(0, opts.length - 2)] || [''])[0]! : (opts[opts.length - 1] || [''])[0]!; return C[k]; };
  let cmp: ReactNode = null;
  if (opts.length >= 2) {
    const a = pick('a'), b = pick('b'), get = (k: string) => k === 'rev' ? srContent(w as any) : srContent((H.find((h) => 'v' + h.v === k) as any).snap);
    const D = a === b ? null : p.diff(get(a), get(b));
    cmp = <PlainSection title={t('sr.vr.cmp')} body={<Card title="" flush body={<>
      <div className="srcm g2">
        <Fld label={t('sr.vr.from')} req={false}><Select opts={opts} val={a} size="md" aria={t('sr.vr.from')} onChange={(v) => A.onCmp('a', v)} /></Fld>
        <Fld label={t('sr.vr.to')} req={false}><Select opts={opts} val={b} size="md" aria={t('sr.vr.to')} onChange={(v) => A.onCmp('b', v)} /></Fld></div>
      <div className="srcm-d">
        {D === null ? <p className="mut">{t('sr.vr.same')}</p> : D.length
          ? <><GroupTitle text={t('sr.th.chg')} />   {/* rule DT-09: the changes as a table, Object, Before, After; the heading is the group caption (GroupTitle) */}
            <SrDiffTable rows={D} matched={[srEval(get(a) as never, p.ctx.d, {}, p.ctx.fx).matched, srEval(get(b) as never, p.ctx.d, {}, p.ctx.fx).matched]} /></>
          : <p className="mut">{t('sr.diff.none')}</p>}</div></>} />} />;
  }
  return <div className="srd2 one"><div className="srd2c"><PlainSection title={t('sr.hist')} body={<Card title="" body={<>{tbl}<p className="mut">{t('sr.vr.imm')}</p></>} />} />{cmp}</div></div>;
}

/** The events of a rule in the History list item (LogList, static rows; rules AL-01 to AL-04, AL-05): the actor as a profile-card trigger and, when `onViewVer` is given, a link to the Versions row of an event. Used by the Activity log tab and by the Recent activity drawer of the rule editor. */
export function SrEventLog({ x, customers, onViewVer }: { x: Pick<SrRule, 'ev' | 'rev' | 'hist'>; customers: readonly Customer[]; onViewVer?: (version: number) => void }) {
  const { t } = usePrefs(), { entries, events, hist } = srLogEntries(x);
  return <LogList entries={entries} who rows="static" env={{ opps: [], acts: [], customers }}
    titleOf={(e) => { const v = events.get(e.id)!; return t('sr.ev.' + e.a) + (v.v ? ' v' + v.v : ''); }}
    metaOf={(e) => events.get(e.id)!.note}
    nameOf={(e) => <UserName name={e.u} role={e.r} />} faceOf={(e) => <UserName name={e.u} role={e.r} trigger="avatar" />}
    extraOf={(e) => (onViewVer && hist.has(e.id) ? <span className="alog-lkr"><Button label={t('sr.ev.viewVer')} type="link" size="sm" onClick={() => onViewVer(hist.get(e.id)!)} /></span> : null)} />;
}
/** Activity log tab (rules AL-01 to AL-04, owner decision 2026-10-25): see `SrEventLog`. */
function TabAc(p: Sub) {
  const { t } = usePrefs(), { x, ctx, actions: A } = p, { entries } = srLogEntries(x);
  const note = <p className="mut" style={{ margin: 0, padding: '16px 16px 8px' }}>{t('sr.ac.note')}</p>;
  const body = entries.length
    ? <SrEventLog x={x} customers={ctx.d.CUS} onViewVer={(v) => A.onTab('vr', v)} />
    : <EmptyState size="md" icon="history" title={t('sr.act.none')} />;
  return <PlainSection title={t('sr.dt.acl')} body={<Card title="" flush body={<>{note}{body}</>} />} />;
}
void srCanEdit; void srEditPerm;
