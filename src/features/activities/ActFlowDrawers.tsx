// Reschedule and Activity Outcome drawers (prototype rscDrawer / outDrawer / rxExpBox). Markup equals the prototype (golden: baseline/golden/dialogs.json); state and effects come in as props.
import { DotText } from '../../design-system/components/DotText';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button, LinkButton } from '../../design-system/components/Button';
import { DetailRow } from '../../design-system/components/Card';
import { DrawerSummary } from '../../design-system/components/DrawerSummary';
import { DateField, RichSelect } from '../../design-system/components/Pickers';
import { DEFAULT_TIME, joinDt, splitDt, TIME_OPTS } from '../shared/dateTime';
import { SchedulePanel, startOpts } from '../shared/SchedulePanel';
import { durOf } from '../../domain/schedule/schedule.ts';
import { Badge } from '../../design-system/components/Badge';
import { badgeProps } from '../../domain/badgeIcons';
import { OutBadge, StBadge } from '../../design-system/components/DomainBadges';
import { Drawer } from '../../design-system/components/Drawer';
import { Select } from '../../design-system/components/Controls';
import { Textarea } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction } from '../../design-system/components/States';
import { CHI } from '../../domain/badgeMaps';
import { OUT_FACE, OUT_PICK, OUT_WHY, analytics, outErr, rscErr, whyApplies, type OutForm, type RscForm } from '../../domain/activities';
import { TODAY } from '../../domain/data/dates.ts';
import { rpv } from '../../domain/data/format.ts';
import type { Activity, Customer, Opportunity, Outcome } from '../../domain/data/types.ts';
import { aTitle } from '../../domain/home/util.ts';
import { estShort, estText, rxTitle, type Product, type RxSel } from '../../domain/rx';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { Fld } from '../shared/Fld';
import { XrForm, type XrKit } from './XrFields';
import { CustomerName } from '../shared/UserName';

const nameOf = (cus: readonly Customer[], cid: string) => cus.find((c) => c.id === cid)?.name ?? '';

export interface RescheduleDrawerProps { R: RscForm; acts: readonly Activity[]; opps: readonly Opportunity[]; customers: readonly Customer[]; canManage: boolean; onChange: (p: Partial<RscForm>) => void; onClose: () => void; onSave: () => void }
export function RescheduleDrawer({ R, acts, opps, customers, canManage, onChange, onClose, onSave }: RescheduleDrawerProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, dt = splitDt(R.dt);   // the date and the time are two fields (DS 2.81)
  const as = R.ids.map((id) => acts.find((a) => a.id === id)).filter((a): a is Activity => !!a), e = R.touched ? rscErr(R) : '', one = as.length === 1 ? as[0] : undefined;   // rule SM-03: the day of the RM is shown when one activity is moved
  return (
    <Drawer title={t('rsc.title')} size="sm" onClose={onClose} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={t('rsc.save')} icon="event" disabled={!canManage} onClick={onSave} /></>}>
      {as.length > 1 ? <Alert intent="info" text={t('rsc.hint')} /> : null}
      {R.err ? <Alert intent="danger" text={fill(t('rsc.conflict'), { rm: R.err })} /> : null}
      {as.map((a) => <DrawerSummary key={a.id} icon={CHI[a.ch]!} title={<CustomerName name={nameOf(customers, opps[a.oi]!.cid)} id={opps[a.oi]!.cid} />} sub={aTitle(a, lang)} meta={a.id + ' · ' + dfmt(a.due, lang) + ' · ' + (a.at || '—') + ' · ' + a.rm} badge={<Badge label={t('ch.' + a.ch)} {...badgeProps('channel', a.ch)} />} />)}
      <div className="g2">
        <DateField id="rsc-dt" req label={t('rsc.dt')} from={dt.d} min={TODAY} err={e ? t(e) : ''} onChange={(f) => onChange({ dt: joinDt(f, dt.tm) })} />
        <Select id="rsc-tm" label={t('ff.time')} req opts={one ? startOpts(TIME_OPTS, { date: dt.d, dur: durOf(one.ch, one.dur), rm: one.rm, cid: opps[one.oi]?.cid, acts, opps, ignoreId: one.id }, t) : TIME_OPTS} val={dt.tm} size="md" onChange={(v) => onChange({ dt: joinDt(dt.d, v) })} />
      </div>
      {one ? <SchedulePanel date={dt.d} at={dt.tm} dur={durOf(one.ch, one.dur)} rm={one.rm} cid={opps[one.oi]?.cid} acts={acts} opps={opps} ignoreId={one.id} onPick={(at) => onChange({ dt: joinDt(dt.d, at) })} /> : null}
    </Drawer>);
}

/** The recommendations behind an activity created from a selection (prototype rxExpBox). */
function RxExpBox({ exp, opps, catalog }: { exp: RxSel['snap']; opps: readonly Opportunity[]; catalog: readonly Product[] }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  return (
    <div className="pv box"><span className="fw6 mut">{t('rx.out.exp')}</span>
      {exp.map((s, i) => (
        <DetailRow key={i} label={s.rank ? '#' + s.rank : '—'}>{rxTitle(s, opps, catalog, lang)}{s.amt != null ? <> <span className="mut"><DotText>· {rpv(s.amt, lang)}</DotText></span></> : null}<div className="mut">{s.est && s.est.ok ? estText(s.est, s, lang) : estShort(s, lang) || t('rx.e.' + ((s.est || ({} as { kind?: string })).kind || 'eng'))}</div></DetailRow>))}
      <p className="mut">{t('rx.out.note')}</p></div>);
}

export interface OutcomeDrawerProps {
  O: OutForm; A: Activity; o: Opportunity; customer: Customer; opps: readonly Opportunity[]; acts: readonly Activity[]; outs: readonly Outcome[]; catalog: readonly Product[];
  onChange: (p: Partial<OutForm>) => void; onPick: (outcome: string) => void; onClose: () => void; onConfirm: () => void; onRetry: () => void;
  /** the opportunity has an execution request that is still open: "Customer agreed" cannot be picked again (rule XR-12) */ xrOpen?: boolean;
  /** what the purchase details of "Customer agreed" need (rules XR-03 to XR-05); without it that outcome shows no details */ xr?: XrKit;
}
export function OutcomeDrawer({ O, A, o, customer, opps, acts, outs, catalog, onChange, onPick, onClose, onConfirm, onRetry, xr, xrOpen }: OutcomeDrawerProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  if (O.done) {
    const an = analytics(acts, outs);
    return (
      <Drawer title={t('out.title')} size="md" onClose={onClose} footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} /><LinkButton label={t('out.viewOpp')} href={'#/opportunities/' + o.id} type="fill" /></>}>
        {O.rid ? <div className={`state ${O.rsend === 'failed' ? 'err' : 'ok'} s-md`} role="status"><Icon name={O.rsend === 'failed' ? 'error_outline' : 'check_circle'} /><h3>{t(O.rsend === 'failed' ? 'xr.doneFailT' : 'xr.doneT')}</h3><p className="mut">{fill(t(O.rsend === 'failed' ? 'xr.doneFailD' : 'xr.doneD'), { id: O.rid, st: t('os.' + o.status) })}</p></div>
          : <div className="state ok s-md" role="status"><Icon name="check_circle" /><h3>{t('out.doneT')}</h3><p className="mut">{fill(t('out.doneD'), { st: t('os.' + o.status) })}</p></div>}
        <DetailRow label={t('out.cust')}><CustomerName name={customer.name} id={customer.id} /></DetailRow><DetailRow label={t('out.outcome')}><OutBadge k={A.outcome} size="md" /></DetailRow><DetailRow label={t('det.status')}><StBadge st={o.status} size="md" /></DetailRow>
        <p className="mut">{fill(t('out.an'), { done: an.done, conv: an.conv })}</p>
      </Drawer>);
  }
  const E = outErr(O), sh = O.touched, msg = O.err ? 'ou.err.' + O.err : '';
  return (
    <Drawer title={t('out.title')} size="md" onClose={onClose} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={O.busy ? t('take.saving') : t(O.outcome === 'agreed' ? 'xr.save' : 'out.complete')} disabled={O.busy} onClick={onConfirm} /></>}>
      {msg ? <Alert intent="danger" text={t(msg)} extra={O.err === 'save' ? <AlertAction k="state.retry" onClick={onRetry} /> : ''} /> : null}
      {A.exp ? <RxExpBox exp={A.exp as RxSel['snap']} opps={opps} catalog={catalog} /> : null}
      <DrawerSummary icon={CHI[A.ch]!} title={<CustomerName name={customer.name} id={customer.id} />} sub={aTitle(A, lang)} badge={<Badge label={t('ch.' + A.ch)} {...badgeProps('channel', A.ch)} />} />
      <Fld label={t('out.outcome')} err={sh ? E.outcome : undefined}><RichSelect id="ou-outcome" ph={t('out.sel')} opts={OUT_PICK.map((k) => ({ v: k, label: t('out.' + k), desc: t(k === 'agreed' && xrOpen ? 'xr.agreedBlocked' : 'out.d.' + k), disabled: k === 'agreed' && !!xrOpen && O.outcome !== 'agreed', ...OUT_FACE[k] }))} val={O.outcome} size="md" aria={t('out.outcome')} onChange={onPick} /></Fld>
      {O.outcome === 'agreed' && xr ? <XrForm O={O} kit={xr} onChange={onChange} /> : null}
      {whyApplies(O.outcome) ? <Select id="ou-why" opt label={t('out.why')} hint={t('hint.why')} opts={[['', t('out.why.none')], ...OUT_WHY.map((k) => [k, t('out.why.' + k)] as const)]} val={O.why} size="md" onChange={(v) => onChange({ why: v })} /> : null}
      <Textarea id="ou-rem" opt label={t('out.remarks')} val={O.remarks} err={sh && E.remarks ? 'v.max' : ''} max={500} onChange={(v) => onChange({ remarks: v })} />
      {O.outcome === 'agreed' ? null : <DateField id="ou-fu" req={O.outcome === 'follow_up'} opt={O.outcome !== 'follow_up'} hint={t('hint.fu')} label={t('out.fu')} from={O.nextFu} min={TODAY} err={sh && E.nextFu ? t(E.nextFu) : ''} onChange={(f) => onChange({ nextFu: f })} />}
      {O.outcome === 'follow_up' ? <Select id="ou-fut" opt label={t('out.fuTime')} hint={t('hint.fuTime')} opts={[['', DEFAULT_TIME + ' (' + t('out.why.none') + ')'], ...TIME_OPTS]} val={O.fuTime} size="md" onChange={(v) => onChange({ fuTime: v })} /> : null}
    </Drawer>);
}

export interface OutcomeViewDrawerProps {
  A: Activity; o: Opportunity; customer: Customer; out: Outcome | undefined; opps: readonly Opportunity[]; catalog: readonly Product[];
  /** the execution request of this task, when "Customer agreed" made one (rule XR-01) */ xr?: { id: string; status: string };
  /** rule FZ-08: the freeze the outcome starts, shown as "Frozen until" */ freeze?: { days: number; until: string } | null; onClose: () => void;
}
/** Rule AO-02 (2026-12-02): a read-only drawer for a completed task; it shows what the RM recorded without opening the opportunity. Button and Drawer only. */
export function OutcomeViewDrawer({ A, o, customer, out, opps, catalog, xr, freeze, onClose }: OutcomeViewDrawerProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, key = out?.key || A.outcome, why = out?.why, none = <span className="mut">—</span>;
  return (
    <Drawer title={t('out.title')} size="md" onClose={onClose} footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} /><LinkButton label={t('out.viewOpp')} href={'#/opportunities/' + o.id} type="fill" /></>}>
      <DrawerSummary icon={CHI[A.ch]!} title={<CustomerName name={customer.name} id={customer.id} />} sub={aTitle(A, lang)} badge={<Badge label={t('ch.' + A.ch)} {...badgeProps('channel', A.ch)} />} />
      <DetailRow label={t('out.outcome')}>{key ? <OutBadge k={key} size="md" /> : none}</DetailRow>
      <DetailRow label={t('vo.doneOn')}>{A.done ? dfmt(A.done, lang) : none}</DetailRow>
      <DetailRow label={t('f.opp')}><a href={'#/opportunities/' + o.id}>{o.id}</a></DetailRow>
      <DetailRow label={t('det.status')}><StBadge st={o.status} size="md" /></DetailRow>
      <DetailRow label={t('out.why')}>{why ? t('out.why.' + why) : none}</DetailRow>
      <DetailRow label={t('out.remarks')}>{out?.remarks ? out.remarks : none}</DetailRow>
      <DetailRow label={t('out.fu')}>{out?.nextFu ? dfmt(out.nextFu, lang) + (out.fuAt ? ' · ' + out.fuAt : '') : none}</DetailRow>
      {out?.product ? <DetailRow label={t('out.product')}>{out.product}</DetailRow> : null}
      {out?.amt ? <DetailRow label={t('out.amt')}>{rpv(out.amt, lang)}</DetailRow> : null}
      {xr ? <DetailRow label={t('vo.xr')}>{xr.id} <span className="mut"><DotText>· {t('xr.st.' + xr.status)}</DotText></span></DetailRow> : null}
      <DetailRow label={t('vo.frozen')}>{freeze ? <>{dfmt(freeze.until, lang)}<div className="mut">{fill(t('vo.frozenD'), { n: freeze.days })}</div></> : none}</DetailRow>
      {A.exp ? <RxExpBox exp={A.exp as RxSel['snap']} opps={opps} catalog={catalog} /> : null}
    </Drawer>);
}
