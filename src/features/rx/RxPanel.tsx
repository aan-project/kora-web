// Recommendation (RX) panel of the opportunity detail (prototype rxPlan, rxListCard, rxDetailDrawer, rxCmpDrawer, rxNoDrawer, rxSelBtn, ckList, bul).
// Markup equals the prototype (golden: baseline/golden/rx-panel.json). State (open drawers, plan, form) and every change come in as props / callbacks.
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { DetailRow, GroupTitle, PlainSection } from '../../design-system/components/Card';
import { Select } from '../../design-system/components/Controls';
import { DateField } from '../../design-system/components/Pickers';
import { Drawer } from '../../design-system/components/Drawer';
import { FieldLabel, Textarea } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction, EmptyState } from '../../design-system/components/States';
import { DrawerTabs } from '../../design-system/components/Tabs';
import { TODAY, dAdd } from '../../domain/data/dates.ts';
import { idr, oTitle, rpv } from '../../domain/data/format.ts';
import type { Customer, Opportunity } from '../../domain/data/types.ts';
import type { RxDecision } from '../../domain/home/data.ts';
import { bizText, estShort, estText, noRecErrors, pName, rxBasis, rxEvidence, rxHorizon, rxLiq, rxRisks, rxTitle, rxWhy, RX_F, RX_NR, type Product, type Rec, type RxCtx, type RxResult, type RxSel, type NoRecForm } from '../../domain/rx';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { DetailItem } from '../../design-system/components/DetailList';
import { Prov, Stars } from './RxParts';
import { CustomerName } from '../shared/UserName';
import { badgeFor } from '../../domain/badgeIcons';

const CKI: Record<string, readonly [string, string]> = { pass: ['check_circle', 'p'], warn: ['warning_amber', 'w'], fail: ['highlight_off', 'f'] };

export function CkList({ list }: { list: Rec['chk'] }) {
  const { t } = usePrefs();
  return <ul className="cl">{list.map((z, i) => <li key={i} className={CKI[z.st]![1]}><Icon name={CKI[z.st]![0]} /><span>{fill(t('rx.ck.' + z.k + '.' + z.st), z.v)}</span></li>)}</ul>;
}
export const Bul = ({ items }: { items: readonly string[] }) => <ul className="cl">{items.map((s, i) => <li key={i}><Icon name="chevron_right" /><span>{s}</span></li>)}</ul>;

/** What the panel needs to know about the signed-in role and the opportunity. */
export interface RxPerms { select: boolean; canSelect: boolean; take: boolean; canTake: boolean; canTakeOpp: boolean }
export interface RxData { opps: readonly Opportunity[]; catalog: readonly Product[]; customers: readonly Customer[] }
export interface RxSelBtnProps { r: Rec; o: Opportunity; size?: string; sel?: RxSel; perms: RxPerms; onSelect?: (id: string) => void }
export function RxSelBtn({ r, sel, size = 'md', perms, onSelect }: RxSelBtnProps) {
  const { t } = usePrefs();
  if (!perms.select) return null;
  const on = !!sel && sel.recIds.length === 1 && sel.recIds[0] === r.id && sel.status !== 'unavailable';
  return <Button label={t(on ? 'rx.selected' : 'rx.select')} icon={on ? 'check' : undefined} type={on ? 'outlined' : 'fill'} intent={on ? 'neutral' : 'brand'} size={size} disabled={!perms.canTakeOpp || !perms.canSelect || !r.elig} onClick={() => onSelect?.(r.id)} />;
}
const SrBadge = (_p: { size?: string }) => { const { t } = usePrefs(); return <Badge label={t('sr.scoreChanged')} intent={badgeFor('fixed', 'sr.scoreChanged').intent} domain={'fixed'} value={'sr.scoreChanged'} noIcon />; };

export function RxPlan({ r, o, x, lead, data, sel, perms, onSelect, onOpen }: { r: Rec; o: Opportunity; x: RxCtx; lead: boolean; data: RxData; sel?: RxSel; perms: RxPerms; onSelect?: (id: string) => void; onOpen?: (id: string) => void }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, ev = rxEvidence(r, x, lang), warn = r.chk.filter((z) => z.st === 'warn').length, fail = r.chk.filter((z) => z.st === 'fail').length;
  const ttl = rxTitle(r, data.opps, data.catalog, lang), es = estShort(r, lang);
  const li = (icn: string, txt: ReactNode, cls = '', k?: string) => <li key={k} className={cls}><Icon name={icn} /><span>{txt}</span></li>;
  return (
    <article className={`rxp${lead ? ' lead' : ''}`} aria-label={'#' + (r.rank || '—') + ' ' + ttl}>
      {lead ? <span className="rxp-rib">{t('rx.top')}</span> : null}
      <div className="rxp-h"><div className="m"><span className="rxp-sub">#{r.rank} · {r.p ? t('rx.a.' + r.act) : t('rxp.np')}</span><span className="fw6" title={ttl}>{r.p ? pName(r.p, lang) : ttl}</span>{r.p ? <span className="rxp-sub">{t('rx.cat.' + r.p.cat)} · {r.p.code}</span> : null}</div></div>
      <div className="rxp-v">{r.amt == null ? <><span className="fw6">Rp -</span><span className="rxp-na">{t('rx.amtNa')}</span></> : <><span className="fw6">{rpv(r.amt, lang)}</span><span>{t('rxp.amt')}</span></>}</div>
      <div className="rxp-s">{r.score == null ? <Badge label={t('rx.scoreNa')} intent={badgeFor('fixed', 'rx.scoreNa').intent} domain={'fixed'} value={'rx.scoreNa'} noIcon /> : <><Stars n={r.stars} sm /><span className="rxp-sc">{r.score}<small>/100</small></span></>}<Badge label={fill(t('rxp.cf'), { c: t('rx.cf.' + r.conf) })} intent={badgeFor('confidence', r.conf).intent} domain={'confidence'} value={r.conf} noIcon /></div>
      <ul className="rxp-l">
        {li('check', ev[1] || ev[0], '', 'a')}
        {es ? li('check', <span className="fw6">{es}</span>, '', 'b') : null}
        {li('check', `${t('rx.l.hz')}: ${rxHorizon(r, data.opps, lang)}`, '', 'c')}
        {fail ? li('close', fill(t('rxp.fail'), { n: fail }), 'bad', 'd') : warn ? li('priority_high', fill(t('rxp.warn'), { n: warn }), 'warn', 'd') : li('check', t('rxp.ok'), '', 'd')}
      </ul>
      <div className="rxp-f"><RxSelBtn r={r} o={o} size="md" sel={sel} perms={perms} onSelect={onSelect} /><Button label={t('rx.more')} type="transparent" intent="neutral" size="sm" cls="rxp-more" aria={fill(t('rx.moreA'), { t: ttl })} onClick={() => onOpen?.(r.id)} /></div>
    </article>);
}
export interface RxListProps {
  o: Opportunity; R: RxResult; data: RxData; sel?: RxSel; dec?: RxDecision; rxErr: string; showX: boolean; perms: RxPerms; flags: { noscore: boolean; norate: boolean; noheld: boolean; riskexp: boolean };
  onSelect?: (id: string) => void; onOpen?: (id: string) => void; onCompare?: () => void; onShowX?: () => void; onNone?: () => void; onSchedule?: () => void; onCap?: () => void; onHeal?: (scId: string) => void;
}
/** The recommendation tab body (prototype rxListCard). */
export function RxListCard(p: RxListProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { o, R, dec, perms, flags: f } = p, x = R.x;
  const ttl = (r: Rec) => rxTitle(r, p.data.opps, p.data.catalog, lang);
  const al = (<>
    {dec ? (() => {
      const txt = fill(t('rx.dec.rec'), { r: t('rx.nr.' + dec.reason), by: dec.by, d: dfmt(dec.at, lang) }) + (dec.note ? ' ' + dec.note : '') + (dec.fu ? ' ' + fill(t('rx.dec.fu'), { d: dfmt(dec.fu, lang) }) : '');
      return dec.reason === 'declined' ? <Alert intent="warning" text={txt} /> : <p className="mut">{txt}</p>; // a declined recommendation is a warning, the other decisions are information
    })() : null}
    {p.rxErr ? <Alert intent="danger" text={t('rx.err.' + p.rxErr)} extra={p.rxErr === 'stale' ? <Button label={t('rx.refreshBal')} type="transparent" intent="neutral" size="sm" onClick={() => p.onHeal?.('rc-stale')} /> : ''} /> : null}
    {x.offName ? <Alert intent="warning" text={fill(t('rx.al.unavail'), { p: x.offName })} /> : null}
    {x.over ? (x.cap
      ? <p className="mut">{fill(t('rx.al.capped'), { b: idr(x.base, lang), a: idr(x.avail, lang) })}</p>
      : <Alert intent="danger" text={fill(t('rx.al.over'), { b: idr(x.base, lang), a: idr(x.avail, lang) })} extra={<Button label={t('rx.recalc')} type="transparent" intent="neutral" size="sm" onClick={p.onCap} />} />) : null}
    {f.noscore ? <Alert intent="warning" text={t('rx.al.noscore')} extra={<AlertAction k="state.retry" onClick={() => p.onHeal?.('rc-noscore')} />} /> : null}
    {f.norate ? <Alert intent="warning" text={t('rx.al.norate')} extra={<AlertAction k="det.refresh" onClick={() => p.onHeal?.('rc-norate')} />} /> : null}
    {f.noheld ? <Alert intent="warning" text={fill(t(R.all.some((r) => r.hold) ? 'rx.al.noheld' : 'rx.al.noheld0'), { p: o.product })} /> : null}
    {x.rpExp ? <Alert intent="warning" text={fill(t('rx.al.rp'), { d: dfmt(f.riskexp ? dAdd(-3) : x.k.valid, lang) })} /> : null}
  </>);
  const exList = () => (
    <ul className="cl">{R.excluded.map((r) => <li key={r.id} className="f"><Icon name="highlight_off" /><span><span className="fw6">{ttl(r)}</span>{r.p ? <> <span className="mut">· {r.p.code}</span></> : null} — {r.chk.filter((z) => z.st === 'fail').map((z) => fill(t('rx.ck.' + z.k + '.fail'), z.v)).join('; ')}</span></li>)}</ul>);
  if (!R.ranked.length) {
    return <PlainSection title={t('rx.title')} body={<>{al}<EmptyState size="md" icon="rule" title={t('rx.noneT')} desc={t('rx.noneD')} />
      {R.excluded.length ? <div className="sec"><GroupTitle text={t('rx.s.excluded')} />{exList()}</div> : null}
      {perms.select ? <div className="rw"><Button label={t('rx.recNone')} type="outlined" intent="neutral" disabled={!perms.canTakeOpp || !perms.canSelect} onClick={p.onNone} />{perms.take ? <Button label={t('rx.schedule')} type="transparent" disabled={!perms.canTakeOpp || !perms.canTake} onClick={p.onSchedule} /> : null}</div> : null}</>} />;
  }
  const alts = R.ranked;
  return (
    <PlainSection title={t('rx.title')} n={R.ranked.length} desc={t('rx.note')} actions={<Button label={fill(t('rx.compare'), { n: R.ranked.length })} icon="compare_arrows" type="outlined" intent="neutral" size="sm" disabled={R.ranked.length < 2} onClick={p.onCompare} />}
      body={<>{al}
        <div className="rxps" role="list">{alts.map((r, i) => <div role="listitem" key={r.id}><RxPlan r={r} o={o} x={x} lead={i === 0} data={p.data} sel={p.sel} perms={perms} onSelect={p.onSelect} onOpen={p.onOpen} /></div>)}</div>
        {R.excluded.length ? <div className="rxx"><Button label={t(p.showX ? 'rx.hideXL' : 'rx.showXL')} count={R.excluded.length} zero icon={p.showX ? 'expand_less' : 'expand_more'} type="transparent" intent="neutral" size="sm" onClick={p.onShowX} />{p.showX ? exList() : null}</div> : null}
        {perms.select && !p.sel ? <div className="rxnone"><span className="mut">{t('od.noneQ')}</span><Button label={t('rx.recNone')} type="outlined" intent="neutral" size="sm" disabled={!perms.canTakeOpp || !perms.canSelect} onClick={p.onNone} /></div> : null}</>} />);
}

function ScoreTable({ r }: { r: Rec }) {
  const { t } = usePrefs();
  if (r.score == null) return <Alert intent="warning" text={t('rx.noscore')} />;
  const W = r.W;
  return (
    <>
      {r.srW ? <div className="rxi-tg"><SrBadge size="md" /><span className="mut">{fill(t('rx.scoreRule'), { r: r.srRule })}</span></div> : null}
      <div className="tw t-sm"><table style={{ minWidth: '560px' }}>
        <thead><tr><th>{t('rx.th.f')}</th><th className="num">{t('rx.th.w')}</th><th className="num">{t('rx.th.v')}</th><th className="num">{t('rx.th.c')}</th><th>{t('rx.th.r')}</th></tr></thead>
        <tbody>
          {RX_F.map((k) => <tr key={k}><td>{t('rx.f.' + k)}</td><td className="num">{W[k]}%</td><td className="num">{r.F[k].v}</td><td className="num">{(W[k] * r.F[k].v / 100).toFixed(1)}</td><td style={{ whiteSpace: 'normal', minWidth: '220px' }}>{r.F[k].r.map((z) => t('rx.fr.' + z)).join(' ')}{r.F[k].hist ? ' ' + fill(t('rx.fr.oc.hist'), { x: r.F[k].hist!.c, y: r.F[k].hist!.n }) : ''}</td></tr>)}
          <tr><td><span className="fw6">{t('rx.th.tot')}</span></td><td className="num">100%</td><td></td><td className="num"><span className="fw6">{r.score}</span></td><td></td></tr>
        </tbody></table></div>
    </>);
}
function Tags({ r, lead, prov }: { r: Rec; lead: boolean; prov: boolean }) {
  const { t, prefs } = usePrefs();
  return <div className="rxi-tg">{lead ? <Badge label={t('rx.top')} intent={badgeFor('fixed', 'rx.top').intent} domain={'fixed'} value={'rx.top'} noIcon /> : null}<Badge label={t('rx.a.' + r.act)} intent={badgeFor('rxAction', r.act).intent} domain={'rxAction'} value={r.act} noIcon />{r.p ? <span className="mut">{pName(r.p, prefs.lang)} · {prov ? t('rx.cat.' + r.p.cat) + ' · ' : ''}{r.p.code}</span> : null}</div>;
}
function ScoreRow({ r }: { r: Rec }) {
  const { t } = usePrefs();
  return <div className="rxi-sc">{r.score == null ? <Badge label={t('rx.scoreNa')} intent={badgeFor('fixed', 'rx.scoreNa').intent} domain={'fixed'} value={'rx.scoreNa'} noIcon /> : <><Stars n={r.stars} sm /><span className="mut">{fill(t('rx.scoreN'), { n: r.score })}</span></>}<Badge label={fill(t('rx.conf'), { c: t('rx.cf.' + r.conf) })} intent={badgeFor('confidence', r.conf).intent} domain={'confidence'} value={r.conf} noIcon />{r.needsVer ? <Badge label={t('rx.needsVer')} intent={badgeFor('fixed', 'rx.needsVer').intent} domain={'fixed'} value={'rx.needsVer'} noIcon /> : null}{r.srW ? <SrBadge /> : null}</div>;
}
function Facts({ r, extra, data }: { r: Rec; extra?: [string, ReactNode][]; data: RxData }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const rows: [string, ReactNode][] = [[t('rx.l.amount'), r.amt == null ? t('rx.amtNa') : <span className="fw6">{rpv(r.amt, lang)}</span>], [t('rx.k.est'), estShort(r, lang) || '—'], [t('rx.l.hz'), rxHorizon(r, data.opps, lang)], ...(extra || [])];
  return <>{rows.map(([l, v], i) => <DetailItem key={i} label={l}>{v}</DetailItem>)}</>;
}
export interface RxDetailProps { o: Opportunity; R: RxResult; id: string; tab: string; data: RxData; sel?: RxSel; perms: RxPerms; onTab: (v: string) => void; onClose: () => void; onSelect?: (id: string) => void }
/** Recommendation detail drawer (prototype rxDetailDrawer). */
export function RxDetailDrawer({ o, R, id, tab, data, sel, perms, onTab, onClose, onSelect }: RxDetailProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, x = R.x, r = R.all.find((z) => z.id === id) || R.ranked.find((z) => z.id === id);
  const closeBtn = <Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} />;
  if (!r || !R.ranked.some((z) => z.id === id)) return <Drawer title={t('rx.d.title')} size="md" onClose={onClose} footer={closeBtn}><EmptyState size="md" icon="remove_shopping_cart" title={t('rx.d.goneT')} desc={t('rx.d.goneD')} /></Drawer>;
  const miss = r.chk.filter((z) => z.st === 'warn');
  const ttl = rxTitle(r, data.opps, data.catalog, lang);
  const est = r.est.ok ? <>{estText(r.est, r, lang)} <Prov k="est" /></> : estText(r.est, r, lang);
  const items = [['sum', t('rx.d.sum')], ['elig', t('rx.d.elig'), ...(miss.length ? [miss.length] : [])], ['evid', t('rx.d.evid')], ['score', t('rx.d.score')]] as unknown as readonly (readonly [string, string])[];
  const body = tab === 'elig' ? <><div className="rxd-s"><GroupTitle text={t('rx.s.checks')} /><CkList list={r.chk} /></div>{miss.length ? <div className="rxd-s"><GroupTitle text={t('rx.s.missing')} /><CkList list={miss} /></div> : null}</>
    : tab === 'evid' ? <><div className="rxd-s"><GroupTitle text={t('rx.s.evid')} /><Bul items={rxEvidence(r, x, lang)} /></div><div className="rxd-s"><GroupTitle text={t('rx.s.risks')} /><Bul items={rxRisks(r, lang)} /></div></>
    : tab === 'score' ? <div className="rxd-s"><GroupTitle text={t('rx.s.score')} /><p>{rxWhy(r, lang)}</p><ScoreTable r={r} /></div>
    : <div className="rxd-s rxg"><DetailRow label={t('rx.l.action')}>{t('rx.a.' + r.act)}</DetailRow><DetailRow label={t('rx.l.amount')}>{r.amt == null ? t('rx.amtNa') : <span className="fw6">{rpv(r.amt, lang)}</span>}</DetailRow><DetailRow label={t('rx.l.basis')}>{rxBasis(r, x, lang)}</DetailRow>
      {r.rc ? <DetailRow label={t('rc.t')}>{fill(t('rc.fromV'), { rule: r.rc.rule + ' · ' + r.rc.name, ver: r.rc.ver })}</DetailRow> : null}{r.rc && r.tp ? <DetailRow label={t('rc.tp')}>{r.tp}</DetailRow> : null}
      <DetailRow label={t('rx.l.cust')}>{t('rx.c.' + (r.p ? r.p.cat : r.act))}</DetailRow><DetailRow label={t('rx.l.biz')}>{bizText(r, lang)}</DetailRow><DetailRow label={t('rx.l.est')}>{est}</DetailRow><DetailRow label={t('rx.l.eng')}>{t('rx.eo')}</DetailRow><DetailRow label={t('rx.l.liq')}>{rxLiq(r, lang)}</DetailRow></div>;
  return (
    <Drawer title={t('rx.d.title')} size="md" cls="rxd" onClose={onClose} footer={<>{closeBtn}<RxSelBtn r={r} o={o} size="md" sel={sel} perms={perms} onSelect={onSelect} /></>}>
      <div className="rxd-h"><span className={`rk${r.rank === 1 ? ' lead' : ''}`}>#{r.rank}</span><h3>{ttl}</h3><Tags r={r} lead={r.rank === 1} prov /><ScoreRow r={r} /></div>
      <div className="rxd-k"><Facts r={r} data={data} extra={[[t('rx.k.liq'), rxLiq(r, lang)]]} /></div>
      <DrawerTabs items={items} active={tab} size="md" onChange={onTab} />
      <div className="rxd-b" role="tabpanel">{body}</div>
    </Drawer>);
}
export interface RxCompareProps { o: Opportunity; R: RxResult; sel?: RxSel; ids: ReadonlySet<string>; data: RxData; perms: RxPerms; onToggle: (id: string) => void; onClose: () => void; onSelect?: (id: string) => void; onNone?: () => void; onSelectPlan?: () => void }
/** Compare / plan drawer (prototype rxCmpDrawer). */
export function RxCompareDrawer({ o, R, sel, ids, data, perms, onToggle, onClose, onSelect, onNone, onSelectPlan }: RxCompareProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, x = R.x, L = R.ranked, amtR = L.filter((r) => r.amt != null), tot = L.filter((r) => ids.has(r.id)).reduce((n, r) => n + (r.amt || 0), 0), overT = tot > x.avail + 1e-9;
  const ttl = (r: Rec) => rxTitle(r, data.opps, data.catalog, lang);
  const col = (f: (r: Rec) => ReactNode) => L.map((r) => <td key={r.id} style={{ whiteSpace: 'normal', minWidth: '200px', verticalAlign: 'top' }}>{f(r)}</td>);
  let ri = 0;
  const row = (l: string, f: (r: Rec) => ReactNode) => <tr key={ri++}><th style={{ minWidth: '140px', verticalAlign: 'top' }}>{l}</th>{col(f)}</tr>;
  const ckS = (r: Rec) => { const w = r.chk.filter((z) => z.st === 'warn').length; return w ? <Badge label={fill(t('rx.cmp.warnN'), { n: w })} intent={badgeFor('fixed', 'rx.cmp.warnN').intent} domain={'fixed'} value={'rx.cmp.warnN'} noIcon /> : <Badge label={t('rx.cmp.allPass')} intent={badgeFor('fixed', 'rx.cmp.allPass').intent} domain={'fixed'} value={'rx.cmp.allPass'} noIcon />; };
  const rows: ReactNode[] = [
    row(t('rx.cmp.rating'), (r) => r.score == null ? <Badge label={t('rx.scoreNa')} intent={badgeFor('fixed', 'rx.scoreNa').intent} domain={'fixed'} value={'rx.scoreNa'} noIcon /> : <><Stars n={r.stars} sm /> <span className="mut">{fill(t('rx.scoreN'), { n: r.score })}</span></>),
    row(t('rx.l.action'), (r) => t('rx.a.' + r.act)),
    row(t('rx.l.product'), (r) => r.p ? <>{pName(r.p, lang)}<div className="mut">{r.p.code}</div></> : '—'),
    row(t('rx.l.amount'), (r) => r.amt == null ? t('rx.amtNa') : rpv(r.amt, lang)),
    row(t('rx.l.cust'), (r) => t('rx.c.' + (r.p ? r.p.cat : r.act))),
    row(t('rx.l.est'), (r) => r.est.ok ? estText(r.est, r, lang) : estShort(r, lang) || t('rx.e.' + r.est.kind)),
    row(t('rx.l.hz'), (r) => rxHorizon(r, data.opps, lang)),
    row(t('rx.cmp.suit'), ckS),
    row(t('rx.l.liq'), (r) => rxLiq(r, lang)),
    row(t('rx.cmp.risks'), (r) => rxRisks(r, lang).slice(0, 2).join(' ')),
    row(t('rx.cmp.conf'), (r) => <Badge label={t('rx.cf.' + r.conf)} intent={badgeFor('confidence', r.conf).intent} domain={'confidence'} value={r.conf} noIcon />),
    row(t('rx.cmp.why'), (r) => rxWhy(r, lang)),
    row(t('rx.cmp.plan'), (r) => r.amt != null && r.p ? <label className="chk"><input type="checkbox" checked={ids.has(r.id)} onChange={() => onToggle(r.id)} />{t('rx.cmp.include')}</label> : <span className="mut">{t('rx.cmp.noamt')}</span>),
    ...(perms.select ? [row('', (r) => <RxSelBtn r={r} o={o} size="sm" sel={sel} perms={perms} onSelect={onSelect} />)] : []),
  ];
  const plan = amtR.length ? (
    <div className="pv box"><span className="fw6">{t('rx.cmp.planT')}</span><DetailRow label={t('rx.cmp.avail')}>{idr(x.avail, lang)} <Prov k={x.verified ? 'ver' : 'der'} /></DetailRow><DetailRow label={t('rx.cmp.total')}><span className="fw6">{rpv(tot, lang)}</span></DetailRow><DetailRow label={t('rx.cmp.rest')}>{rpv(Math.max(0, x.avail - tot), lang)}</DetailRow>
      {overT ? <Alert intent="danger" text={fill(t('rx.cmp.over'), { t: rpv(tot, lang), a: idr(x.avail, lang) })} /> : null}</div>) : null;
  return (
    <Drawer title={t('rx.cmp.title')} size="xl" onClose={onClose}
      footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} />
        <div className="rw">{perms.select ? <Button label={t('rx.recNone')} type="outlined" intent="neutral" disabled={!perms.canTakeOpp || !perms.canSelect} onClick={onNone} /> : null}
          {perms.select ? <Button label={t('rx.cmp.selPlanL')} count={ids.size} zero icon="playlist_add_check" disabled={ids.size < 2 || overT || !perms.canTakeOpp || !perms.canSelect} onClick={onSelectPlan} /> : null}</div></>}>
      <p className="mut">{fill(t(x.verified ? 'rx.cmp.modeV' : 'rx.cmp.modeD'), { a: idr(x.avail, lang) })}</p><p className="mut">{t('rx.note')}</p>
      <div className="tw t-sm"><table style={{ minWidth: `${180 + L.length * 210}px` }}><thead><tr><th></th>{L.map((r) => <th key={r.id} style={{ verticalAlign: 'top', whiteSpace: 'normal' }}>#{r.rank} {ttl(r)}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>
      {plan}
    </Drawer>);
}
function Fld({ label, err, children }: { label: string; err: string; children: ReactNode }) {
  const { t } = usePrefs();
  return <div className="sec"><span className="fw6"><FieldLabel label={label} req /></span>{children}{err ? <span className="hlp">{fill(t(err), { n: 0 })}</span> : null}</div>;
}
export interface RxNoProps { o: Opportunity; customer: Customer | undefined; N: NoRecForm; canSelect: boolean; onChange: (p: Partial<NoRecForm>) => void; onClose: () => void; onSave: () => void }
/** "No recommendation" decision drawer (prototype rxNoDrawer). */
export function RxNoDrawer({ o, customer, N, canSelect, onChange, onClose, onSave }: RxNoProps) {
  const { t, prefs } = usePrefs(), E = noRecErrors(N);
  return (
    <Drawer title={t('rx.no.title')} size="sm" onClose={onClose} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('rx.no.save')} disabled={!canSelect} onClick={onSave} /></>}>
      <p className="mut">{customer ? <CustomerName name={customer.name} id={customer.id} /> : null} · {oTitle(o, prefs.lang)}</p><Alert intent="info" text={t('rx.no.hint')} />
      <Fld label={t('rx.no.reason')} err={E.reason}><Select opts={[['', t('brf.sel')], ...RX_NR.map((k) => [k, t('rx.nr.' + k)] as const)]} val={N.reason} size="md" aria={t('rx.no.reason')} onChange={(v) => onChange({ reason: v })} /></Fld>
      {N.reason ? <p className="mut">{t('rx.nre.' + N.reason)}</p> : null}
      {N.reason === 'later' ? <DateField id="rxn-fu" req label={t('rx.no.fu')} from={N.fu} min={TODAY} err={E.fu ? t(E.fu) : ''} onChange={(f) => onChange({ fu: f })} /> : null}
      <Textarea id="rxn-note" opt label={t('rx.no.note')} val={N.note} max={300} err={E.note} onChange={(v) => onChange({ note: v })} />
    </Drawer>);
}
