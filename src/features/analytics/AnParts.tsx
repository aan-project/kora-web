// Performance building blocks shared by Analytics and Reports (prototype partHtml, trendIc, scoreTable, navLink, perBar, execCard, funnelCard, findList / findCard,
// actList / actCard, perfAlerts). Markup equals the prototype helpers' output; behaviour (navigation, healing a scenario, the criteria toggle) arrives as callbacks.
import { DotText } from '../../design-system/components/DotText';
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, DetailRow, GroupTitle } from '../../design-system/components/Card';
import { IconTile } from '../../design-system/components/Hints';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction, Meter as MeterBar } from '../../design-system/components/States';
import { execText as execTextOf, linkTxt, mainChanges, perfSec, whyTxt, type Part } from '../../domain/analytics/content.ts';
import { PERF_CFG, pAddD } from '../../domain/analytics/period.ts';
import { fmtCh, fmtV, pdOf, perText, type FLink, type Model, type PerfEnv, type Row } from '../../domain/analytics/perf.ts';
import { navOk } from '../../domain/roles/access.ts';
import { scAny } from '../../scenarios/model';
import { fill } from '../../i18n/fill.ts';
import { UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';
import { Chip } from '../../design-system/components/Chip';

export interface PerfActions { onNav(l: FLink): void; onHeal(x: string): void; onCrit(): void }
const tsz = (table: string): string => (['sm', 'md', 'lg'].includes(table) ? table : 'md');

export const Bullets = ({ items }: { items: readonly string[] }) => <ul className="cl">{items.map((s, i) => <li key={i}><Icon name="chevron_right" /><span>{s}</span></li>)}</ul>;

export function PartView({ p }: { p: Part }): ReactNode {
  const { prefs } = usePrefs();
  if (p.t === 'p') return <p className={p.gray ? 'mut' : ''}>{p.b ? <span className="fw6">{p.text}</span> : p.text}</p>;
  if (p.t === 'kv') return <>{p.rows.map((r, i) => <DetailRow key={i} label={String(r[0])}>{String(r[1])}</DetailRow>)}</>;
  if (p.t === 'ul') return <Bullets items={p.items} />;
  if (p.t === 'table') {
    return (
      <div className={`tw t-${tsz(prefs.table)}`}><table style={{ minWidth: Math.min(900, p.head.length * 130) }}>
        <thead><tr>{p.head.map((h, i) => <th key={i} className={i && p.rows.length && typeof p.rows[0]![i] === 'number' ? 'num' : undefined}>{h}</th>)}</tr></thead>
        <tbody>{p.rows.map((r, ri) => <tr key={ri}>{r.map((v, i) => <td key={i} className={typeof v === 'number' ? 'num' : ''} style={{ whiteSpace: 'normal' }}>{v == null ? '' : String(v)}</td>)}</tr>)}</tbody>
      </table></div>);
  }
  const mx = Math.max(1, ...p.items.map((i) => i[1] || 0));
  return <div className="pmbars">{p.items.map((i, k) => <div className="pmb" key={k}><span>{i[0]}</span><MeterBar v={Math.round(((i[1] || 0) / mx) * 100)} /><span className="mut">{i[2]}</span></div>)}</div>;
}

export function TrendIc({ r }: { r: Row }) {
  const { t } = usePrefs();
  if (!r.cmp) return <span className="mut">—</span>;
  const ic = r.cls === 'stable' ? 'trending_flat' : (r.ch as number) > 0 ? 'trending_up' : 'trending_down', c = r.cls === 'better' ? 'success' : r.cls === 'worse' ? 'danger' : 'neutral';
  return <span className={`pmt ${c}`}><Icon name={ic} /><span>{t('pm.c.' + r.cls)}</span></span>;
}

export function ScoreTable({ M, env }: { M: Model; env: PerfEnv }) {
  const { t, prefs } = usePrefs();
  return (
    <div className={`tw t-${tsz(prefs.table)}`}><table style={{ minWidth: 860 }}>
      <thead><tr><th>{t('pm.h.kpi')}</th><th className="num">{t('pm.h.cur')}</th><th className="num">{t('pm.h.prev')}</th><th className="num">{t('pm.h.chg')}</th><th>{t('pm.h.trend')}</th><th>{t('pm.h.def')}</th></tr></thead>
      <tbody>{M.rows.map((r) => (
        <tr key={r.k}>
          <td><span className="fw6">{t('pm.k.' + r.k)}</span>{r.dir === 0 ? <div className="mut">{t('pm.dir.0')}</div> : null}</td>
          <td className="num">{fmtV(env, r, 'cur')}</td><td className="num">{fmtV(env, r, 'prev')}</td><td className="num">{fmtCh(env, r)}</td>
          <td><TrendIc r={r} />{whyTxt(env, r) ? <div className="mut" style={{ whiteSpace: 'normal', maxWidth: 220 }}>{whyTxt(env, r)}</div> : null}</td>
          <td className="mut" style={{ whiteSpace: 'normal', minWidth: 240 }}>{t('pm.d.' + r.k)}</td>
        </tr>))}</tbody>
    </table></div>);
}

export function NavLink({ l, env, onNav, sz = 'sm' }: { l: FLink | null; env: PerfEnv; onNav(l: FLink): void; sz?: string }) {
  const { t } = usePrefs();
  if (!l) return null;
  const tgt = ({ opps: 'opportunities', acts: 'activities', cust: 'customers', an: 'analytics' } as Record<string, string>)[l.to]!;
  if (!navOk(env.role, tgt)) return <span className="mut">{fill(t('pm.linkNo'), { p: t('nav.' + tgt) })}</span>;
  return <Button label={fill(t('pm.open'), { p: linkTxt(env, l) })} icon="arrow_forward" type="link" size={sz} onClick={() => onNav(l)} />;
}

export function PerBar({ M, env }: { M: Model; env: PerfEnv }) {
  const { t } = usePrefs();
  return <div className="pmbar"><Icon name="date_range" /><div className="m"><span className="fw6">{perText(env, M.P)}</span><span className="mut"><DotText>{t('pm.basisV')}{M.P.inc ? ' · ' + t('pm.inc') : ''} · {fill(t('pm.asofV'), { d: M.asof })}</DotText></span></div></div>;
}

export function ExecCard({ M, env, crit, A }: { M: Model; env: PerfEnv; crit: boolean; A: PerfActions }) {
  const { t } = usePrefs(), s = M.st, ch = mainChanges(env, M);
  const cnt = (k: string) => (k === 'better' ? s.up : k === 'worse' ? s.dn : s.stb);
  const body = (
    <>
      <div className="rw"><Badge label={t('pm.st.' + s.st)} {...badgeProps('perfStatus', s.st)} /><span className="mut">{t('pm.basisV')}</span></div><p>{execTextOf(env, M)}</p>
      <div className="rw">{['better', 'worse', 'stable'].map((k) => <Chip key={k} label={fill(t('pm.cnt.' + k), { n: cnt(k) })} />)}<Chip label={fill(t('pm.cnt.nc'), { n: M.rows.filter((r) => !r.scored).length })} /></div>
      {ch.length ? <div className="sec"><GroupTitle text={t('pm.ex.main')} /><Bullets items={ch} /></div> : null}
      <div className="g2">
        <div className="sec"><GroupTitle text={t('pm.ex.find')} />{M.fnd.length ? <Bullets items={M.fnd.slice(0, 3).map((f) => f.title)} /> : <p className="mut">{t('pm.noFind')}</p>}</div>
        <div className="sec"><GroupTitle text={t('pm.ex.next')} />{M.acts.length ? <ul className="cl">{M.acts.slice(0, 3).map((a, i) => <li key={i}><Icon name="chevron_right" /><span>{a.title} <NavLink l={a.link} env={env} onNav={A.onNav} /></span></li>)}</ul> : <p className="mut">{t('pm.noAct')}</p>}</div>
      </div>
      <div><Button label={t(crit ? 'pm.crit.hide' : 'pm.crit.show')} icon={crit ? 'expand_less' : 'expand_more'} type="transparent" intent="neutral" size="sm" onClick={A.onCrit} /></div>
      {crit ? <div className="pv box"><Bullets items={['c1', 'c2', 'c3', 'c4', 'c5'].map((k) => fill(t('pm.crit.' + k), PERF_CFG))} /></div> : null}
    </>);
  return <Card title={t('pm.exec')} body={body} />;
}

export function FunnelCard({ M, env, A }: { M: Model; env: PerfEnv; A: PerfActions }) {
  const { t } = usePrefs(), s = perfSec(env, 'conv', M);
  return (
    <Card title={t('pm.funT')} body={
      <>
        {M.fun.bad ? <Alert intent="danger" text={t('pm.fun.bad')} extra={scAny(env.active, 'stage') ? <AlertAction k="det.refresh" onClick={() => A.onHeal('an-stage')} /> : undefined} /> : null}
        <p className="mut">{t('pm.funQ')}</p>
        {s.parts.filter((p) => !(p.t === 'p' && p.b && p.text === t('pm.fun.bad'))).map((p, i) => <PartView key={i} p={p} />)}
      </>} />);
}

/** prototype findList(M): the findings, or the empty note. */
export function FindList({ M, env, A }: { M: Model; env: PerfEnv; A: PerfActions }) {
  const { t } = usePrefs();
  return M.fnd.length ? <>{M.fnd.map((f, i) => (
    <div className="li" style={{ alignItems: 'flex-start' }} key={i}>
      <IconTile icon={f.conf === 'hyp' ? 'help_outline' : f.conf === 'data' ? 'info' : 'insights'} intent={f.conf === 'hyp' ? 'purple' : f.conf === 'data' ? 'info' : 'brand'} />
      <div className="m"><span className="t">{f.title}</span><span className="mut" style={{ whiteSpace: 'normal' }}>{f.ev}</span><span className="mut"><DotText>{t('pm.h.aff')}: <UserName name={f.aff} /> · {t('pm.h.per')}: {f.per}</DotText></span></div>
      <div className="x" style={{ alignItems: 'flex-end' }}><Badge label={t('pm.cf.' + f.conf)} {...badgeProps('confidence', f.conf)} /><NavLink l={f.link} env={env} onNav={A.onNav} /></div>
    </div>))}</> : <p className="mut">{t('pm.noFind')}</p>;
}
export const FindCard = ({ M, env, A }: { M: Model; env: PerfEnv; A: PerfActions }) => { const { t } = usePrefs(); return <Card title={t('pm.findT')} flush={M.fnd.length > 0} body={<FindList M={M} env={env} A={A} />} />; };

/** prototype actList(M). */
export function ActList({ M, env, A }: { M: Model; env: PerfEnv; A: PerfActions }) {
  const { t } = usePrefs();
  return M.acts.length ? <>{M.acts.map((a, i) => (
    <div className="li" style={{ alignItems: 'flex-start' }} key={i}>
      <IconTile icon="task_alt" intent="success" />
      <div className="m"><span className="t">{a.title}</span><span className="mut" style={{ whiteSpace: 'normal' }}>{t('pm.h.why')}: {a.evid}</span><span className="mut"><DotText>{t('pm.h.owner')}: <UserName name={a.owner} /> · {t('pm.h.eff')}: {a.eff}</DotText></span></div>
      <div className="x" style={{ alignItems: 'flex-end' }}><Badge label={t('pri.' + a.pri)} {...badgeProps('priority', a.pri)} /><NavLink l={a.link} env={env} onNav={A.onNav} /></div>
    </div>))}<p className="mut" style={{ padding: '12px 16px' }}>{t('pm.act.note')}</p></> : <p className="mut">{t('pm.noAct')}</p>;
}
export const ActCard = ({ M, env, A }: { M: Model; env: PerfEnv; A: PerfActions }) => { const { t } = usePrefs(); return <Card title={t('pm.actT')} flush={M.acts.length > 0} body={<ActList M={M} env={env} A={A} />} />; };

export function PerfAlerts({ M, env, A }: { M: Model; env: PerfEnv; A: PerfActions }) {
  const { t } = usePrefs(), pd = pdOf(env);
  return (
    <>
      {M.X.badcmp ? <Alert intent="danger" text={fill(t('pm.al.badcmp'), { a: pd(M.P.cfrom), b: M.P.from ? pd(pAddD(M.P.from, 5)) : '—' })} extra={<Button label={t('pm.useDefault')} type="transparent" intent="neutral" size="sm" onClick={() => A.onHeal('an-cmp')} />} /> : null}
      {M.X.insuff ? <Alert intent="warning" text={t('pm.al.insuff')} extra={<AlertAction k="det.refresh" onClick={() => A.onHeal('an-insuff')} />} /> : null}
      {scAny(env.active, 'stale') ? <Alert intent="warning" text={fill(t('pm.al.stale'), { d: M.asof })} extra={<AlertAction k="det.refresh" onClick={() => A.onHeal('an-stale')} />} /> : null}
      {M.P.inc ? <p className="mut">{fill(t('pm.al.inc'), { n: M.P.days })}</p> : null}
    </>);
}
