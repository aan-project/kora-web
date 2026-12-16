// Shared building blocks of the Home screens (prototype section "HOME": Mascot, MiniC, Rem*, homeShell, railCard, PrioRow, homeLoading, StateErr ...).
// Markup equals the prototype helpers' output (golden: baseline/golden/home-parts.json); behaviour is passed in as callbacks.
import { dots } from '../../design-system/components/DotText';
import { DotText } from '../../design-system/components/DotText';
import type { MouseEventHandler, ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Chip } from '../../design-system/components/Chip';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { EmptyState, ErrorState, AlertAction, LoadingState, RetryButton } from '../../design-system/components/States';
import { Icon } from '../../design-system/components/Icon';
import { STI_IC, TYI, CHI } from '../../domain/badgeMaps';
import { TODAY, diff } from '../../domain/data/dates.ts';
import { isActive } from '../../domain/data/derive.ts';
import { dueLabel, oReason, oTitle, oWhat } from '../../domain/data/format.ts';
import type { Activity, Opportunity } from '../../domain/data/types.ts';
import { CHINT, calDays, dotOf, greetKey, hm, isNow, tmin, type CalState, type Reminders } from '../../domain/home/schedule.ts';
import { aTitle, cusName } from '../../domain/home/util.ts';
import type { Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { dfmt, localeOf } from '../../lib/dateFormat';
import { MASCOT_SVG } from './mascotSvg';
import { useState } from 'react';
import { ApexChart } from '../../design-system/adapters/ApexChart';
import type { ChartCtor } from '../../design-system/adapters/chartTypes';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { prioTrend, prioTrendOptions } from '../../domain/home/rmHome.ts';
import { cv } from '../../lib/cssVar';
import { UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';

type Click = MouseEventHandler<HTMLElement>;

export const Mascot = () => <div className="mascot" aria-hidden="true" dangerouslySetInnerHTML={{ __html: MASCOT_SVG + '<span class="m-sh"></span>' }} />;
export const MiniC = ({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) => <div className="mini"><div className="mh"><Icon name={icon} /><span className="fw6">{title}</span></div>{children}</div>;
export const MiniBtn = ({ label, onClick, disabled }: { label: string; onClick?: Click; disabled?: boolean }) => <Button label={label} type="outlined" intent="neutral" size="md" disabled={disabled} iconRight="chevron_right" onClick={onClick as never} />;
export const MiniLink = ({ label, href }: { label: string; href: string }) => <LinkButton label={label} href={href} type="outlined" intent="neutral" size="md" iconRight="chevron_right" />;
export const HLink = ({ label, href }: { label: string; href: string }) => <LinkButton label={label} href={href} type="link" size="md" />;
export const HAct = ({ label, onClick }: { label: string; onClick?: Click }) => <Button label={label} type="link" size="md" onClick={onClick as never} />;
export function MiniErr({ onRetry }: { onRetry?: Click }) { const { t } = usePrefs(); return <><span className="mut">{t('hr.dataErr')}</span><RetryButton size="sm" onClick={onRetry as never} /></>; }

export function HPartial({ on, onRetry }: { on: boolean; onRetry?: Click }) { const { t } = usePrefs(); return on ? <Alert intent="warning" text={t('hm.partial')} extra={<AlertAction k="det.refresh" onClick={onRetry as never} />} /> : null; }
export function HStale({ on, lang, onRetry }: { on: boolean; lang: Lang; onRetry?: Click }) {
  const { t } = usePrefs(); if (!on) return null;
  const d = dfmt(new Date(Date.parse(TODAY) - 2 * 864e5).toISOString().slice(0, 10), lang);
  return <Alert intent="warning" text={fill(t('hr.stale'), { d })} extra={<AlertAction k="det.refresh" onClick={onRetry as never} />} />;
}
export function RailErr({ onRetry }: { onRetry?: Click }) {
  const { t } = usePrefs();
  return <section className="card rail" tabIndex={0} aria-label={t('hr.rail')}><div className="cb"><div className="rs"><ErrorState size="sm" icon="error_outline" title={t('hr.railErr')} desc={t('hr.railErrD')} cta={<RetryButton onClick={onRetry as never} />} /></div></div></section>;
}
export const HomeShell = ({ main, rail, railError }: { main: ReactNode; rail: ReactNode; railError?: ReactNode }) => <div className="hmain"><div className="hcol">{main}</div><aside className="hrail">{railError ?? rail}</aside></div>;
const RemInner = ({ ic, ti, sub, chevron = true }: { ic: string; ti: string; sub: string; chevron?: boolean }) => <><span className="ri"><Icon name={ic} /></span><span className="rt"><span className="fw6">{dots(ti)}</span><span>{dots(sub)}</span></span>{chevron ? <Icon name="chevron_right" /> : null}</>;
export const RemB = ({ cls, ic, ti, sub, onClick }: { cls: string; ic: string; ti: string; sub: string; onClick?: Click }) => <button type="button" className={`rem ${cls}`} onClick={onClick as never}><RemInner ic={ic} ti={ti} sub={sub} /></button>;
export const RemA = ({ cls, ic, ti, sub, href }: { cls: string; ic: string; ti: string; sub: string; href: string }) => <a className={`rem ${cls}`} href={href}><RemInner ic={ic} ti={ti} sub={sub} /></a>;
export const RemD = ({ cls, ic, ti, sub }: { cls: string; ic: string; ti: string; sub: string }) => <div className={`rem ${cls}`} style={{ cursor: 'default' }}><RemInner ic={ic} ti={ti} sub={sub} chevron={false} /></div>;

/** The loading Home (rule HM-06): the same shell and the same hero as the real screens (`RoleHeroRich` with `loading`), so a change of the layout of Home changes the skeleton with it; the blocks are the neutral skeleton, never a coloured card. */
export function HomeLoading() {
  const { t } = usePrefs();
  const sk = <Card title={t('state.loading')} body={<LoadingState size="lg" />} />;
  return <HomeShell main={<><RoleHeroRich loading name="" hour={0} tag="" sum={null} cta={null} />{sk}{sk}</>} rail={sk} />;
}
/** Shared error state (prototype StateErr). `onAction` is the Retry (or sign-in again) handler. */
export function StateErr({ code, size = 'lg', back, onAction }: { code: string; size?: string; back?: [string, string]; onAction?: Click }) {
  const { t } = usePrefs();
  const ic = ({ timeout: 'schedule', error: 'error_outline', forbidden: 'lock', session: 'timer_off', unavailable: 'person_off' } as Record<string, string>)[code] || 'error_outline';
  const bk = back || ['#/opportunities', t('err.back')];
  const cta = code === 'session' ? <Button label={t('err.relogin')} onClick={onAction as never} /> : code === 'forbidden' || code === 'unavailable' ? <LinkButton label={bk[1]} href={bk[0]} type="outlined" intent="neutral" /> : <RetryButton onClick={onAction as never} />;
  return <ErrorState size={size} icon={ic} title={t('err.' + code + '.t')} desc={t('err.' + code + '.d')} cta={cta} />;
}
/** `chart` (rule HM-04): the hero of every role is one full-width white card with the greeting, the summary, the button and one chart, no mascot and no cards beside it. */
export function RoleHeroRich({ name, hour, tag, sum, cta, side, chart, date, loading }: { name: string; hour: number; tag: string; sum: ReactNode; cta: ReactNode; side?: ReactNode; chart?: ReactNode; /** the skeleton of the hero with the chart (rule HM-06): the same wrappers, neutral blocks instead of the texts */ loading?: boolean; /** today, written out (rule HM-05): a soft chip above the greeting */ date?: string }) {
  const { t } = usePrefs();
  if (loading) { const sk = (w: string, h = 12) => <div className="sk" style={{ width: w, height: h }} />; return <div className="ph hero hero-one" role="status" aria-label={t('state.loading')}><section className="card hero-chart"><div className="cb"><div className="hero-top"><div className="hero-txt">{sk('160px', 20)}{sk('50%', 28)}{sk('70%')}{sk('40%')}</div>{sk('160px', 40)}</div>{sk('100%', 200)}</div></section></div>; }
  if (chart) return <div className="ph hero hero-one"><section className="card hero-chart"><div className="cb"><div className="hero-top"><div className="hero-txt">{date ? <Chip label={date} icon="event" tone="soft" selected /> : null}<h1>{t(greetKey(hour))}, <UserName name={name} /></h1><p className="tag">{dots(tag)}</p><p>{sum}</p></div>{cta}</div>{chart}</div></section></div>;
  return <div className="ph hero"><section className="hero-card"><Mascot /><div className="hero-txt"><h1>{t(greetKey(hour))}, <UserName name={name} /></h1><p className="tag">{dots(tag)}</p><p>{sum}</p>{cta}</div></section><div className="hero-side">{side}</div></div>;
}

/** The one chart of the hero of every role (rule HM-04): open opportunities by priority per week, with the period switch 4W / 12W / 6M. `opps` are the opportunities of the role's scope (own, team, or every team); `title` names that scope. */
export function HeroPrioChart({ opps, title, lang, failed, onRetry, chartLib }: { opps: readonly Opportunity[]; title: string; lang: Lang; failed?: boolean; onRetry?: MouseEventHandler<HTMLElement>; chartLib?: ChartCtor }) {
  const { t } = usePrefs(), [wk, setWk] = useState('12'), tr = prioTrend(opps, Number(wk));
  return <>
    <div className="hero-chh"><h2>{dots(title)}</h2><SegmentedControl id="hm-period" aria={t('hm.ptA')} size="sm" val={wk} items={[['4', t('hm.pt4')], ['12', t('hm.pt12')], ['26', t('hm.pt26')]]} onChange={setWk} /></div>
    {failed ? <ErrorState size="md" icon="bar_chart" title={t('hm.chartErr')} desc={t('chart.failD')} cta={<RetryButton onClick={onRetry as never} />} />
      : <ApexChart id="hm-prio" build={(b) => prioTrendOptions(b, cv, tr, lang)} dataKey={'p|' + lang + '|' + wk + '|' + tr.series.high.join(',') + '/' + tr.series.medium.join(',') + '/' + tr.series.low.join(',')} lib={chartLib} fallback={<EmptyState size="sm" icon="bar_chart" title={t('chart.na')} desc={t('chart.naD')} />} />}
  </>;
}

export interface PrioRowProps {
  o: Opportunity; lang: Lang; customer: string; opt?: { inCust?: boolean; assign?: boolean; rm?: boolean }; noActHi?: boolean;
  roleTake: boolean; canTake: boolean; roleAssign: boolean; canAssign: boolean; onTake?: Click; onAssign?: Click;
}
export function PrioRow({ o, lang, customer, opt = {}, noActHi, roleTake, canTake, roleAssign, canAssign, onTake, onAssign }: PrioRowProps) {
  const { t } = usePrefs();
  const ty = TYI[o.type] || ['lightbulb', 'brand'], d = diff(o.due), dc = d < 0 ? ' over' : d === 0 ? ' today' : '', tip = oReason(o, lang) + ' · ' + t('home.next') + ' ' + oWhat(o, lang);
  const scoreLbl = t('hr.score') + ' ' + o.score + '/100';
  return (
    <div className="hp"><span className={`hp-ic i-${ty[1]}`} title={t('type.' + o.type)}><Icon name={ty[0]} /></span>
      <a className="hp-m" href={`#/opportunities/${o.id}`} title={tip}>
        <span className="hp-t"><span className="fw6">{opt.inCust ? oTitle(o, lang) : customer}</span><Badge label={t('pri.' + o.pri)} {...badgeProps('priority', o.pri)} /></span>
        <span className="hp-s">{opt.inCust ? oReason(o, lang) : oTitle(o, lang)}</span>
        <span className="hp-meta"><span><Icon name={CHI[o.ch] || 'call'} />{t('ch.' + o.ch)}</span><span className={`hp-due${dc}`}><Icon name="event" />{dueLabel(o.due, lang)}</span>{opt.rm ? <span><Icon name="person_outline" />{o.rm}</span> : null}
          <span className="hp-st"><Icon name={STI_IC[o.status] || 'radio_button_unchecked'} />{t('os.' + o.status)}</span>{noActHi && opt.rm ? <span className="hp-due over"><Icon name="report_problem" />{t('hr.noAct')}</span> : null}</span></a>
      <span className="hp-sc" style={{ ['--ring-v' as string]: o.score }} role="img" aria-label={scoreLbl} title={scoreLbl}><span className="fw6">{o.score}</span></span>
      <span className="hp-x">
        {opt.assign && roleAssign ? <Button icon="person_add" type="transparent" intent="neutral" size="sm" title={t('hr.assign')} aria={t('hr.assign') + ' · ' + customer} disabled={!canAssign} onClick={onAssign as never} /> : null}
        {roleTake && isActive(o) ? <Button icon="bolt" type="soft" intent="brand" size="sm" title={t('nba.cta')} aria={t('nba.cta') + ' · ' + customer} disabled={!canTake} onClick={onTake as never} /> : null}
      </span></div>
  );
}

export interface RailProps {
  cal: CalState; acts: readonly Activity[]; opps: readonly Opportunity[]; customers: readonly { id: string; name: string }[]; now: number; lang: Lang; sup?: boolean;
  rem?: Reminders | null; supRem?: ReactNode; onSel?: (iso: string) => void; onNav?: (v: number) => void; onGo?: (id: string) => void; onRem?: (tab: string) => void;
}
export function CalBlock({ title, cal, acts, lang, onSel, onNav, dotFn }: { title: string; cal: CalState; acts: readonly Activity[]; lang: Lang; onSel?: (iso: string) => void; onNav?: (v: number) => void; dotFn?: (iso: string) => string }) {
  const { t } = usePrefs(), L = localeOf(lang), mt = new Date(Date.UTC(cal.y, cal.m, 1)).toLocaleDateString(L, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <div className="rs"><div className="rs-h"><h2>{dots(title)}</h2></div>
      <div className="cal-n"><Button icon="chevron_left" type="transparent" intent="neutral" size="sm" aria={t('cal.prev')} onClick={() => onNav?.(-1)} /><span className="fw6" style={{ fontWeight: 'calc(500 + var(--fw-shift,0))' }}>{mt}</span><Button icon="chevron_right" type="transparent" intent="neutral" size="sm" aria={t('cal.next')} onClick={() => onNav?.(1)} /></div>
      <div className="cal-g">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={'w' + i} className="cal-w">{new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString(L, { weekday: 'short', timeZone: 'UTC' })}</span>)}
        {calDays(cal).map((d) => { const dot = dotFn ? dotFn(d.iso) : dotOf(acts, d.iso); return <button key={d.iso} type="button" className={`cal-d${d.out ? ' o' : ''}${d.iso === TODAY ? ' today' : ''}${d.iso === cal.sel ? ' is-sel' : ''}`} aria-pressed={d.iso === cal.sel} aria-label={dfmt(d.iso, lang)} onClick={() => onSel?.(d.iso)}>{d.n}{dot ? <i className={`dot ${dot}`} /> : null}</button>; })}
      </div></div>
  );
}
export function RailCard({ cal, acts, opps, customers, now, lang, sup, rem, supRem, onSel, onNav, onGo, onRem }: RailProps) {
  const { t } = usePrefs();
  const items = acts.filter((a) => a.due === cal.sel).sort((x, y) => tmin(x.at) - tmin(y.at));
  const sch = items.length ? items.map((a) => {
    const st = tmin(a.at), done = a.state === 'done', cur = isNow(a, cal.sel, now), o = opps[a.oi];
    return <button key={a.id} type="button" className={`si2 i-${CHINT[a.ch]}`} disabled={done || undefined} onClick={() => onGo?.(a.id)}><span className="tm"><span className="fw6">{hm(st)}</span></span><span className="bd"><span className="fw6">{aTitle(a, lang)}</span><span><DotText>{cusName(customers, o.cid)}{sup ? ' · ' + a.rm : ''} · {t('ch.' + a.ch)}</DotText></span></span><span className="st">{cur ? <Badge label={t('cal.now')} {...badgeProps('fixed', 'cal.now')} /> : done ? <Badge label={t('cal.done')} {...badgeProps('fixed', 'cal.done')} /> : null}</span></button>;
  }) : <EmptyState size="sm" icon="event_available" title={t('cal.none')} desc={t('cal.noneD')} />;
  const schTitle = cal.sel === TODAY ? t(sup ? 'hr.sup.sched' : 'cal.sched') : fill(t('cal.on'), { d: dfmt(cal.sel, lang) });
  const remNode = sup ? supRem : rem && (
    <div className="rs"><div className="rs-h"><h2>{t('rem.title')}</h2></div>
      <div><RemB cls="i-purple" ic="schedule" ti={t('rem.up')} sub={rem.upSub} onClick={() => onRem?.('tasks')} /><RemB cls="i-warning" ic="assignment_late" ti={t('rem.over')} sub={rem.overSub} onClick={() => onRem?.('over')} /><RemB cls="i-success" ic="event_available" ti={t('rem.free')} sub={rem.freeSub} onClick={() => onRem?.('tasks')} /></div>
      <LinkButton label={t('rem.all')} href="#/activities" type="link" size="sm" iconRight="arrow_forward" /></div>
  );
  return (
    <section className="card rail" tabIndex={0} aria-label={t('hr.rail')}><div className="cb">
      <CalBlock title={t(sup ? 'hr.sup.cal' : 'cal.title')} cal={cal} acts={acts} lang={lang} onSel={onSel} onNav={onNav} />
      <div className="rs"><div className="rs-h"><h2>{dots(schTitle)}</h2><LinkButton label={t('cal.view')} href="#/activities" type="link" size="sm" iconRight="arrow_forward" /></div><div className="sch">{sch}</div></div>
      {remNode}
    </div></section>
  );
}

/** Hero without the side cards (prototype roleHero): the role's question and one-line help. */
export function RoleHero({ name, hour, roleKey, extra }: { name: string; hour: number; roleKey: string; extra?: ReactNode }) {
  const { t } = usePrefs();
  return <div className="ph hero" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}><section className="hero-card"><Mascot /><div className="hero-txt"><h1>{t(greetKey(hour))}, <UserName name={name} /></h1><p className="tag">{t('role.' + roleKey + '.q')}</p><p>{t('hh.' + roleKey)}</p>{extra}</div></section></div>;
}

export interface SupRemProps { reminders: { overN: number; overRms: number; hpNo: number }; onGo?: (tab: string) => void; onAn?: () => void }
/** Branch Manager reminders of the rail (prototype supRem). */
export function SupRem({ reminders: R, onGo, onAn }: SupRemProps) {
  const { t } = usePrefs();
  return (
    <div className="rs"><div className="rs-h"><h2>{t('hr.sup.remT')}</h2></div><div>
      <RemB cls="i-warning" ic="assignment_late" ti={t('rem.over')} sub={R.overN ? fill(t('hr.overTeam'), { n: R.overN, r: R.overRms }) : t('rem.overOk')} onClick={() => onGo?.('over')} />
      <RemB cls="i-danger" ic="priority_high" ti={t('hr.hpT')} sub={R.hpNo ? fill(t('hr.hpN'), { n: R.hpNo }) : t('hr.hpNone')} onClick={() => onAn?.()} />
    </div><LinkButton label={t('sh.cta')} href="#/activities" type="link" size="sm" iconRight="arrow_forward" /></div>
  );
}
