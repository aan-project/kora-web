// The Signal-rules drawers: the result drawer "View result" (prototype srResBase / srResTree / srResDrawer) (the governance drawer is gone with the maker-checker, rule RL-02). Presentational.
import { DotText } from '../../design-system/components/DotText';
import { trendCls } from '../../domain/widgets';
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, DetailRow } from '../../design-system/components/Card';
import { Select } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { Icon } from '../../design-system/components/Icon';
import { EmptyState, ErrorState, LoadingState, RetryButton } from '../../design-system/components/States';
import { DrawerTabs } from '../../design-system/components/Tabs';
import { KPI } from '../../design-system/components/Widgets';
import { riskLabel } from '../../domain/customers.ts';
import { ROLES } from '../../domain/roles/roles.ts';
import { rxTitle } from '../../domain/rx/title.ts';
import type { Rec, RxEnv, RxResult } from '../../domain/rx/engine.ts';
import {
  SR_FLOOD, SR_LV, SR_MAXC, SR_PRESETS, rcAmountWarn, srRcBases, srCondText, srErr, srEval, srFld, srLeaves, srMapBad, srNums, srRecs, srSrcBad, srTreeOf, srUnit, srVal, srWhy, srWork,
  type SrListCtx, type SrNodeRes, type SrPreset, type SrRule,
} from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import type { Lang } from '../../i18n';
import { dfmt } from '../../lib/dateFormat';
import { Stars } from '../rx/RxParts';
import { Table } from '../home/HomeCards';
import { CustomerName, UserName } from '../shared/UserName';
import { EntEvidence } from './EntEvidence';
import { srEntLabel, srEntVal } from '../../domain/rules';
import { badgeProps } from '../../domain/badgeIcons';

/** ui.srres: what the result drawer shows. `id` empty means the editor's current form (slice 12.5). */
export interface SrResState { id: string; rev: boolean; fail: boolean; err: boolean; busy: boolean; tab: 'match' | 'nomatch' | 'ne'; q: string; filt: string; page: number; preset: SrPreset; /** the customer whose "More information" drawer is open (rules DT-12, DT-14), '' when none */ info: string }
export const srResNew = (id: string, rev: boolean): SrResState => ({ id, rev, fail: true, err: false, busy: false, tab: 'match', q: '', filt: '', page: 1, preset: 'live', info: '' });
/** rule UI-07: the causes a rule with a scope adds to "cannot be evaluated" */
const XCAUSE: ReadonlySet<string> = new Set(['off', 'source', 'link', 'invalid', 'none', 'sla', 'zero', 'inactive', 'cash']);
export interface SrResBase { R: any; base: SrRule | null; form: boolean }

/** srResBase() for a stored rule (the editor passes its own form). */
export function srResBaseOf(rules: readonly SrRule[], X: Pick<SrResState, 'id' | 'rev'>): SrResBase | null {
  const r = rules.find((z) => z.id === X.id); if (!r) return null;
  const w = srWork(r);
  if (X.rev && w && w !== r) return { R: Object.assign({}, w, { id: r.id }), base: SR_LV.includes(r.status) ? r : null, form: false };
  return { R: r, base: null, form: false };
}

export interface SrResActions { onClose(): void; onRetry(): void; onPreset(v: string): void; onRefresh(): void; onTab(v: string): void; onQ(v: string): void; onFilt(v: string): void; onPage(d: number): void; /** opens (id) or closes ('') the More information drawer of a customer (the table of the Overview tab and of the View result drawer) */ onInfo?(id: string): void }

/** The words that go with the result of one condition ("Passed: value is 38 days"). */
function resWhy(nd: SrNodeRes, t: (k: string) => string, lang: Lang): string {
  const st = (nd as any).st as string, c = nd.n as any, f = srFld(c.f) as any, rm = c.ref && c.ref.k !== '' ? Number(c.ref.k) : 1, rn = nd as any;   // rule FT-07: a condition that refers to a field shows the value of both sides
  if (c.ref && st !== 'na') return fill(t('sr.rt.ref'), { a: srVal(c, rn.v, lang), b: srUnit(c.ref.f, rn.rv * rm, lang) });
  if (st === 'pass') return fill(t('sr.rt.pass'), { v: srVal(c, (nd as any).v, lang) });
  if (st === 'fail') return (nd as any).why === 'event' ? t('sr.rt.event') : (nd as any).nm ? fill(t('sr.rt.nm'), { s: f[2] }) : fill(t('sr.rt.fail'), { v: f[1] === 'bool' ? t('sr.b.' + (nd as any).v) : srVal(c, (nd as any).v, lang) });
  return (nd as any).why === 'invalid' ? t('sr.rt.inv') : (nd as any).why === 'history' ? fill(t('sr.rt.hist'), { s: t('sr.fld.' + (c.ref && rn.rv === null && rn.v != null ? c.ref.f : c.f)) }) : fill(t('sr.rt.miss'), { s: f[2] });   // rule FT-02: the cause is the history of the feature
}

function ResRows({ nd, depth, t, lang }: { nd: SrNodeRes; depth: number; t: (k: string) => string; lang: Lang }) {
  const st = (nd as any).st as string, badge = <Badge label={t('sr.rt.r.' + st)} {...badgeProps('fixed', 'sr.rt.r.' + st)} />, cls = depth <= 0 ? 'srk-i0' : depth === 1 ? 'srk-i1' : 'srk-i2';
  if (nd.n.t === 'c') return <tr className={cls}><td><span className="fw6">{srCondText(nd.n, lang)}</span></td><td>{badge}</td><td className="mut">{resWhy(nd, t, lang)}</td></tr>;
  const lab = (nd.n.not ? t('sr.NOT') + ' · ' : '') + t(nd.n.op === 'or' ? 'sr.rt.gAny' : 'sr.rt.gAll');
  return <><tr className={cls + ' srk-g'}><td><span className="fw6">{lab}</span></td><td>{badge}</td><td /></tr>{(nd.kids || []).map((k, i) => <ResRows key={i} nd={k} depth={depth + 1} t={t} lang={lang} />)}</>;
}

/** The example recommendations of a rule with Recommendation candidates for one matching customer (rule RC-08): the top 1 to 3 and the Excluded ones with their reasons. */
function RcExamples({ RR, tt, all }: { RR: RxResult; tt: (r: Rec) => string; all?: boolean }) {
  const { t } = usePrefs(), mine = RR.all.filter((r) => r.rc), top = all ? [] : RR.ranked.filter((r) => r.rc).slice(0, 3), exc = all ? mine : RR.excluded.filter((r) => r.rc);
  return <>
    <DetailRow label={t('rc.ex.top')}>{top.length ? <ul className="cl">{top.map((r) => <li key={r.id}>{tt(r)}{r.score == null ? null : <> <Stars n={r.stars} sm /></>}</li>)}</ul> : t('rc.ex.noneed')}</DetailRow>
    <DetailRow label={t('rc.ex.excl')}>{exc.length ? <ul className="cl">{exc.map((r) => <li key={r.id}>{tt(r)} — {r.chk.filter((z) => z.st === 'fail').map((z) => fill(t('rx.ck.' + z.k + '.fail'), z.v)).join('; ') || t('rc.ex.scen')}</li>)}</ul> : t('rc.ex.noexcl')}</DetailRow></>;
}

export interface SrResProps { B: SrResBase | null; X: SrResState; ctx: SrListCtx; env: RxEnv; inScope(rm: string): boolean; deny?: boolean; actions: SrResActions; /** the result is the body of the View result drawer (rule DT-14): its More information drawer then replaces it and has a Back button */ inDrawer?: boolean }

/** The View result drawer (rule DT-14): the same content as the Overview tab of the rule detail (the table of the customers with More information). More information opens the
 *  drawer of that customer in its place, with a Back button before its title that returns to the result as it was (tab, search, page); Close closes both. */
export function SrResDrawer(p: SrResProps) {
  const { t } = usePrefs(), { body, footer, extra } = srResParts({ ...p, inDrawer: true }), title = t('sr.res.title');
  if (extra) return <>{extra}</>;
  return <Drawer title={p.B && p.B.R.name ? title + ' · ' + p.B.R.name : title} size="xl" layer="l2" id="srresdrawer" onClose={p.actions.onClose} footer={footer || <Button label={t('take.close')} onClick={p.actions.onClose} />}>{body}</Drawer>;
}

/** The same result on the page, not in a drawer (rule DT-10: the Overview tab of the Signal rule detail): the body of the drawer in a column. */
export function SrResInline(p: SrResProps) {
  const { body, extra } = srResParts(p);
  return <><div className="srri" id="srresinline">{body}</div>{extra}</>;
}

/** The body of the result (and the footer of the drawer): the same parts for the drawer and for the page. */
function srResParts({ B, X, ctx, env, inScope, deny, actions: A, inDrawer }: SrResProps): { body: ReactNode; footer?: ReactNode; extra?: ReactNode } {
  const { t, prefs } = usePrefs(), { fx, d, lang } = ctx;
  void deny;
  const mk = (body: ReactNode, footer?: ReactNode, extra?: ReactNode) => ({ body, footer, extra });
  if (!B) return mk(<ErrorState size="lg" icon="error_outline" title={t('sr.goneT')} desc={t('sr.goneD')} />);
  const R = B.R;
  if (X.err || (fx('srresfail') && X.fail)) return mk(<ErrorState size="lg" icon="error_outline" title={t('sr.res.failT')} desc={t('sr.res.failD')} cta={<RetryButton onClick={A.onRetry} />} />);
  if (X.busy) return mk(<LoadingState size="lg" />);
  const E = srErr(R, true, R.id || '', ctx.rules, fx), blk: string[] = [], nums = srNums(srTreeOf(R));
  if (E.cond) srLeaves(srTreeOf(R)).forEach((c) => { if ((E.cond as any)[c.id]) blk.push(fill(t('sr.fd.cond'), { n: nums[c.id] as number, m: t((E.cond as any)[c.id]) })); });
  if (E.grp) Object.keys(E.grp).forEach(() => blk.push(t('sr.v.empg')));
  if (E.conds && ['sr.v.noc', 'sr.v.maxc', 'sr.v.depth'].includes(E.conds)) blk.push(fill(t(E.conds), { m: SR_MAXC }));
  if (E.src) blk.push(fill(t('sr.v.src'), { s: srSrcBad(R, fx).join(', ') }));
  if (E.map) blk.push(fill(t('sr.v.map'), { f: srMapBad(R, fx).map((f) => t('sr.fld.' + f)).join(', ') }));
  if (blk.length) {
    return mk(<><Alert intent="danger" text={t('sr.res.blockT')} /><ul className="sbim">{blk.map((m, i) => <li className="sbf-err" key={i}><Icon name="error_outline" /><span>{m}</span></li>)}</ul><p className="mut">{t('sr.res.blockD')}</p></>,
      <Button label={t('sr.res.back')} icon="arrow_back" onClick={A.onClose} />);
  }
  const seeAll = ROLES[ctx.role].scope === 'none', pre = X.preset || 'live', ev = srEval(R, d, { preset: pre }, fx), base = B.base ? srEval(B.base, d, { preset: pre }, fx) : null;
  const lim = Number((R.g || {}).stale) || 2, tab = X.tab || 'match';
  const kp = <div className="kpis k5">
    <KPI icon="fact_check" slot="kpiCard" label={t('sr.res.kE')} n={ev.evald} note={fill(t('sr.res.kEn'), { n: ev.basis })} intent="neutral" />
    <KPI icon="check_circle" slot="kpiCard" label={t('sr.res.kM')} n={ev.matched} note={fill(t('sr.res.k1n'), { p: ev.pct, e: ev.evald })} intent="brand" />
    <KPI icon="block" slot="kpiCard" label={t('sr.res.kN')} n={ev.nomatch} note={t('sr.res.kNn')} intent="neutral" />
    <KPI icon="help_outline" slot="kpiCard" label={t('sr.res.kU')} n={ev.ne} note={fill(t('sr.res.kUn'), { s: ev.neStale, m: ev.neMiss })} intent={ev.ne ? 'warning' : 'neutral'} />
    <KPI icon="percent" slot="kpiCard" label={t('sr.res.kR')} n={ev.pct + '%'} note={fill(t('sr.res.kRn'), { x: SR_FLOOD.pct })} intent={ev.flood ? 'warning' : 'success'} /></div>;
  const rsi = (w: boolean, x: string) => <p className={`rsi${w ? ' warn' : ''}`}><Icon name={w ? 'warning_amber' : 'info'} /><span>{x}</span></p>;
  const tool = <div className="rw sbrt"><span className="mut">{t('sr.pre.t')}</span><Select opts={SR_PRESETS.map((k) => [k, t('sr.pre.' + k)] as [string, string])} val={pre} size="md" aria={t('sr.pre.t')} onChange={A.onPreset} />
    <Button label={t('sr.res.refresh')} icon="refresh" type="outlined" intent="neutral" size="md" onClick={A.onRefresh} /><span className="mut">{fill(t('sr.res.ms'), { n: ev.ms })}</span></div>;
  let imp: ReactNode = null;
  if (base && B.base) {
    const a = new Set(base.rows.map((r) => r.c.id)), b = new Set(ev.rows.map((r) => r.c.id)), gain = [...b].filter((i) => !a.has(i)).length, lost = [...a].filter((i) => !b.has(i)).length;
    const rel = base.matched ? ev.matched / base.matched : null;
    const tag = rel == null ? (ev.matched ? 'sr.imp.fromZero' : 'sr.imp.same') : rel >= 1.5 ? 'sr.imp.broader' : rel <= 0.5 ? 'sr.imp.narrower' : 'sr.imp.similar';
    imp = <Card title={t('sr.imp.t')} body={<>
      <div className="g3"><DetailRow label={fill(t('sr.imp.live'), { v: B.base.ver })}><span className="fw6">{base.matched}</span></DetailRow><DetailRow label={t('sr.imp.draft')}><span className="fw6">{ev.matched}</span></DetailRow>
        <DetailRow label={t('sr.imp.delta')}><span className={`fw6 ${trendCls(ev.matched - base.matched)}`.trim()}>{ev.matched - base.matched >= 0 ? '+' : ''}{ev.matched - base.matched}</span> <span className="mut">(+{gain} / −{lost})</span></DetailRow></div>
      {rsi(tag === 'sr.imp.broader' || tag === 'sr.imp.narrower' || tag === 'sr.imp.fromZero', t(tag))}</>} />;
  }
  const nt: [string, string][] = [];
  if (!base && ev.matched === 0 && ev.evald) nt.push(['warn', t('sr.imp.empty')]);
  if (ev.flood) nt.push(['warn', fill(t('sr.floodT'), { p: SR_FLOOD.pct, m: SR_FLOOD.min })]);
  if (ev.neStale) nt.push(['warn', fill(t('sr.res.stale'), { n: ev.neStale, d: lim })]);
  if (ev.neMiss) nt.push(['warn', fill(t('sr.res.miss'), { n: ev.neMiss, p: t('sr.miss.' + (R.miss || 'ne')) })]);
  if (ev.neOp) nt.push(['warn', fill(t('sr.fd.op'), { n: ev.neOp })]);   // rule DQ-03
  if (ev.neHist) nt.push(['warn', fill(t('sr.res.hist'), { n: ev.neHist })]);   // rule FT-02
  if (ev.srcs?.down.length) nt.push(['warn', fill(t('sr.res.srcdown'), { s: ev.srcs.down.join(', ') })]);   // rules DI-03, DI-04: the state of the sources
  if (ev.srcs?.stale.length) nt.push(['warn', fill(t('sr.res.srcstale'), { s: ev.srcs.stale.join(', ') })]);
  if (ev.nDef) nt.push(['warn', fill(t('sr.res.cap'), { n: ev.nDef, c: R.g.cap })]);
  if (R.rc) rcAmountWarn(R.rc.items, srRcBases(R, ev.all.filter((x) => x.st === 'match'), d), env.catalog).forEach((w) => nt.push(['warn', fill(t('rc.warn.amt'), { i: w.index + 1, c: w.code, n: w.n, of: w.of, p: w.pct, b: t('rc.basis.' + w.basis), a: t('rc.basis.' + w.alt) })]));
  const entSum = ev.ent ? <p className="mut" data-testid="sr-ent-sum"><DotText>{fill(t('sr.res.ent.sum'), { e: ev.ent.evaluated, m: ev.ent.matched, n: ev.ent.nomatch, u: ev.ent.ne })}</DotText></p> : null;   // rule UI-07
  const al = nt.length ? <section className="rsn"><h3 className="drl">{t('sr.res.nt')}</h3><ul className="dra">{nt.map(([l, x], i) => <li className={l} key={i}><Icon name={l === 'warn' ? 'warning_amber' : 'info'} /><span>{x}</span></li>)}</ul></section> : null;
  const tabs = <DrawerTabs items={[['match', t('sr.res.tM'), ev.matched], ['nomatch', t('sr.res.tN'), ev.nomatch], ['ne', t('sr.res.tU'), ev.ne]]} active={tab} onChange={A.onTab} />;
  const q = (X.q || '').trim().toLowerCase(), fl = X.filt || '';
  let L = ev.all.filter((x) => x.st === tab && (seeAll || inScope((x.c as any).rm)));   // rule DT-13: the data is transparent; the Administrator sees every customer
  const fOpts: [string, string][] | null = tab === 'match' ? [['', t('sr.res.fAll')], ['new', t('sr.r.new')], ['ex', t('sr.r.ex')], ['cool', t('sr.r.cool')], ['def', t('sr.r.def')]] : tab === 'ne' ? [['', t('sr.res.fAll')], ['stale', t('sr.rn.stale')], ['missing', t('sr.rn.miss')]] : null;
  if (fl && fOpts) L = L.filter((x) => tab === 'match' ? (fl === 'new' ? !x.ex && !x.cool && !x.def : fl === 'ex' ? !!x.ex : fl === 'cool' ? !!x.cool : !!x.def) : x.why === fl);
  const nm = (x: (typeof L)[number]) => (x.c as any).name as string;   // rule DT-13: the data is transparent, the real name
  if (q) L = L.filter((x) => nm(x).toLowerCase().includes(q) || (x.c as any).id.toLowerCase().includes(q));
  const per = 10, pages = Math.max(1, Math.ceil(L.length / per)), pg = Math.min(X.page || 1, pages), part = L.slice((pg - 1) * per, pg * per);
  const fil = <div className="rw sbrt"><div className="inp s-md" style={{ flex: 1, minWidth: 160 }}><Icon name="search" /><input id="srr-q" type="text" value={X.q || ''} placeholder={t('sr.res.search')} aria-label={t('sr.res.search')} autoComplete="off" onChange={(e) => A.onQ(e.target.value)} /></div>
    {fOpts ? <Select opts={fOpts} val={fl} size="md" aria={t('sr.res.filter')} onChange={A.onFilt} /> : null}</div>;
  const leafFs = [...new Set(srLeaves(srTreeOf(R)).flatMap((c) => (c.ref ? [c.f, c.ref.f] : [c.f])))].slice(0, 3);
  const pairs = (x: (typeof L)[number]): [string, ReactNode, string][] => x.ent ? Object.keys(x.ent.v).slice(0, 3).map((f) => [srEntLabel(x.ent!.kind, f, lang), x.ent!.v[f] == null ? '—' : srEntVal(x.ent!.kind, f, x.ent!.v[f], lang), f] as [string, ReactNode, string]) : leafFs.map((f) => {
    const v = (x.F as any)[f], ty = (srFld(f) as any)[1];
    return [t('sr.fld.' + f), v == null ? '—' : ty === 'num' ? srUnit(f, v, lang) : ty === 'bool' ? t('sr.b.' + v) : ty === 'date' ? dfmt(v, prefs.lang) : v, f] as [string, ReactNode, string];
  });
  const vals = (x: (typeof L)[number]) => pairs(x).map(([l, v, f]) => <DetailRow key={f} label={l}>{v}</DetailRow>);
  const stB = (x: (typeof L)[number]) => x.st === 'match' ? (x.ex ? <Badge label={t('sr.r.ex') + ' · ' + x.ex.id} {...badgeProps('fixed', 'sr.r.ex')} /> : x.cool ? <Badge label={t('sr.r.cool')} {...badgeProps('fixed', 'sr.r.cool')} /> : x.def ? <Badge label={t('sr.r.def')} {...badgeProps('fixed', 'sr.r.def')} /> : <Badge label={t('sr.r.new')} {...badgeProps('fixed', 'sr.r.new')} />)
    : x.st === 'nomatch' ? <Badge label={t('sr.res.tN')} {...badgeProps('fixed', 'sr.res.tN')} /> : <Badge label={t(XCAUSE.has(x.why) ? 'sr.rn.x.' + x.why : x.why === 'stale' ? 'sr.rn.stale' : x.why === 'op' ? 'sr.rn.op' : x.why === 'history' ? 'sr.rn.hist' : 'sr.rn.miss')} {...badgeProps('fixed', x.why === 'stale' ? 'sr.rn.stale' : 'sr.rn.miss')} />;
  const pgr = pages > 1 ? <div className="rw sbpg"><Button label={t('pg.prev')} icon="chevron_left" type="outlined" intent="neutral" size="sm" disabled={pg <= 1} onClick={() => A.onPage(-1)} /><span className="mut">{fill(t('sr.res.pg'), { p: pg, n: pages })}</span>
    <Button label={t('pg.next')} iconRight="chevron_right" type="outlined" intent="neutral" size="sm" disabled={pg >= pages} onClick={() => A.onPage(1)} /></div> : null;
  const tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md';
  const tbl = <Table minW={760}
    head={<><th>{t('det.name')}</th><th>{t('det.seg')}</th><th>{t('det.risk')}</th><th>{t('det.status')}</th><th className="fr"><span className="sr-only">{t('tbl.action')}</span></th></>}
    rows={<>{part.map((x) => {   // rule DT-12: one row per customer; the button More information opens the drawer with why, the best recommendation and the rules met
      const cid = (x.c as any).id as string, id = x.ent ? cid + ':' + x.ent.id : cid, c = x.c as any;
      return <tr key={id} data-srx={id}>
        <td><span className="fw6"><CustomerName name={c.name} id={cid} /></span>{x.ent ? <div className="mut" data-testid="sr-ent-inst">{t('sr.sc.k.' + x.ent.kind) + ' ' + x.ent.id.replace(/-/g, '\u2011')}</div> : null}<div className="mut"><DotText>{cid + ' · '}<UserName name={c.rm} /></DotText></div></td>
        <td>{c.seg}</td><td>{riskLabel(c.risk, lang)}</td>
        <td>{stB(x)}</td>
        <td className="fr"><Button label={t('sr.res.more')} type="transparent" size={tsz} onClick={() => A.onInfo?.(id)} /></td>
      </tr>;
    })}</>} />;
  const infoRow = X.info ? L.concat(ev.all).find((x) => (x.ent ? (x.c as any).id + ':' + x.ent.id : (x.c as any).id) === X.info) : undefined;
  const info = infoRow ? (() => {
    const x = infoRow, c = x.c as any, cid = c.id as string, close = () => A.onInfo?.('');
    const RR = x.st === 'match' ? srRecs(R, x, d, env) : null, top = RR ? RR.ranked[0] : undefined, tt = (r: any) => rxTitle(r, env.opps, env.catalog, lang);
    const ans = x.st === 'match' ? [t('sr.res.why'), srWhy(R, x.F, false, lang)] : x.st === 'nomatch'
      ? [t('sr.res.reason'), fill(t('sr.rt.failed'), { x: (() => { const f: string[] = []; const wk = (n: SrNodeRes) => { if (n.n.t === 'c') { if ((n as any).st === 'fail') f.push(srCondText(n.n, lang)); } else (n.kids || []).forEach(wk); }; if (x.res) wk(x.res); return f.slice(0, 3).join('; ') || '—'; })() })]
      : [t('sr.res.reason'), XCAUSE.has(x.why) ? t('sr.rn.x.' + x.why) : x.why === 'stale' ? fill(t('sr.rt.stale'), { a: x.age, l: lim }) : fill(t('sr.rt.notEval'), { x: (() => { const f: string[] = []; const wk = (n: SrNodeRes) => { if (n.n.t === 'c') { if ((n as any).st === 'na') f.push(t('sr.fld.' + n.n.f) + ' (' + (srFld(n.n.f) as any)[2] + ')'); } else (n.kids || []).forEach(wk); }; if (x.res) wk(x.res); return f.join(', ') || '—'; })(), p: t('sr.miss.' + (R.miss || 'ne')) })];
    const shut = inDrawer ? A.onClose : close;   // rule DT-14: in the View result drawer Back returns to the result and Close closes both
    return <Drawer title={nm(x)} size="lg" layer="l2" id="srresinfo" back={inDrawer ? t('sr.res.backRes') : ''} onBack={close} onClose={shut} footer={<Button label={t('take.close')} onClick={shut} />}>
      <div className="srf"><DetailRow label={t('det.status')}>{stB(x)}</DetailRow><DetailRow label={t('det.seg')}>{c.seg}</DetailRow><DetailRow label={t('det.risk')}>{riskLabel(c.risk, lang)}</DetailRow><DetailRow label={t('f.id')}>{cid}</DetailRow><DetailRow label={t('f.rm')}><UserName name={c.rm} /></DetailRow>{vals(x)}</div>
      <div className="srin">
        <Card title={ans[0] as string} body={<p className="srv">{ans[1]}</p>} />
        {top ? <Card title={t('sr.res.best')} body={<div className="srrc"><span className="srrc-t">{tt(top)}</span>{top.score == null ? null : <Stars n={top.stars} />}</div>} /> : null}
      </div>
      {R.rc && RR ? <div className="srbm"><RcExamples RR={RR} tt={tt} all={fx('rcallex')} /></div> : null}
      {x.ent ? <EntEvidence ev={x.ent as never} /> : null}
      {x.res ? <Card title={t(x.st === 'match' ? 'sr.res.cmet' : 'sr.res.cchk')} flush body={<Table minW={560} head={<><th>{t('sr.th.cond')}</th><th>{t('det.status')}</th><th>{t('sr.res.why')}</th></>} rows={<ResRows nd={x.res} depth={0} t={t} lang={lang} />} />} /> : null}
    </Drawer>;
  })() : null;
  const list = !L.length
    ? <EmptyState size="md" icon={tab === 'match' ? 'search_off' : 'inbox'} title={t(q || fl ? 'sr.res.noHitT' : 'sr.res.none.' + tab)} desc={t(q || fl ? 'sr.res.noHitD' : 'sr.res.noneD.' + tab)} />
    : <><p className="mut">{fill(t('sr.res.show'), { n: part.length, t: L.length })}</p>{tbl}{pgr}</>;
  const explain = tab === 'ne' ? <p className="mut">{t('sr.res.neX')}</p> : tab === 'nomatch' ? <p className="mut">{t('sr.res.nmX')}</p> : null;
  return mk(<>{tool}{al}{kp}{imp}{entSum}{tabs}{fil}{explain}{list}</>, undefined, info);
}
