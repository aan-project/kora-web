// The execution request on the Opportunity detail (rules XR-01, XR-02, XR-08, XR-09): the steps of the request as a column, its status as a Badge, and the actions of the RM (resend the email, cancel,
// pick the record when several fit). The values of the request (CIF, amount, account) are shown only to the roles that see the opportunity, never to the Administrator.
import { DotText } from '../../design-system/components/DotText';
import { useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { DetailItem, DetailList } from '../../design-system/components/DetailList';
import { Icon } from '../../design-system/components/Icon';
import { HighlightText } from '../../design-system/components/HighlightText';
import { ProductLogo } from '../../design-system/components/ProductLogo';
import { Input } from '../../design-system/components/Field';
import { Wizard } from '../../design-system/components/Wizard';
import { badgeProps } from '../../domain/badgeIcons';
import { EXEC_AMOUNT, amountText, candidatesOf, loadRoutes, summaryParts, summaryProduct, workDaysBetween, xShown, type ExecState, type ExecutionRequest } from '../../domain/execution';
import { productLogo } from '../products/issuerLogo';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { ProductName } from '../shared/UserName';
export interface XrRequestsProps {
  st: ExecState; oppId: string; today: string; canAct: boolean;
  A: { onResend(id: string): void; onCancel(id: string, reason: string): void; onPick(id: string, ref: string): void };
}
function One({ r, st, today, canAct, A }: { r: ExecutionRequest; st: ExecState; today: string; canAct: boolean; A: XrRequestsProps['A'] }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, [ask, setAsk] = useState(false), [why, setWhy] = useState(''), [bad, setBad] = useState(false);
  const sh = xShown(r, today), route = loadRoutes()[r.cat], prod = summaryProduct(r, lang), open = r.status === 'sent' || r.status === 'failed';
  const late = sh === 'overdue' ? workDaysBetween(r.dueAt, today) : 0, within = route.within;
  const sentEv = r.events.find((e) => e.k === 'sent' || e.k === 'resent' || e.k === 'failed'), failEv = [...r.events].reverse().find((e) => e.k === 'failed' || e.k === 'sent' || e.k === 'resent');
  const failed = r.status === 'failed' || (failEv?.k === 'failed' && r.status === 'cancelled' && !r.sentAt);
  const cur = r.status === 'confirmed' ? 4 : r.status === 'cancelled' ? (r.sentAt ? 2 : 1) : failed ? 1 : 2;
  const cands = open && r.status === 'sent' && r.cands > 1 ? candidatesOf(r, st) : [];
  const steps = [
    { label: t('xr.st.agreed'), sub: dfmt(r.agreedAt, lang) + ' · ' + r.rm },
    failed ? { label: t('xr.st.failed'), sub: t('xr.why.' + (failEv?.note || 'gateway')), err: true } : { label: t('xr.st.sent'), sub: r.sentAt ? dfmt(r.sentAt, lang) + ' · ' + route.email : '—' },
    { label: t(sh === 'overdue' ? 'xr.st.overdue' : 'xr.st.waiting'), sub: failed ? '—' : fill(t(sh === 'overdue' ? 'xr.dueLate' : 'xr.due'), { d: dfmt(r.dueAt, lang), n: sh === 'overdue' ? late : within }), err: sh === 'overdue' },
    { label: t('xr.st.confirmed'), sub: r.status === 'confirmed' ? dfmt(r.confirmedAt!, lang) : t('xr.autoSub') },
  ];
  void sentEv;
  const cancel = () => { if (!why.trim()) { setBad(true); return; } A.onCancel(r.id, why.trim()); setAsk(false); setWhy(''); setBad(false); };
  const parts = summaryParts(r, lang), amount = EXEC_AMOUNT[r.cat] ? amountText(r, lang) : '';
  return (
    <Card flush title={fill(t('xr.card'), { id: r.id })} actions={<Badge label={t('xr.s.' + sh)} {...badgeProps('execStatus', sh)} />} body={<>
      <div className="xrt"><Wizard id={'xr-' + r.id} variant="status" detail readOnly steps={steps} cur={cur} aria={t('xr.steps')} /></div>
      {r.status === 'cancelled' || cands.length || (canAct && open && ask) ? <div className="xrx">
        {r.status === 'cancelled' ? <p className="mut">{fill(t('xr.cancelledOn'), { d: dfmt(r.events[r.events.length - 1]!.at, lang), w: r.events[r.events.length - 1]!.note ?? '' })}</p> : null}
        {cands.length ? <div className="sec"><span className="fw6">{t('xr.cands')}</span><p className="mut">{t('xr.candsD')}</p>
          {cands.map((c) => <div className="li" key={c.id}><div className="m"><span className="t fw6">{c.id}</span><span className="mut"><DotText>{c.src} · {dfmt(c.date, lang)}</DotText></span></div>{canAct ? <Button label={t('xr.pick')} type="outlined" intent="neutral" size="sm" onClick={() => A.onPick(r.id, c.id)} /> : null}</div>)}</div> : null}
        {canAct && open && ask ? <div className="sec"><Input id={'xr-why-' + r.id} req label={t('xr.cancelWhy')} val={why} err={bad ? t('v.req') : ''} onChange={(v) => { setWhy(v); setBad(false); }} />
          <div className="rw"><Button label={t('xr.cancelDo')} intent="danger" size="sm" onClick={cancel} /><Button label={t('fnd.cancel')} type="transparent" intent="neutral" size="sm" onClick={() => { setAsk(false); setBad(false); }} /></div></div> : null}
      </div> : null}
      <div className="xrh">
        <div className="xrp"><ProductLogo size="md" name={prod.name} src={prod.issuer ? productLogo(prod.code, prod.issuer) : undefined} /><div><span className="fw6"><ProductName code={prod.code} name={prod.name} /></span><span className="mut">{prod.code}</span></div></div>
        <div className="xrq">
          {parts.order ? <HighlightText label={parts.order[0]} value={parts.order[1]} align="right" size="sm" /> : null}
          {amount ? <HighlightText label={t('xr.f.amount')} value={amount} align="right" size="sm" /> : null}
        </div>
      </div>
      <DetailList layout="rows" className="xrd" aria={t('xr.summary')} style={{ gridTemplateRows: `repeat(${Math.ceil(parts.rows.length / 2)}, auto)` }}>{parts.rows.map(([k, v]) => <DetailItem key={k} label={k}>{v}</DetailItem>)}</DetailList>
      <div className="xrf">
        <p className="mut xrn"><Icon name="info" />{fill(t('xr.sentToTeam'), { team: route.team })}</p>
        {canAct && open ? <div className="rw">
          <Button label={t('xr.resend')} type="outlined" intent="neutral" size="sm" icon="forward_to_inbox" onClick={() => A.onResend(r.id)} />
          <Button label={t('xr.cancel')} type="transparent" intent="danger" size="sm" onClick={() => setAsk((v) => !v)} /></div> : null}
      </div>
    </>} />);
}
export function XrRequests({ st, oppId, today, canAct, A }: XrRequestsProps) {
  const L = st.reqs.filter((r) => r.oppId === oppId).slice().reverse();
  return L.length ? <>{L.map((r) => <One key={r.id} r={r} st={st} today={today} canAct={canAct} A={A} />)}</> : null;
}
