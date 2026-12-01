// Take Action drawer (prototype takeDrawer, rxTakeBox, ChanSeg). Markup equals the prototype (golden: baseline/golden/take-action.json);
// the form, the error / busy state and every change come in as props / callbacks.
import { useState } from 'react';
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
import { DetailItem, DetailList } from '../../design-system/components/DetailList';
import { Drawer } from '../../design-system/components/Drawer';
import { Wizard } from '../../design-system/components/Wizard';
import { Input, Textarea } from '../../design-system/components/Field';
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
import { Fld } from '../shared/Fld';
import { DrawerSummary } from '../../design-system/components/DrawerSummary';
import { PlanCard } from '../../design-system/components/PlanCard';
import { starsOf } from '../../domain/rx/weights.ts';
export interface TakeFlags { forbidden: boolean; canTakeOpp: boolean; canTake: boolean; canAssign: boolean }
export interface TakeDrawerProps {
  o: Opportunity; customer: Customer; T: TakeForm; flags: TakeFlags; rms: readonly string[]; opps: readonly Opportunity[]; catalog: readonly Product[];
  sel?: RxSel; /** the activities of the data (rule SM-02: the day of the RM and the warnings of a conflict) */ acts?: readonly Activity[]; doneAct?: Activity; onChange: (p: Partial<TakeForm>) => void; onClose: () => void; onConfirm: () => void; onRetry: () => void; onBackRecs: () => void; onView: () => void; briefMail?: BriefMail | null; onMail?: () => void;
  /** set when the drawer was opened from the recommendation pick drawer: shows Back and returns there */ onBack?: () => void;
}
/** Selected-recommendation box (prototype rxTakeBox). */
function RxTakeBox({ sel, opps, catalog }: { sel: RxSel; opps: readonly Opportunity[]; catalog: readonly Product[] }) {
  const { t, prefs } = usePrefs();
  // DR-15 (owner decision 2026-11-26): the recommendation already chosen is the PlanCard in its read-only look, not a box of label and value rows
  return <>{sel.snap.map((s, i) => <PlanCard key={i} fixed selected label={t('rx.take.box') + (sel.snap.length > 1 && s.rank ? ' · #' + s.rank : '')} stars={s.score == null ? null : starsOf(s.score)} title={rxTitle(s, opps, catalog, prefs.lang)} desc={[s.amt != null ? rpv(s.amt, prefs.lang) : '', s.score != null ? fill(t('rpk.score'), { n: String(Math.round(s.score)) }) : ''].filter(Boolean).join(' · ') || '—'} score={s.score == null ? null : Math.round(s.score)} />)}<Alert intent="info" text={t('rx.take.safe')} /></>;
}

export function TakeDrawer({ o, customer, T, flags, rms, opps, catalog, sel, acts = [], doneAct, onChange, onClose, onConfirm, onRetry, onBackRecs, onView, onBack, briefMail, onMail }: TakeDrawerProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, dt = splitDt(T.dt), [step, setStep] = useState(0);   // the step of the rail (rule DK-32); the date and the time of the follow-up are two fields (DS 2.81)
  if (T.done && doneAct) {
    const a = doneAct;
    return (
      <Drawer title={t(T.editId ? 'take.titleEdit' : 'take.title')} size="md" onClose={onClose} footer={<><Button label={t('take.close')} type="transparent" intent="neutral" onClick={onClose} />{briefMail ? <><span style={{ marginRight: 'auto' }} /><Button label={t('bf.d.viewMail')} icon="mail_outline" type="outlined" intent="neutral" onClick={onMail} /></> : null}<Button label={t('take.view')} icon="arrow_forward" onClick={onView} /></>}>
        <div className="state ok s-md" role="status"><Icon name="check_circle" /><h3>{t(T.editId ? 'take.doneTEdit' : 'take.doneT')}</h3><p className="mut">{fill(t(T.editId ? 'take.doneDEdit' : 'take.doneD'), { id: T.done, st: t('os.' + o.status) })}</p>{briefMail ? <p className="mut">{fill(t('bf.t.sent'), { to: [...briefMail.to, ...briefMail.cc].join(', ') })}. {t('bf.t.sentD')}</p> : null}</div>
        <DetailRow label={t('out.cust')}>{customer.name}</DetailRow><DetailRow label={t('take.action')}>{aTitle(a, lang)}</DetailRow><DetailRow label={t('take.chan')}><Badge label={t('ch.' + a.ch)} {...badgeProps('channel', a.ch)} /></DetailRow><DetailRow label={t('take.dt')}>{dfmt(a.due, lang) + ' · ' + a.at}</DetailRow><DetailRow label={t('take.rm')}>{a.rm}</DetailRow><DetailRow label={t('det.status')}><StBadge st={o.status} size="md" /></DetailRow>
      </Drawer>);
  }
  const fams = T.recIds && sel ? sel.snap.map((s) => catalog.find((p) => p.code === s.code)?.pf ?? '').filter(Boolean) : [o.product], gap = certGap(T.rm, fams), who = gap.length ? certHolders(rms.filter((r) => r !== T.rm), fams) : [];   // rule VC-01: a real condition, not a block
  const E = takeErr(T), sh = T.touched, avail = flags.canTakeOpp && !flags.forbidden && flags.canTake;
  const msg = flags.forbidden ? 'tk.err.forbidden' : T.err ? 'tk.err.' + T.err : '';
  const extra = (T.err === 'timeout' || T.err === 'save') && !flags.forbidden ? <AlertAction k="state.retry" onClick={onRetry} /> : T.err === 'gone' ? <Button label={t('rx.backRecs')} type="transparent" intent="neutral" size="sm" onClick={onBackRecs} /> : '';
  const LAST = 2, sx = (x: string) => fill(t('tk.edit'), { x });
  const bad = (n: number) => (n === 0 ? !!E.action : n === 1 ? !!(E.dt || E.rm) : !!E.notes);
  const firstBad = [0, 1, 2].find(bad) ?? -1;
  const next = () => { if (bad(step)) onChange({ touched: true }); else setStep(step + 1); };
  const confirm = () => { if (firstBad >= 0 && firstBad !== step) setStep(firstBad); onConfirm(); };
  const edit = (n: number, what: string) => <Button icon="edit" type="transparent" intent="neutral" size="sm" aria={sx(what)} title={sx(what)} onClick={() => setStep(n)} />;
  const steps = [{ label: t('tk.s1'), sub: t('ch.' + T.ch), err: sh && bad(0) }, { label: t('tk.s2'), sub: dfmt(dt.d, lang) + ' · ' + dt.tm, err: sh && bad(1) }, { label: t('tk.s3'), err: sh && bad(2) }];
  const foot = <><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={onClose} />{step > 0 ? <Button label={t('tk.prev')} icon="arrow_back" type="outlined" intent="neutral" onClick={() => setStep(step - 1)} /> : null}{step < LAST ? <Button label={t('tk.next')} iconRight="arrow_forward" onClick={next} /> : <Button label={T.busy ? t('take.saving') : t(T.editId ? 'take.confirmEdit' : 'take.confirm')} disabled={T.busy || !avail} onClick={confirm} />}</>;
  return (
    <Drawer title={t(T.editId ? 'take.titleEdit' : 'take.title')} size="lg" back={onBack ? t('hdr.back') : ''} onBack={onBack} onClose={onClose} footer={foot}>
      <DrawerSummary icon="lightbulb" title={<CustomerName name={customer.name} id={customer.id} />} sub={oTitle(o, lang)} meta={o.id} badge={<StBadge st={o.status} size="sm" />} />
      {msg ? <Alert intent="danger" text={fill(t(msg), { rm: T.rm })} extra={extra} /> : null}
      {!flags.canTakeOpp ? <Alert intent="warning" text={t('det.noAct')} /> : null}
      {gap.length ? <Alert intent="warning" text={fill(t('tk.cert.gap'), { rm: T.rm, c: gap.map((c) => certName(c.id, lang)).join(', '), s: who.length ? fill(t('tk.cert.who'), { l: who.slice(0, 3).join(', ') }) : '' })} /> : null}
      <div className="tkw">
        <Wizard id="tk-steps" variant="vertical" aria={t('tk.rail')} steps={steps} cur={step} onStep={setStep} />
        <div className="tkc">
          {step === 0 ? <>
            {T.recIds && sel ? <RxTakeBox sel={sel} opps={opps} catalog={catalog} />
              : <div className="pv box"><span className="fw6 mut">{t('take.rec')}</span><DetailRow label={t('det.what')}>{oWhat(o, lang)}</DetailRow><DetailRow label={t('det.when')}>{dueLabel(o.due, lang)}</DetailRow><DetailRow label={t('det.channel')}><Badge label={t('ch.' + o.ch)} {...badgeProps('channel', o.ch)} /></DetailRow></div>}
            <Input id="tk-action" req label={t('take.action')} val={T.action} err={sh && E.action ? fill(t(E.action), { n: 300 }) : ''} onChange={(v) => onChange({ action: v })} />
            <Fld label={t('take.chan')}><div className="seg">{TAKE_CH.map((k) => <Button key={k} label={t('ch.' + k)} icon={CHI[k]} type={T.ch === k ? 'soft' : 'outlined'} intent={T.ch === k ? 'brand' : 'neutral'} pressed={T.ch === k} onClick={() => onChange({ ch: k })} />)}</div></Fld>
          </> : null}
          {step === 1 ? <>
            {T.sug ? <p className="mut">{fill(t('take.sug'), { ch: T.sug.ch ? t('ch.' + T.sug.ch) : t('ch.' + T.ch), at: T.sug.at || dt.tm })}</p> : null}
            <div className="g2">
              <DateField id="tk-dt" req hint={t('hint.dt')} label={t('take.dt')} from={dt.d} min={TODAY} err={sh && E.dt ? t(E.dt) : ''} onChange={(f) => onChange({ dt: joinDt(f, dt.tm) })} />
              <Select id="tk-tm" label={t('ff.time')} req opts={startOpts(TIME_OPTS, { date: dt.d, dur: durOf(T.ch, T.dur), rm: T.rm, cid: o.cid, acts, opps }, t)} val={dt.tm} size="md" onChange={(v) => onChange({ dt: joinDt(dt.d, v) })} />
            </div>
            <SchedulePanel date={dt.d} at={dt.tm} dur={durOf(T.ch, T.dur)} rm={T.rm} cid={o.cid} acts={acts} opps={opps} onDur={(n) => onChange({ dur: n })} onPick={(at) => onChange({ dt: joinDt(dt.d, at) })} />
            <Fld label={t('take.rm')} err={sh ? E.rm : undefined} hint={t('hint.rm')}><Select opts={rms.map((r) => [r, r] as const)} val={T.rm} size="md" aria={t('take.rm')} dis={!flags.canAssign} onChange={(v) => onChange({ rm: v })} /></Fld>
          </> : null}
          {step === 2 ? <>
            <p className="fw6">{t('tk.rev')}</p>
            <DetailList layout="rows" aria={t('tk.rev')}>
              <DetailItem label={t('take.action')}>{T.action || '—'} {edit(0, t('take.action'))}</DetailItem>
              <DetailItem label={t('take.chan')}><Badge label={t('ch.' + T.ch)} {...badgeProps('channel', T.ch)} /> {edit(0, t('take.chan'))}</DetailItem>
              <DetailItem label={t('take.dt')}>{dfmt(dt.d, lang) + ' · ' + dt.tm} {edit(1, t('take.dt'))}</DetailItem>
              <DetailItem label={t('take.rm')}>{T.rm || '—'} {edit(1, t('take.rm'))}</DetailItem>
            </DetailList>
            <Textarea id="tk-notes" opt label={t('take.notes') + ' (' + T.notes.length + '/300)'} val={T.notes} err={sh && E.notes ? 'v.max' : ''} max={300} onChange={(v) => onChange({ notes: v })} />
          </> : null}
        </div>
      </div>
    </Drawer>);
}
