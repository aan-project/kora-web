// The one customer panel used by Opportunity detail and Customer 360 (prototype CustPanel + CustId + QuickActs + custFields + custTabs + c3Field + ActRow + ViewAll).
// Content is fixed: identity · contact quick actions · Profile / KYC & risk tabs · data as-of. Screens only pass state and the contact target.
import { DotText } from '../../design-system/components/DotText';
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { DetailItem } from '../../design-system/components/DetailList';
import { Badge } from '../../design-system/components/Badge';
import { LinkButton } from '../../design-system/components/Button';
import { DetailPanel } from '../../design-system/components/DetailLayout';
import { Icon } from '../../design-system/components/Icon';
import { ErrorState, Meter, RetryButton } from '../../design-system/components/States';
import { Tabs } from '../../design-system/components/Tabs';
import { CHI } from '../../domain/badgeMaps';
import { riskLabel, riskScore } from '../../domain/customers';
import { TODAY, dAdd } from '../../domain/data/dates.ts';
import { aStatus } from '../../domain/data/derive.ts';
import { agoLabel, dueLabel, idr } from '../../domain/data/format.ts';
import type { Activity, Customer, SeedData } from '../../domain/data/types.ts';
import { CHINT } from '../../domain/home/schedule.ts';
import { aTitle } from '../../domain/home/util.ts';
import { engOf, lastEng } from '../../domain/engagement.ts';
import { kyc } from '../../domain/rx/engine.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { initials } from '../../lib/text';
import { UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';

export function ViewAll({ href }: { href: string }) { const { t } = usePrefs(); return <LinkButton label={t('home.viewAll')} href={href} type="link" size="sm" iconRight="chevron_right" />; }

/** Customer identity block. unavail = record not available; partial = segment unavailable. */
export function CustId({ c, data, unavail, partial, link }: { c: Customer; data: SeedData; unavail?: boolean; partial?: boolean; link?: string }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, last = lastEng(c.id, data, lang), dash = '—';
  const lastRow = last ? engOf(c.id, data, lang).find((e) => e.date === last) : undefined;
  return (
    <div className="c3id">
      <div className="c3av">{unavail ? '?' : initials(c.name)}{unavail ? null : <i className={`c3st ${c.status === 'inactive' ? 'off' : ''}`} title={t('cst.' + c.status)} />}</div>
      <h2>{!unavail && link ? <a className="c3nm" href={link}>{c.name}<Icon name="chevron_right" /></a> : unavail ? dash : c.name}</h2>
      <span className="c3sub"><DotText>{c.id} · {unavail || partial ? dash : c.seg}</DotText></span>
      <p className="c3last"><i className={last && !unavail ? '' : 'off'} /><DotText>{unavail ? dash : last ? fill(t('c3.lastN'), { d: agoLabel(last, lang) }) + (lastRow?.ch ? ' · ' + t('ch.' + lastRow.ch) : '') : t('sum.noeng')}</DotText></p>
    </div>
  );
}
/** Call / WhatsApp / Email quick actions. */
export function QuickActs({ id, dis, why, name, onAct }: { id?: string; dis?: boolean; why?: string; name?: string; onAct?: (ch: string, id?: string) => void }) {
  const { t } = usePrefs();
  return (
    <div className="c3qa">
      {([['call', 'phone'], ['chat', 'whatsapp'], ['mail_outline', 'email']] as const).map(([ic, ch]) => {
        const l = t('ch.' + ch);
        return <button key={ch} type="button" className="c3q" data-ch={ch} disabled={!!dis} title={why || l} aria-label={l + (name ? ' · ' + name : '')} onClick={() => onAct?.(ch, id)}><span className="ci"><Icon name={ic} /></span><span>{l}</span></button>;
      })}
    </div>
  );
}
export function CustFields({ c, customers, lt, partial = false, aum = false, source }: { c: Customer; customers: readonly Customer[]; lt: string; partial?: boolean; aum?: boolean; source: boolean }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, k = kyc(customers.indexOf(c)), dash = '—', v = (x: ReactNode) => (partial ? dash : x);
  const notRec = (key: string) => <>{key ? t(key) : ''} <Badge label={t('c3.chk')} {...badgeProps('fixed', 'c3.chk')} /></>;
  if (lt === 'kyc') {
    const rs = riskScore(c, customers);
    return (
      <>
        <DetailItem label={t('det.risk')}>{v(riskLabel(c.risk, lang))}</DetailItem>
        <DetailItem label={t('rk.score')} hint={t('dl.h.riskScore')}>{v(<span className="rw" style={{ flexWrap: 'nowrap' }}>{rs} <Meter v={rs} /></span>)}</DetailItem>
        <DetailItem label={t('rk.assess')}>{v(dfmt(k.assessed, lang))}</DetailItem>
        <DetailItem label={t('rk.valid')}>{v(<>{dfmt(k.valid, lang)}{k.valid < TODAY ? <> <Badge label={t('c3.exp')} {...badgeProps('fixed', 'c3.exp')} /></> : null}</>)}</DetailItem>
        <DetailItem label={t('c3.obj')}>{k.obj ? t('obj.' + k.obj) : notRec('c3.notRec')}</DetailItem>
        <DetailItem label={t('c3.liq')} hint={t('dl.h.liq')}>{k.liq ? t('liq.' + k.liq) : notRec('c3.notRec')}</DetailItem>
        {source ? <DetailItem label={t('ex.f.acct')}>{k.acct}</DetailItem> : null}
      </>
    );
  }
  return (
    <>
      <DetailItem label="ID">{c.id}</DetailItem>
      <DetailItem label={t('det.seg')}>{v(c.seg)}</DetailItem>
      {aum ? <DetailItem label={t('det.aum')} hint={t('dl.h.aum')}>{v(idr(c.aum, lang))}</DetailItem> : null}
      <DetailItem label={t('c360.age')}>{v(c.age)}</DetailItem>
      <DetailItem label={t('c360.since')}>{v(dfmt(c.since, lang))}</DetailItem>
      <DetailItem label={t('c360.tenure')}>{v(fill(t('det.tenv'), { n: c.ten }))}</DetailItem>
      <DetailItem label={t('f.rm')}>{v(c.rm) === c.rm && c.rm ? <UserName name={c.rm} /> : v(c.rm)}</DetailItem>
    </>
  );
}
export interface CustPanelProps {
  c: Customer; data: SeedData; lt: string; onLt?: (v: string) => void; quick: boolean; source: boolean; qDis?: boolean; qWhy?: string; qId?: string; onQuick?: (ch: string, id?: string) => void;
  partial?: boolean; unavail?: boolean; link?: string; stale?: boolean; label?: string; onRetry?: () => void;
}
export function CustPanel(p: CustPanelProps) {
  const { t, prefs } = usePrefs(), { c, data, lt } = p, k = kyc(data.CUS.indexOf(c));
  return (
    <DetailPanel label={p.label || t('c3.left')} head={<CustId c={c} data={data} unavail={p.unavail} partial={p.partial} link={p.link} />}
      quick={p.quick ? <QuickActs id={p.qId} dis={p.qDis || p.unavail} why={p.unavail ? t('det.missing') : p.qWhy} name={p.unavail ? '' : c.name} onAct={p.onQuick} /> : null}
      tabs={<Tabs items={[['profile', t('c3.lt.profile')], ['kyc', t('c3.lt.kyc')]]} active={p.lt} size="md" onChange={p.onLt} />}
      body={p.unavail ? <ErrorState size="sm" icon="person_off" title={t('err.unavailable.t')} desc={t('det.missing')} cta={<RetryButton onClick={p.onRetry} />} /> : <CustFields c={c} customers={data.CUS} lt={lt} partial={p.partial} aum source={p.source} />}
      note={fill(t('c3.asof'), { d: dfmt(p.stale ? dAdd(-2) : k.asof, prefs.lang) })} />
  );
}
/** Activity row (icon by channel, overdue in red). kicker = small label above the title. */
export function ActRow({ a, kicker }: { a: Activity; kicker?: string }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, ov = aStatus(a) === 'overdue';
  return (
    <div className="c3a">
      <span className={`ci i-${ov ? 'danger' : CHINT[a.ch] || 'info'}`}><Icon name={CHI[a.ch]!} /></span>
      <span className="m">{kicker ? <span className="mut">{kicker}</span> : null}<span className="fw6">{aTitle(a, lang)}</span><span className={`mut${ov ? ' dn' : ''}`}><DotText>{dueLabel(a.due, lang)} · {a.at}{kicker ? ' · ' + t('ch.' + a.ch) : ''}</DotText></span></span>
    </div>
  );
}
