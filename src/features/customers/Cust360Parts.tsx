// Customer 360 side panel (prototype c3Right, c3Sec, c3TabLink, OppMini, OppMiniList). Markup equals the prototype (golden: baseline/golden/cust360.json).
import { DotText } from '../../design-system/components/DotText';
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';

import { Button } from '../../design-system/components/Button';
import { StBadge } from '../../design-system/components/DomainBadges';
import { ErrorState, RetryButton } from '../../design-system/components/States';
import { c3Opps, trend, type C360Flags } from '../../domain/cust360.ts';
import { dAdd } from '../../domain/data/dates.ts';
import { dueLabel, idr, oTitle } from '../../domain/data/format.ts';
import { CAT_INT, classesOf, portfolioOf, type PortfolioCtx } from '../../domain/products/portfolio.ts';
import type { Customer, Opportunity, SeedData } from '../../domain/data/types.ts';
import { kyc } from '../../domain/rx/engine.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { ActRow, ViewAll } from './CustPanel';
import { Chip } from '../../design-system/components/Chip';


export function OppMini({ o }: { o: Opportunity }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  return (
    <a className="c3c" href={'#/opportunities/' + o.id}>
      <span className="c3ct"><StBadge st={o.status} size="sm" /><Chip label={String(o.score)} title={t('hr.score')} /></span>
      <span className="fw6">{oTitle(o, lang)}</span>
      <span className="mut"><DotText>{t('c3.due')} {dueLabel(o.due, lang)} · {t('ch.' + o.ch)}</DotText></span>
    </a>);
}
export function OppMiniList({ list, empty }: { list: readonly Opportunity[]; empty: string }) {
  return list.length ? <div className="c3list">{list.map((o) => <OppMini key={o.id} o={o} />)}</div> : <p className="mut">{empty}</p>;
}
export function C3Sec({ title, n, link, children }: { title: string; n?: number | null; link?: ReactNode; children?: ReactNode }) {
  return <section className="c3s"><div className="c3sh"><h3>{title}</h3>{n != null ? <Chip label={String(n)} /> : null}<span style={{ flex: 1 }}></span>{link}</div>{children}</section>;
}
export const C3TabLink = ({ label, onClick }: { label: string; onClick?: () => void }) => <Button label={label} type="link" size="sm" iconRight="chevron_right" onClick={onClick} />;

export interface C3RightProps { c: Customer; data: SeedData; reqs?: PortfolioCtx['reqs']; flags: C360Flags; actView: boolean; onTab?: (v: string) => void; onSideRetry?: () => void }
export function C3Right({ c, data, reqs = [], flags, actView, onTab, onSideRetry }: C3RightProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  if (flags.side) return <aside className="c3r card"><div className="c3s"><ErrorState size="sm" title={t('c3.sideErr')} desc={t('c3.sideErrD')} cta={<RetryButton onClick={onSideRetry} />} /></div></aside>;
  const ch = trend(c, data.CUS, data.OPPS).ch30, h = classesOf(portfolioOf(c, { opps: data.OPPS, reqs })).sort((a, b) => b.value - a.value);   // DA-02: the same categories as the Portfolio tab
  const nm = (k: string) => t('pd.cat.' + k), share = (v: number) => Math.round(v / (c.aum * 1e9) * 100);
  const pf = flags.pfdown || flags.pfEmpty
    ? <p className="mut">{t('pf.empty')}</p>
    : <>
      <div className="c3aum"><span className="fw6">{idr(c.aum, lang)}</span><span className={`c3chg ${ch <= -5 ? 'dn' : ch >= 5 ? 'up' : ''}`}><DotText>{(ch > 0 ? '+' : '') + ch}% · 30d</DotText></span></div>
      <div className="c3bar" role="img" aria-label={h.map((x) => nm(x.cat) + ' ' + share(x.value) + '%').join(', ')}>{h.map((x) => <i key={x.cat} className={`i-${CAT_INT[x.cat]}`} style={{ flex: x.value }} />)}</div>
      <div className="c3leg">{h.map((x) => <span key={x.cat}><i className={`i-${CAT_INT[x.cat]}`} />{nm(x.cat)}<span className="fw6">{share(x.value)}%</span></span>)}</div>
    </>;
  const A = c3Opps(c, data.OPPS, flags);
  const idx = data.OPPS.map((o, i) => (o.cid === c.id ? i : -1)).filter((i) => i >= 0);
  const acts = flags.c3noact ? [] : data.ACTS.filter((a) => idx.includes(a.oi) && a.state !== 'done').sort((x, y) => (x.due + x.at).localeCompare(y.due + y.at));
  const k = kyc(data.CUS.indexOf(c));
  return (
    <aside className="c3r card" aria-label={t('c3.right')}>
      <C3Sec title={t('c3.pf')} link={<C3TabLink label={t('tbl.view')} onClick={() => onTab?.('portfolio')} />}>{pf}</C3Sec>
      <C3Sec title={t('ov.opps')} n={A.length} link={A.length > 1 ? <C3TabLink label={t('home.viewAll')} onClick={() => onTab?.('signals')} /> : ''}><OppMiniList list={A} empty={t('ov.noOppD')} /></C3Sec>
      <C3Sec title={t('c3.acts')} n={acts.length} link={actView && acts.length ? <ViewAll href="#/activities" /> : ''}>
        {acts.length ? acts.slice(0, 3).map((a) => <ActRow key={a.id} a={a} />) : <p className="mut">{t('c3.noActs')}</p>}
      </C3Sec>
      <p className="mut c3src">{fill(t('c3.asof'), { d: dfmt(flags.stale ? dAdd(-2) : k.asof, lang) })}</p>
    </aside>);
}
