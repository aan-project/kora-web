// Engagement brief as a form PAGE (rule DK-01; it was the create / edit part of the drawer briefDrawer): create / edit a draft or rejected brief and the saved / submitted confirmation. Presentational.
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button, LinkButton } from '../../design-system/components/Button';
import { DetailRow } from '../../design-system/components/Card';
import { Select } from '../../design-system/components/Controls';
import { DateField } from '../../design-system/components/Pickers';
import { BStBadge } from '../../design-system/components/DomainBadges';
import { Input, Textarea } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction, ErrorState, RetryButton } from '../../design-system/components/States';
import type { SeedData } from '../../domain/data/types.ts';
import { TYPES } from '../../domain/home/rmHome.ts';
import { audMatch, BCH, BOBJ, BPROD, briefErr, critSummary, type BriefForm, type MktStore } from '../../domain/marketing';
import { TEAM } from '../../domain/roles/roles';
import { fill } from '../../i18n/fill.ts';
import { Fld } from '../shared/Fld';
import { FormShell, ftTips, type FormGroup } from '../shared/FormShell';
import type { MktPerm } from './AudFormPage';

export interface BriefPerms { view: boolean; create: MktPerm; update: MktPerm; submit: MktPerm; segCreate: MktPerm }
export interface BriefActions { onField(k: keyof BriefForm, v: string): void; onSave(submit: boolean): void; onRetry(): void; onBuildAud(): void; onOpenReq(id: string): void; onClose(): void }
export interface BriefFormPageProps { B: BriefForm; mk: MktStore; D: SeedData; on: (fx: string) => boolean; perms: BriefPerms; actions: BriefActions; dirty: boolean }

export function BriefFormPage({ B, mk, D, on: fx, perms, actions: X, dirty }: BriefFormPageProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const title = B.id ? fill(t('brf.titleE'), { id: B.id }) : t('brf.create');
  const closeB = <Button label={t('take.close')} type="transparent" intent="neutral" onClick={X.onClose} />;
  const shell = (footer: (leave: () => void) => ReactNode, children: ReactNode, groups?: readonly FormGroup[]) => <FormShell title={title} sub={t('brf.pg.sub')} parents={[['#/marketing', t('nav.marketing')]]} crumb={B.id ?? t('brf.create')} dirty={dirty && !B.done} onLeave={X.onClose} footer={footer} cardTitle={t('fs.c.brief')} groups={groups} tips={ftTips(t, 'brf', 4)} activity={B.id ? ['briefsave', 'briefsub'] : undefined}>{children}</FormShell>;
  if (fx('briefdown')) return shell(() => closeB, <ErrorState size="lg" icon="error_outline" title={t('brf.downT')} desc={t('brf.downD')} cta={<RetryButton onClick={X.onRetry as never} />} />);
  const ex = B.id ? mk.briefs.find((x) => x.id === B.id) : null, st = ex ? ex.status : 'draft', r = ex && ex.reqId ? mk.reqs.find((x) => x.id === ex.reqId) : null;
  if (B.done) {
    const sub = B.done === 'submitted';
    return shell(
      () => <>{closeB}{sub && r ? <Button label={t('rq.view')} icon="arrow_forward" onClick={() => X.onOpenReq(r.id)} /> : <LinkButton label={t('mw.open')} href="#/marketing" type="fill" />}</>,
      <><div className="state ok s-md" role="status"><Icon name="check_circle" /><h3>{t(sub ? 'brf.subT' : 'brf.savedT')}</h3><p className="mut">{sub ? fill(t('brf.subD'), { r: r ? r.id : '', t: TEAM.id }) : fill(t('brf.savedD'), { id: B.id ?? '' })}</p></div>
        <DetailRow label={t('brf.name')}>{ex?.name}</DetailRow><DetailRow label={t('tbl.status')}><BStBadge st={ex!.status} size="md" /></DetailRow>{r ? <DetailRow label={t('rq.id')}>{r.id}</DetailRow> : null}</>);
  }
  const E = briefErr(mk, B, B.full), sh = B.touched, ek = (k: string) => (sh && E[k] ? E[k]! : ''), et = (k: string) => (ek(k) ? t(E[k]!) : '');
  const msgs: Record<string, string> = { save: 'brf.e.save', dup: 'brf.e.dup', trans: 'brf.e.trans', reqfail: 'brf.e.req', noreviewer: 'brf.e.noreviewer' };
  const tr = B.tr || [];
  const al = B.err ? <Alert intent="danger" text={fill(t(msgs[B.err]!), { a: t('bs.' + tr[0]), b: t('bs.' + tr[1]), r: r ? r.id : (ex && ex.reqId) || '—' })} extra={B.err === 'save' || B.err === 'reqfail' ? <AlertAction k="state.retry" onClick={X.onRetry as never} /> : undefined} /> : null;
  const rej = st === 'rejected' && r ? <Alert intent="warning" text={fill(t('brf.rejNote'), { n: r.notes || '—' })} /> : null;
  const sel = (k: keyof BriefForm, label: string, opts: readonly (readonly [string, string])[], req: boolean, hint?: string) => (
    <Fld label={label} err={ek(k)} req={req} opt={!req} hint={hint}><Select opts={[['', t('brf.sel')], ...opts]} val={B[k] as string} size="md" aria={label} onChange={(v) => X.onField(k, v)} /></Fld>);
  const segs = mk.segs.filter((x) => x.status === 'active' || x.id === B.seg), sg = mk.segs.find((x) => x.id === B.seg);
  const audInfo = (
    <div className="rw">{sg ? <span className="mut">{fill(t('brf.audN'), { n: audMatch(sg.crit, sg.inc, D, lang).length })} · {critSummary(sg.crit, sg.inc, lang)}</span> : null}
      {perms.segCreate.has ? <Button label={t('aud.build')} type="link" size="sm" disabled={!perms.segCreate.can} onClick={X.onBuildAud} /> : null}</div>);
  return shell(
    (leave) => <><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={leave} />
        <div className="rw"><Button label={t('brf.draft')} type="outlined" intent="neutral" disabled={B.busy || !(ex ? perms.update.can : perms.create.can)} onClick={() => X.onSave(false)} />
          {perms.submit.has ? <Button label={B.busy ? t('brf.saving') : t('brf.submit')} icon="send" disabled={B.busy || !perms.submit.can} onClick={() => X.onSave(true)} /> : null}</div></>,
    null,
    [
      { title: t('brf.g.basics'), err: !!(ek('name') || ek('obj')), body: <>
        <Alert intent="info" text={t('brf.note')} />{al}{rej}
        <Input id="brf-name" req label={t('brf.name')} val={B.name} err={et('name')} onChange={(v) => X.onField('name', v)} inputProps={{ maxLength: 100 }} />
        {sel('obj', t('brf.obj'), BOBJ.map((k) => [k, t('brf.obj.' + k)] as const), true)}</> },
      { title: t('brf.g.aud'), err: !!(ek('seg') || ek('otype') || ek('product')), body: <>
        {sel('seg', t('brf.aud'), segs.map((x) => [x.id, x.name + ' · ' + x.id] as const), true)}{audInfo}
        <div className="g2">{sel('otype', t('brf.otype'), TYPES.map((k) => [k, t('type.' + k)] as const), false)}{sel('product', t('brf.product'), BPROD.map((x) => [x, x] as const), false)}</div></> },
      { title: t('brf.g.msg'), err: !!(ek('ch') || ek('msg')), body: <>
        {sel('ch', t('brf.ch'), BCH.map((k) => [k, t('brf.ch.' + k)] as const), true)}
        <Textarea id="brf-msg" req label={t('brf.msg') + ' (' + B.msg.length + '/500)'} val={B.msg} max={500} err={ek('msg')} onChange={(v) => X.onField('msg', v)} /></> },
      { title: t('brf.g.when'), err: !!(ek('start') || ek('end') || ek('metric') || ek('notes')), body: <>
        <div className="g2"><DateField id="brf-start" req label={t('brf.start')} from={B.start} err={et('start')} onChange={(f) => X.onField('start', f)} /><DateField id="brf-end" req label={t('brf.end')} from={B.end} err={et('end')} onChange={(f) => X.onField('end', f)} /></div>
        <Input id="brf-metric" req hint={t('brf.metricH')} label={t('brf.metric')} val={B.metric} err={et('metric')} onChange={(v) => X.onField('metric', v)} inputProps={{ maxLength: 160 }} />
        <Textarea id="brf-notes" opt label={t('brf.notes')} val={B.notes} max={500} err={ek('notes')} onChange={(v) => X.onField('notes', v)} /></> },
      { title: t('brf.secReq'), err: !!(ek('pri') || ek('due')), body: <>
        <p className="mut">{t('brf.reqHint')}</p>
        <div className="pv box"><DetailRow label={t('brf.team')}>{TEAM.id}</DetailRow><DetailRow label={t('brf.reviewer')}>{fill(t('brf.reviewerV'), { t: TEAM.id })}</DetailRow></div>
        <div className="g2"><Fld label={t('brf.pri')} req><Select opts={['high', 'medium', 'low'].map((k) => [k, t('pri.' + k)] as const)} val={B.pri} size="md" aria={t('brf.pri')} onChange={(v) => X.onField('pri', v)} /></Fld>
          <DateField id="brf-due" req hint={t('brf.dueH')} label={t('brf.due')} from={B.due} err={et('due')} onChange={(f) => X.onField('due', f)} /></div>
        <Textarea id="brf-rdesc" opt label={t('brf.rdesc')} val={B.rdesc} max={500} err={B.rdesc.length > 500 ? 'v.max' : ''} onChange={(v) => X.onField('rdesc', v)} /></> },
    ]);
}
