// Building blocks of the opportunity detail (prototype odTakeBlock, odOpp, odDecisionBar, rxExplain, rxSummary, SIMPLE_TBL). Markup equals the prototype (golden: baseline/golden/opp-detail.json).
import { DetailSummary } from '../../design-system/components/DetailLayout';
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card, DetailRow, GroupTitle } from '../../design-system/components/Card';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction, ErrorState, Meter, RetryButton } from '../../design-system/components/States';
import { AStBadge, OutBadge, PriBadge, StBadge } from '../../design-system/components/DomainBadges';
import { TYI } from '../../domain/badgeMaps';
import { riskLabel } from '../../domain/customers';
import { dAdd, diff } from '../../domain/data/dates.ts';
import { aStatus } from '../../domain/data/derive.ts';
import { dueLabel, idr, nk, oTitle, pp, rpv } from '../../domain/data/format.ts';
import type { Activity, Opportunity, Outcome } from '../../domain/data/types.ts';
import { aTitle } from '../../domain/home/util.ts';
import { estShort, estText, fl10, rxTitle, type Product, type RxCtx, type RxSel } from '../../domain/rx';
import { srWhy } from '../../domain/rules/eval.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { ActRow, ViewAll } from '../customers/CustPanel';
import { DetailItem } from '../../design-system/components/DetailList';
import { Prov } from '../rx/RxParts';
import { XsSourceBadge } from '../integration/XsBadges';
import { UserName } from '../shared/UserName';
import { badgeFor, badgeProps } from '../../domain/badgeIcons';
import { EntEvidence, entWhyF } from '../rules/EntEvidence';

type Click = () => void;
/** SIMPLE_TBL: compact read-only table card body. */
export function Table({ head, children, tsz, minW = 0 }: { head: ReactNode; children: ReactNode; tsz: string; minW?: number }) {
  return <div className={`tw t-${tsz}`}><table style={{ minWidth: minW + 'px' }}><thead><tr>{head}</tr></thead><tbody>{children}</tbody></table></div>;
}
const Bul = ({ items }: { items: readonly string[] }) => <ul className="cl">{items.map((s, i) => <li key={i}><Icon name="chevron_right" /><span>{s}</span></li>)}</ul>;

/** Marketing roles have no Take Action: the page offers audience / brief entry points instead (prototype mktOppActions; the drawers belong to the marketing milestone). */
export interface MktPerms { segCreate: boolean; canSegCreate: boolean; briefCreate: boolean; canBriefCreate: boolean; roleName: string }
export function MktOppActions({ o: _o, p, onAudience, onBrief }: { o: Opportunity; p: MktPerms; onAudience?: Click; onBrief?: Click }) {
  const { t } = usePrefs();
  const a = p.segCreate || p.briefCreate;
  return a
    ? <><p className="mut">{t('mk.oppNote')}</p><div className="rw">{p.segCreate ? <Button label={t('aud.build')} icon="group_add" type="outlined" intent="neutral" disabled={!p.canSegCreate} onClick={onAudience} /> : null}{p.briefCreate ? <Button label={t('brf.create')} icon="edit_note" disabled={!p.canBriefCreate} onClick={onBrief} /> : null}</div></>
    : <p className="mut">{fill(t('perm.viewOnly'), { r: p.roleName })}</p>;
}
export interface TakeBlockProps { o: Opportunity; sel?: RxSel; roleTake: boolean; canAct: boolean; canTakeIt: boolean; /** a request waits for its confirmation (XR-12): the reason shown is its own */ awaiting?: boolean; mkt: MktPerms; onTake?: Click; onAudience?: Click; onBrief?: Click }
export function TakeBlock({ o, sel, roleTake, canAct, canTakeIt, awaiting, mkt, onTake, onAudience, onBrief }: TakeBlockProps) {
  const { t } = usePrefs(), ok = canTakeIt && canAct;
  if (!roleTake) return <div className="odmk"><MktOppActions o={o} p={mkt} onAudience={onAudience} onBrief={onBrief} /></div>;
  const pend = !!sel && sel.status === 'pending';
  return <><Button label={t('det.take')} icon="bolt" type={pend ? 'outlined' : 'fill'} intent={pend ? 'neutral' : 'brand'} disabled={!ok} onClick={onTake} /><p className="mut c3hint">{t(ok ? 'rx.takeNote' : canAct ? (awaiting ? 'xr.noTake' : 'det.noAct') : 'perm.action')}</p></>;
}
export interface OdOppProps {
  o: Opportunity; st: string; owner: string; acts: readonly Activity[]; opps: readonly Opportunity[]; side: boolean; noact: boolean; actView: boolean; take: ReactNode; onSideRetry?: Click;
}
export function OdOpp({ o, st, owner, acts, opps, side, noact, actView, take, onSideRetry }: OdOppProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, ty = TYI[o.type] || ['lightbulb', 'brand'], d = diff(o.due);
  const oi = opps.indexOf(o), list = noact ? [] : acts.filter((a) => a.oi === oi && a.state !== 'done').sort((x, y) => (x.due + x.at).localeCompare(y.due + y.at)), a = list[0];
  return (
    <DetailSummary label={t('od.right')} icon={ty[0]} intent={ty[1]} iconTitle={t('type.' + o.type)} kicker={<>{o.id} · {t('type.' + o.type)}</>} title={oTitle(o, lang)}
      badges={<><PriBadge pri={o.pri} size="sm" /><StBadge st={st} size="sm" /><span className={`odue${d < 0 ? ' over' : ''}`}><Icon name="event" />{t('c3.due')} {dueLabel(o.due, lang)}</span></>} cta={take}
      facts={<>
        <DetailItem label={t('det.score')}><span className="rw" style={{ flexWrap: 'nowrap' }}>{o.score} <Meter v={o.score} /></span></DetailItem>
        <DetailItem label={t('od.signal')}><Badge label={t('sig.' + o.type)} {...badgeProps('signalType', o.type)} /></DetailItem><DetailItem label={t('od.product')}>{o.product || '—'}</DetailItem><DetailItem label={t('od.chan')}><Badge label={t('ch.' + o.ch)} {...badgeProps('channel', o.ch)} /></DetailItem>
        <DetailItem label={t('det.created')}>{dfmt(o.created, lang)}</DetailItem><DetailItem label={t('det.expiry')}>{dfmt(o.expiry, lang)}</DetailItem><DetailItem label={t('det.rm')}><UserName name={owner} /></DetailItem>
      </>}
      next={side ? <div className="odnx"><Alert intent="danger" text={t('od.sideErr') + ' · ' + t('od.sideErrD')} extra={<AlertAction k="state.retry" onClick={onSideRetry} />} /></div>
        : a ? <div className="odnx"><ActRow a={a} kicker={t('od.next') + (list.length > 1 ? ' · ' + fill(t('od.moreN'), { n: list.length - 1 }) : '')} />{actView ? <ViewAll href="#/activities" /> : null}</div>
        : <div className="odnx none"><Icon name="event_available" /><span className="mut">{t('od.noActs')}</span></div>} />
  );
}
export interface DecisionBarProps {
  o: Opportunity; sel: RxSel; acts: readonly Activity[]; outs: readonly Outcome[]; opps: readonly Opportunity[]; catalog: readonly Product[];
  open: boolean; canTakeIt: boolean; canAct: boolean; canSelect: boolean; actView: boolean; canRxSelect: boolean; onToggle?: Click; onClear?: Click; onContinue?: Click;
}
export function DecisionBar({ o, sel, acts, outs, opps, catalog, open, canTakeIt, canAct, canSelect, actView, canRxSelect, onToggle, onClear, onContinue }: DecisionBarProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, a = sel.actId ? acts.find((z) => z.id === sel.actId) : undefined, out = a && outs.find((z) => z.aid === a.id);
  const ttl = (r: (typeof sel.snap)[number]) => rxTitle(r, opps, catalog, lang);
  const stb = sel.status === 'confirmed' ? <Badge label={t('rx.st.confirmed')} intent={badgeFor('rxSelection', 'confirmed').intent} domain={'rxSelection'} value={'confirmed'} /> : sel.status === 'unavailable' ? <Badge label={t('rx.st.unavail')} intent={badgeFor('rxSelection', 'unavail').intent} domain={'rxSelection'} value={'unavail'} /> : <Badge label={t('rx.st.pending')} intent={badgeFor('rxSelection', 'pending').intent} domain={'rxSelection'} value={'pending'} />;
  const first = sel.snap[0]!, amt = sel.snap.reduce((n, s) => n + (s.amt || 0), 0), ok = canTakeIt && canAct;
  const exp = sel.snap.map((s) => { const e = s.est || ({} as NonNullable<typeof s.est>); return e.ok ? estText(e, s, lang) : estShort(s, lang) || t('rx.e.' + (e.kind || 'eng')); }).join(' ');
  const icon = sel.status === 'confirmed' ? 'task_alt' : sel.status === 'unavailable' ? 'error_outline' : 'pending_actions';
  void o;
  return (
    <div className={`odbar${open ? ' open' : ''}`} role="region" aria-label={t('rx.dec.title')}>
      {open ? (
        <div className="odbar-x">
          {sel.snap.map((s, i) => <DetailRow key={i} label={s.rank ? '#' + s.rank : '—'}>{ttl(s)}{s.amt != null ? <> <span className="mut">· {rpv(s.amt, lang)}</span></> : null}</DetailRow>)}
          <DetailRow label={t('rx.sel.by')}><UserName name={sel.by} /> · {dfmt(sel.at, lang)}</DetailRow>
          {a ? <DetailRow label={t('rx.sel.act')}>{a.id} · <AStBadge st={aStatus(a)} size="sm" /></DetailRow> : null}
          <DetailRow label={t('rx.exp')}>{exp} <Prov k="est" /></DetailRow>
          <DetailRow label={t('rx.act')}>{out ? <><OutBadge k={out.key} size="sm" />{out.amt ? <> <span>{idr(out.amt, lang)}</span></> : null} <span className="mut">· {dfmt(out.date, lang)}</span></> : <span className="mut">{t('rx.act.none')}</span>}</DetailRow>
        </div>) : null}
      <div className="odbar-r">
        <span className="odbar-ic"><Icon name={icon} /></span>
        <div className="m"><span className="odbar-l"><span className="fw6">{t('rx.dec.title')}</span>{stb}{amt ? <span className="mut">{rpv(amt, lang)}</span> : null}{a ? <span className="mut">{a.id}</span> : null}</span>
          <span className="odbar-t">{ttl(first)}{sel.snap.length > 1 ? <> <span className="mut">{fill(t('od.plusN'), { n: sel.snap.length - 1 })}</span></> : null}</span></div>
        <Button icon={open ? 'expand_more' : 'expand_less'} type="transparent" intent="neutral" size="md" aria={t(open ? 'od.barLess' : 'od.barMore')} onClick={onToggle} />
        <div className="odbar-a">
          {sel.status === 'pending' && canSelect ? <><Button label={t('rx.clear')} type="transparent" intent="neutral" size="md" onClick={onClear} /><Button label={t('rx.continue')} icon="arrow_forward" size="md" disabled={!ok || !canRxSelect} onClick={onContinue} /></> : null}
          {a && actView ? <LinkButton label={t('od.viewAct')} href="#/activities" icon="event_note" type="outlined" intent="neutral" /> : null}
        </div>
      </div>
    </div>
  );
}
/** "Created by rule" (rules RN-02, RN-09, RN-14): only for an opportunity the daily run made. The run, then every signal that was merged into it: the rule and its version at the run, its severity and its "Why?" text filled with the real values. */
export function RunSource({ o, canRule }: { o: Opportunity; canRule: boolean }) {
  const { t, prefs } = usePrefs(), src = o.src, lang = prefs.lang;
  if (!src) return null;
  const ruleSig = src.signals.find((g) => g.origin !== 'external');   // the link goes to the first rule; an external signal has no rule page
  return (
    <Card title={t('rn.src.t')} body={<>
      <p className="mut">{t(src.signals.some((g) => g.origin === 'external') ? 'xs.src.d' : 'rn.src.d')}</p>
      <DetailRow label={t('rn.src.runL')}>{dfmt(src.date, lang)} <span className="mut">· {src.run}</span></DetailRow>
      {src.signals.map((g) => g.origin === 'external'
        ? <div className="sec" key={g.id} data-testid={'rn-sig-' + g.rule} data-origin="external">
          <DetailRow label={t('xs.src.ext')}><XsSourceBadge source={g.source ?? ''} refId={g.ref ?? ''} /> <span className="mut">{g.code} · v{g.ver}</span></DetailRow>
          <DetailRow label={t('rn.src.sev')}><PriBadge pri={g.sev} /></DetailRow>
          <DetailRow label={t('rn.src.why')}>{g.why}</DetailRow>
          <p className="mut">{fill(t('xs.src.note'), { s: g.source ?? '' })}</p>
        </div>
        : <div className="sec" key={g.id} data-testid={'rn-sig-' + g.rule}>
        <DetailRow label={t('rn.src.rule')}>{canRule ? <a className="srlk" href={'#/rules/' + g.rule}>{g.name}</a> : g.name} <span className="mut">{g.rule} · v{g.ver}</span></DetailRow>
        <DetailRow label={t('rn.src.sev')}><PriBadge pri={g.sev} /></DetailRow>
        <DetailRow label={t('rn.src.why')}>{srWhy({ why: g.why }, g.ent ? { ...src.F, '~ev': entWhyF(g.ent as never) } : src.F, false, lang)}</DetailRow>
        {g.ent ? <EntEvidence ev={g.ent as never} /> : null}
      </div>)}
      {canRule && ruleSig ? <LinkButton label={t('rn.src.view')} href={'#/rules/' + ruleSig.rule} type="transparent" intent="neutral" size="md" icon="open_in_new" /> : null}
    </>} />);
}
export interface RxTextProps { o: Opportunity; x: RxCtx }
/** "Why this opportunity" card (prototype rxExplain). */
export function RxExplain({ o, x }: RxTextProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, c = x.c, risk = riskLabel(c.risk, lang), P = pp(o, lang);
  const v = { n: c.name, a: idr(o.a, lang), b: o.b, p: o.product, r: risk, e: dfmt(o.expiry, lang), d: dfmt(dAdd(o.b), lang), acct: x.k.acct, lc: dfmt(c.last, lang) };
  const unk = x.missing.length ? x.missing.map((k) => t('rx.ms.' + k)).join('; ') : t('rx.x.noneUnk');
  const sup = [fill(t(nk(o, 'ev.' + o.type + '.1')), P), fill(t(nk(o, 'ev.' + o.type + '.2')), P), fill(t('rx.x.rp'), { r: risk })];
  return (
    <Card title={t('det.why')} body={<>
      <p>{fill(t(nk(o, 'rx.x.' + o.type)), v)}{x.missing.length ? ' ' + t('rx.x.confirm') : ''}</p>
      <DetailRow label={t('rx.x.l.det')}>{fill(t(nk(o, 'rx.d.' + o.type)), v)}</DetailRow><DetailRow label={t('rx.x.l.why')}>{t('rx.m.' + o.type)}</DetailRow><DetailRow label={t('rx.x.l.need')}>{fill(t('rx.n.' + o.type), v)}</DetailRow>
      <DetailRow label={t('rx.x.l.data')}><Bul items={sup} /></DetailRow><DetailRow label={t('rx.x.l.unk')}>{unk}</DetailRow><DetailRow label={t('rx.x.l.now')}>{fill(t(nk(o, 'rx.w.' + o.type)), v)}</DetailRow>
      <p className="mut">{t('rx.x.note')} {t('det.disc')}</p>
    </>} />);
}
export interface RxSummaryProps extends RxTextProps { nosignal: boolean; riskexpFlag: boolean; source: boolean; onRetry?: Click; onHeal?: (flag: string) => void }
/** "Signal summary" card (prototype rxSummary). */
export function RxSummary({ o, x, nosignal, source, onRetry, onHeal }: RxSummaryProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, k = x.k, P = pp(o, lang);
  const tag = (k2: string) => (k2 === 'demo' ? null : <> <Prov k={k2} /></>);   // owner revision 2026-11-09 (PR-06): no demo badge
  const m: Record<string, [string, string, string][]> = {
    investment: [[t('rx.s.idle'), idr(o.a, lang), 'ver'], [t('rx.s.days'), String(o.b), 'der']], maturity: [[t('rx.s.mat'), idr(o.a, lang), 'ver'], [t('rx.s.matd'), dfmt(dAdd(o.b), lang), 'ver']],
    inactivity: [[t('m.days'), String(o.b), 'der'], [t('rx.s.cash'), idr(x.base, lang), 'der']], retention: [[t('m.chg'), '-' + o.b + '%', 'der'], [t('rx.s.hold'), o.product, 'der']],
    campaign: [[t('m.camp'), o.product, 'demo'], [t('rx.s.camp'), dfmt(o.expiry, lang), 'demo']],
  };
  const src = source ? (x.stale ? <>{fill(t('rx.s.srcV'), { a: k.acct, d: dfmt(dAdd(-7), lang) })}{tag('miss')}</> : <>{fill(t('rx.s.srcV'), { a: k.acct, d: dfmt(k.asof, lang) })}{tag('ver')}</>) : <span className="mut">{t('rx.s.srcR')}</span>;
  const ev = nosignal ? <ErrorState size="sm" icon="error_outline" title={t('err.error.t')} desc={t('err.error.d')} cta={<RetryButton onClick={onRetry} />} />
    : <ul className="ev">{[1, 2, 3].map((i) => <li key={i}><Icon name="check_circle" /><span>{fill(t(nk(o, 'ev.' + o.type + '.' + i)), P)}</span></li>)}</ul>;
  return (
    <Card title={t('rx.s.sigT')} body={<>
      {x.stale ? <Alert intent="warning" text={fill(t('rx.al.stale'), { a: idr(x.base, lang), b: idr(fl10(x.base * 0.8), lang), d: dfmt(dAdd(-7), lang) })} extra={<Button label={t('rx.refreshBal')} type="transparent" intent="neutral" size="sm" onClick={() => onHeal?.('rc-stale')} />} /> : null}
      {x.ins ? <Alert intent="warning" text={t('rx.al.insuff')} extra={<AlertAction k="det.refresh" onClick={() => onHeal?.('rc-insuff')} />} /> : null}
      {(m[o.type] || []).map((z, i) => <DetailRow key={i} label={z[0]}>{z[1]}{tag(z[2])}</DetailRow>)}
      {x.over ? <DetailRow label={t('rx.s.avail')}>{idr(x.avail, lang)}{tag('ver')}</DetailRow> : null}
      <DetailRow label={t('rx.s.src')}>{src}</DetailRow>
      <DetailRow label={t('rx.s.sig')}><Badge label={t('sig.' + o.type)} intent={badgeFor('signalType', o.type).intent} domain={'signalType'} value={o.type} /> <span className="mut">{fill(t('rx.s.det'), { d: dfmt(o.created, lang) })}</span></DetailRow>
      <div className="sec"><GroupTitle text={t('det.evid')} />{ev}</div>
      {x.missing.length ? <div className="pv box"><span className="fw6">{t('rx.s.verify')}</span><ul className="cl">{x.missing.map((z) => <li key={z} className="w"><Icon name="warning_amber" /><span>{t('rx.ms.' + z)}</span></li>)}</ul></div> : null}
      <p className="mut">{t('rx.pv.legend')} <Prov k="ver" /> <Prov k="der" /> <Prov k="miss" /></p>
    </>} />);
}
export { aTitle };
