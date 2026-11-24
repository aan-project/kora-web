// Take Action drawer (prototype takeDrawer, rxTakeBox, ChanSeg). Markup equals the prototype (golden: baseline/golden/take-action.json);
// the form, the error / busy state and every change come in as props / callbacks.
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { DetailRow } from '../../design-system/components/Card';
import { Select } from '../../design-system/components/Controls';
import { DateField } from '../../design-system/components/Pickers';
import { joinDt, splitDt, TIME_OPTS } from '../shared/dateTime';
import { SchedulePanel, startOpts } from '../shared/SchedulePanel';
import { durOf } from '../../domain/schedule/schedule.ts';
import { Badge } from '../../design-system/components/Badge';
import { badgeProps } from '../../domain/badgeIcons';
import { StBadge } from '../../design-system/components/DomainBadges';
import { Drawer } from '../../design-system/components/Drawer';
import { FieldLabel, Input, Textarea } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction } from '../../design-system/components/States';
import { CHI } from '../../domain/badgeMaps';
import { TODAY } from '../../domain/data/dates.ts';
import { dueLabel, oTitle, oWhat, rpv } from '../../domain/data/format.ts';
import type { Activity, Customer, Opportunity } from '../../domain/data/types.ts';
import { aTitle } from '../../domain/home/util.ts';
import { takeErr, TAKE_CH, type TakeForm } from '../../domain/opportunities';
import { rxTitle, type Product, type RxSel } from '../../domain/rx';
import { fill } from '../../i18n/fill.ts';
import { certGap, certHolders, certName } from '../../domain/certs/certs.ts';
import { dfmt } from '../../lib/dateFormat';
import { CustomerName } from '../shared/UserName';
import type { BriefMail } from '../../domain/briefing';
export interface TakeFlags { forbidden: boolean; canTakeOpp: boolean; canTake: boolean; canAssign: boolean }
export interface TakeDrawerProps {
  o: Opportunity; customer: Customer; T: TakeForm; flags: TakeFlags; rms: readonly string[]; opps: readonly Opportunity[]; catalog: readonly Product[];
  sel?: RxSel; /** the activities of the data (rule SM-02: the day of the RM and the warnings of a conflict) */ acts?: readonly Activity[]; doneAct?: Activity; onChange: (p: Partial<TakeForm>) => void; onClose: () => void; onConfirm: () => void; onRetry: () => void; onBackRecs: () => void; onView: () => void; briefMail?: BriefMail | null; onMail?: () => void;
  /** set when the drawer was opened from the recommendation pick drawer: shows Back and returns there */ onBack?: () => void;
}
function Fld({ label, err, hint, children }: { label: string; err?: string; hint?: string; children: ReactNode }) {
  const { t } = usePrefs();
  return <div className="sec"><span className="fw6"><FieldLabel label={label} req hint={hint} /></span>{children}{err ? <span className="hlp">{fill(t(err), { n: 0 })}</span> : null}</div>;
}
/** Selected-recommendation box (prototype rxTakeBox). */
function RxTakeBox({ sel, opps, catalog }: { sel: RxSel; opps: readonly Opportunity[]; catalog: readonly Product[] }) {
  const { t, prefs } = usePrefs();
  return <><div className="pv box"><span className="fw6 mut">{t('rx.take.box')}</span>{sel.snap.map((s, i) => <DetailRow key={i} label={s.rank ? '#' + s.rank : '—'}>{rxTitle(s, opps, catalog, prefs.lang)}{s.amt != null ? <> <span className="mut">· {rpv(s.amt, prefs.lang)}</span></> : null}</DetailRow>)}</div><Alert intent="info" text={t('rx.take.safe')} /></>;
}

export function TakeDrawer({ o, customer, T, flags, rms, opps, catalog, sel, acts = [], doneAct, onChange, onClose, onConfirm, onRetry, onBackRecs, onView, onBack, briefMail, onMail }: TakeDrawerProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, dt = splitDt(T.dt);   // the date and the time of the follow-up are two fields (DS 2.81)
  if (T.done && doneAct) {
    const a = doneAct;
    return (
      <Drawer title={t('take.title')} size="md" onClose={onClose} footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} />{briefMail ? <><span style={{ marginRight: 'auto' }} /><Button label={t('bf.d.viewMail')} icon="mail_outline" type="outlined" intent="neutral" onClick={onMail} /></> : null}<Button label={t('take.view')} icon="arrow_forward" onClick={onView} /></>}>
        <div className="state ok s-md" role="status"><Icon name="check_circle" /><h3>{t('take.doneT')}</h3><p className="mut">{fill(t('take.doneD'), { id: T.done, st: t('os.' + o.status) })}</p>{briefMail ? <p className="mut">{fill(t('bf.t.sent'), { to: [...briefMail.to, ...briefMail.cc].join(', ') })}. {t('bf.t.sentD')}</p> : null}</div>
        <DetailRow label={t('out.cust')}>{customer.name}</DetailRow><DetailRow label={t('take.action')}>{aTitle(a, lang)}</DetailRow><DetailRow label={t('take.chan')}><Badge label={t('ch.' + a.ch)} {...badgeProps('channel', a.ch)} /></DetailRow><DetailRow label={t('take.dt')}>{dfmt(a.due, lang) + ' · ' + a.at}</DetailRow><DetailRow label={t('take.rm')}>{a.rm}</DetailRow><DetailRow label={t('det.status')}><StBadge st={o.status} size="md" /></DetailRow>
      </Drawer>);
  }
  const fams = T.recIds && sel ? sel.snap.map((s) => catalog.find((p) => p.code === s.code)?.pf ?? '').filter(Boolean) : [o.product], gap = certGap(T.rm, fams), who = gap.length ? certHolders(rms.filter((r) => r !== T.rm), fams) : [];   // rule VC-01: a real condition, not a block
  const E = takeErr(T), sh = T.touched, avail = flags.canTakeOpp && !flags.forbidden && flags.canTake;
  const msg = flags.forbidden ? 'tk.err.forbidden' : T.err ? 'tk.err.' + T.err : '';
  const extra = (T.err === 'timeout' || T.err === 'save') && !flags.forbidden ? <AlertAction k="state.retry" onClick={onRetry} /> : T.err === 'gone' ? <Button label={t('rx.backRecs')} type="transparent" intent="neutral" size="sm" onClick={onBackRecs} /> : '';
  return (
    <Drawer title={t('take.title')} size="md" back={onBack ? t('hdr.back') : ''} onBack={onBack} onClose={onClose} footer={<><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} /><Button label={T.busy ? t('take.saving') : t('take.confirm')} disabled={T.busy || !avail} onClick={onConfirm} /></>}>
      <p className="mut"><CustomerName name={customer.name} id={customer.id} /> · {oTitle(o, lang)}</p>
      {msg ? <Alert intent="danger" text={fill(t(msg), { rm: T.rm })} extra={extra} /> : null}
      {!flags.canTakeOpp ? <Alert intent="warning" text={t('det.noAct')} /> : null}
      {gap.length ? <Alert intent="warning" text={fill(t('tk.cert.gap'), { rm: T.rm, c: gap.map((c) => certName(c.id, lang)).join(', '), s: who.length ? fill(t('tk.cert.who'), { l: who.slice(0, 3).join(', ') }) : '' })} /> : null}
      {T.recIds && sel ? <RxTakeBox sel={sel} opps={opps} catalog={catalog} />
        : <div className="pv box"><span className="fw6 mut">{t('take.rec')}</span><DetailRow label={t('det.what')}>{oWhat(o, lang)}</DetailRow><DetailRow label={t('det.when')}>{dueLabel(o.due, lang)}</DetailRow><DetailRow label={t('det.channel')}><Badge label={t('ch.' + o.ch)} {...badgeProps('channel', o.ch)} /></DetailRow></div>}
      <Input id="tk-action" req label={t('take.action')} val={T.action} err={sh && E.action ? fill(t(E.action), { n: 300 }) : ''} onChange={(v) => onChange({ action: v })} />
      <Fld label={t('take.chan')}><div className="seg">{TAKE_CH.map((k) => <Button key={k} label={t('ch.' + k)} icon={CHI[k]} type={T.ch === k ? 'soft' : 'outlined'} intent={T.ch === k ? 'brand' : 'neutral'} pressed={T.ch === k} onClick={() => onChange({ ch: k })} />)}</div></Fld>
      {T.sug ? <p className="mut">{fill(t('take.sug'), { ch: T.sug.ch ? t('ch.' + T.sug.ch) : t('ch.' + T.ch), at: T.sug.at || dt.tm })}</p> : null}
      <div className="g2">
        <DateField id="tk-dt" req hint={t('hint.dt')} label={t('take.dt')} from={dt.d} min={TODAY} err={sh && E.dt ? t(E.dt) : ''} onChange={(f) => onChange({ dt: joinDt(f, dt.tm) })} />
        <Select id="tk-tm" label={t('ff.time')} req opts={startOpts(TIME_OPTS, { date: dt.d, dur: durOf(T.ch, T.dur), rm: T.rm, cid: o.cid, acts, opps }, t)} val={dt.tm} size="md" onChange={(v) => onChange({ dt: joinDt(dt.d, v) })} />
      </div>
      <SchedulePanel date={dt.d} at={dt.tm} dur={durOf(T.ch, T.dur)} rm={T.rm} cid={o.cid} acts={acts} opps={opps} onDur={(n) => onChange({ dur: n })} onPick={(at) => onChange({ dt: joinDt(dt.d, at) })} />
      <Fld label={t('take.rm')} err={sh ? E.rm : undefined} hint={t('hint.rm')}><Select opts={rms.map((r) => [r, r] as const)} val={T.rm} size="md" aria={t('take.rm')} dis={!flags.canAssign} onChange={(v) => onChange({ rm: v })} /></Fld>
      <Textarea id="tk-notes" opt label={t('take.notes') + ' (' + T.notes.length + '/300)'} val={T.notes} err={sh && E.notes ? 'v.max' : ''} max={300} onChange={(v) => onChange({ notes: v })} />
    </Drawer>);
}
