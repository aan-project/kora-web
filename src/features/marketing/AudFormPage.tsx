// Audience builder as a stepper form PAGE (rule DK-01, DK-02; it was the drawer audDrawer): criteria + live preview (step 1), name / description (step 2), saved confirmation. Presentational: the form, the data and the actions come in as props.
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card, DetailRow } from '../../design-system/components/Card';
import { Select } from '../../design-system/components/Controls';
import { Input, Textarea } from '../../design-system/components/Field';
import { Icon } from '../../design-system/components/Icon';
import { AlertAction, EmptyState, ErrorState, RetryButton } from '../../design-system/components/States';
import type { SeedData } from '../../domain/data/types.ts';
import { TYPES } from '../../domain/home/rmHome.ts';
import { audDupOf, audMatch, BPROD, critErr, critHas, critSummary, type AudForm, type MktStore } from '../../domain/marketing';
import { fill } from '../../i18n/fill.ts';
import { useFormLayout } from '../../lib/formLayout';
import { dfmt } from '../../lib/dateFormat';
import { Fld } from '../shared/Fld';
import { FormShell, ftTips } from '../shared/FormShell';
import { AudPreview } from './AudPreview';
import { UserName } from '../shared/UserName';

export interface MktPerm { has: boolean; can: boolean }
export interface AudPerms { create: MktPerm; update: MktPerm; export: MktPerm; briefCreate: MktPerm }
export interface AudActions { onCrit(k: string, v: string): void; onName(v: string): void; onDesc(v: string): void; onNext(): void; onBack(): void; onSave(): void; onExport(): void; onClear(): void; onRetry(): void; onOpenDup(id: string): void; onBrief(segId: string): void; onClose(): void }
export interface AudFormPageProps { A: AudForm; mk: MktStore; D: SeedData; tsz: string; on: (fx: string) => boolean; perms: AudPerms; actions: AudActions; dirty: boolean }

export function AudFormPage({ A, mk, D, on: fx, perms, actions: X, dirty }: AudFormPageProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, [layout] = useFormLayout('aud');
  const title = A.id ? fill(t('aud.titleE'), { id: A.id }) : t('aud.title'), E = critErr(A.crit), has = critHas(A.crit) || A.inc.length > 0;
  const steps = [{ label: t('mf.step.crit') }, { label: t('mf.step.save') }];
  const crumb = A.id ?? t('aud.build');
  const shell = (cur: number, footer: (leave: () => void) => ReactNode, children: ReactNode, cols?: { groups?: readonly { title: string; body: ReactNode }[]; aside?: ReactNode }) => <FormShell title={title} sub={t('aud.pg.sub')} parents={[['#/marketing', t('nav.marketing')]]} crumb={crumb} steps={steps} layoutKey="aud" cur={cur} dirty={dirty && !A.saved} onLeave={X.onClose} {...cols} footer={footer} tips={ftTips(t, 'aud', 3)} activity={A.id ? ['export'] : undefined} readiness={{ dot: fx('custdown') ? 'danger' : fx('partial') || fx('nocount') ? 'warning' : 'success', body: <><p className="mut">{t('aud.rd.d')}</p>{(['Customer Master', 'Core Banking', 'WMS'] as const).map((sys) => <DetailRow key={sys} label={sys}>{t(fx('custdown') ? 'aud.rd.down' : fx('partial') || fx('nocount') ? 'aud.rd.part' : 'aud.rd.ok')}</DetailRow>)}</> }} cardTitle={t('fs.c.seg')}>{children}</FormShell>;
  const msgs: Record<string, string> = { empty: 'aud.e.empty', crit: 'aud.e.crit', save: 'aud.e.save', export: 'aud.e.export' };
  const al = A.err ? <Alert intent="danger" text={t(msgs[A.err]!)} extra={A.err === 'save' ? <AlertAction k="state.retry" onClick={X.onRetry as never} /> : undefined} /> : null;
  const upd = perms.update, mkPerm = A.id ? upd : perms.create;
  if (A.saved) {
    const x = mk.segs.find((z) => z.id === A.saved), n = x ? audMatch(x.crit, x.inc, D, lang).length : 0;
    return shell(2,
      () => <><Button label={t('take.close')} type="transparent" intent="neutral" onClick={X.onClose} />{perms.briefCreate.has ? <Button label={t('brf.create')} icon="edit_note" disabled={!perms.briefCreate.can} onClick={() => x && X.onBrief(x.id)} /> : <LinkButton label={t('mw.open')} href="#/marketing" type="fill" />}</>,
      <>{x ? <><div className="state ok s-md" role="status"><Icon name="check_circle" /><h3>{t('aud.savedT')}</h3><p className="mut">{fill(t('aud.savedD'), { id: x.id, n: x.name, c: n })}</p></div>
          <DetailRow label={t('aud.summary')}>{critSummary(x.crit, x.inc, lang)}</DetailRow><DetailRow label={t('aud.owner')}><UserName name={x.owner} /></DetailRow><DetailRow label={t('aud.created')}>{dfmt(x.created, lang)}</DetailRow></> : null}</>);
  }
  const rows = !has || Object.keys(E).length ? [] : fx('nomatch') ? [] : audMatch(A.crit, A.inc, D, lang);
  // the fields of the save step, in the save step (horizontal) and as the last section of the page (vertical, DK-24)
  const dup = audDupOf(mk, A), sh = A.touched, ne = sh && !(A.name || '').trim() ? t('aud.v.name') : dup ? fill(t('aud.v.dup'), { n: dup.name, id: dup.id }) : '';
  const saveBody = <>{al}<Alert intent="info" text={t('aud.saveHint')} />
          <Input id="aud-name" req label={t('aud.name')} val={A.name} err={ne} onChange={X.onName} inputProps={{ maxLength: 80 }} />
          {dup ? <div><Button label={t('aud.openDup')} type="link" size="sm" onClick={() => X.onOpenDup(dup.id)} /></div> : null}
          <Textarea id="aud-desc" opt label={t('aud.desc')} val={A.desc} err={(A.desc || '').length > 300 ? 'v.max' : ''} max={300} onChange={X.onDesc} />
          {rows.length ? null : <Alert intent="warning" text={t('aud.zero')} />}</>;
  if (A.mode === 'save') {
    return shell(1,
      (leave) => <><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={leave} /><div className="rw"><Button label={t('aud.back')} type="outlined" intent="neutral" onClick={X.onBack} /><Button label={A.busy ? t('aud.saving') : t('aud.save')} icon="save" disabled={A.busy || !mkPerm.can} onClick={X.onSave} /></div></>,
      null,
      { aside: <Card title={t('aud.g.sum')} body={<><DetailRow label={t('aud.summary')}>{critSummary(A.crit, A.inc, lang)}</DetailRow><DetailRow label={t('aud.count')}>{fx('nocount') ? '—' : String(rows.length)}</DetailRow><DetailRow label={t('aud.owner')}>{A.owner}</DetailRow><DetailRow label={t('aud.created')}>{dfmt(A.created, lang)}</DetailRow></>} />,
        groups: [{ title: t('fs.c.save'), body: saveBody }] });
  }
  const sel = (k: string, opts: readonly (readonly [string, string])[]) => (
    <Fld label={t('aud.c.' + k)} req={false}><Select opts={[['', t('aud.any')], ...opts]} val={(A.crit as unknown as Record<string, string>)[k]} size="md" aria={t('aud.c.' + k)} onChange={(v) => X.onCrit(k, v)} /></Fld>);
  // the three groups of criteria: the cards of the side column (horizontal) or three sections of the page (vertical, DK-24)
  const critGroups: { title: string; body: ReactNode }[] = [
    { title: t('aud.g.cust'), body: <><p className="mut">{t('aud.critHint')}</p>
        {sel('seg', ['Priority', 'Affluent', 'Mass'].map((x) => [x, x] as const))}
        {sel('status', ['active', 'inactive'].map((k) => [k, t('cst.' + k)] as const))}
        {sel('last', ['30', '90', 'over90', 'never'].map((k) => [k, t('aud.last.' + k)] as const))}</> },
    { title: t('aud.g.prod'), body: <>
        {sel('product', BPROD.filter((p) => p !== 'Insurance').map((x) => [x, x] as const))}
        {sel('otype', TYPES.map((k) => [k, t('type.' + k)] as const))}
        {sel('signal', [...TYPES, 'digital'].map((k) => [k, t('sig.' + k)] as const))}
        {sel('eng', [['withopp', t('aud.eng.withopp')], ['noopp', t('aud.eng.noopp')]])}</> },
    { title: t('aud.g.aum'), body: <>
        <div className="g2">
          <Input id="aud-min" label={t('aud.c.aumMin')} val={String(A.crit.aumMin)} err={E.aum ? t(E.aum) : ''} onChange={(v) => X.onCrit('aumMin', v)} inputProps={{ inputMode: 'decimal', autoComplete: 'off' }} />
          <Input id="aud-max" label={t('aud.c.aumMax')} val={String(A.crit.aumMax)} err={E.aum ? t(E.aum) : ''} onChange={(v) => X.onCrit('aumMax', v)} inputProps={{ inputMode: 'decimal', autoComplete: 'off' }} />
        </div>
        {E.conflict ? <Alert intent="danger" text={t(E.conflict)} /> : null}{A.inc.length ? <p className="mut">{fill(t('aud.c.inc'), { n: A.inc.length })}</p> : null}</> },
  ];
  const errState = (ic: string, h: string, d: string) => <ErrorState size="md" icon={ic} title={t(h)} desc={t(d)} cta={<RetryButton onClick={X.onRetry as never} />} />;
  let pv;
  if (fx('custdown')) pv = errState('person_off', 'aud.downT', 'aud.downD');
  else if (fx('previewfail')) pv = errState('error_outline', 'aud.pfT', 'aud.pfD');
  else if (!has) pv = <EmptyState size="md" icon="tune" title={t('aud.emptyT')} desc={t('aud.emptyD')} />;
  else if (Object.keys(E).length) pv = <EmptyState size="md" icon="rule" title={t('aud.invalidT')} desc={t((E.conflict || E.aum)!)} />;
  else if (!rows.length) pv = <><EmptyState size="md" icon="search_off" title={t('aud.noneT')} desc={t('aud.noneD')} /><div style={{ textAlign: 'center' }}><Button label={t('aud.clear')} type="outlined" intent="neutral" onClick={X.onClear} /></div></>;
  else {
    const part = fx('partial'), nc = fx('nocount');
    pv = (
      <>
        {part ? <Alert intent="warning" text={t('aud.partial')} extra={<AlertAction k="det.refresh" onClick={X.onRetry as never} />} /> : null}
        {nc ? <Alert intent="warning" text={t('aud.nocount')} extra={<AlertAction k="state.retry" onClick={X.onRetry as never} />} /> : null}
        <p className="mut">{fill(t('aud.why'), { c: critSummary(A.crit, A.inc, lang) })}</p>
        <AudPreview id="aud-prev" rows={rows} D={D} lang={lang} part={part} nc={nc} />
      </>);
  }
  if (layout === 'v') {   // DK-24, vertical: one page, the Wizard (vertical) is the rail to every section, no Back and Next; the one footer saves
    return shell(0,
      (leave) => <><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={leave} /><div className="rw">{perms.export.has ? <Button label={t('aud.export')} icon="file_download" type="outlined" intent="neutral" disabled={!perms.export.can} onClick={X.onExport} /> : null}<Button label={A.busy ? t('aud.saving') : t('aud.save')} icon="save" disabled={A.busy || !mkPerm.can} onClick={X.onSave} /></div></>,
      null,
      { groups: [...critGroups, { title: t('aud.secPrev'), body: <>{al}{pv}</> }, { title: t('fs.c.save'), body: saveBody }] });
  }
  return shell(0,
    (leave) => <><Button label={t('fnd.cancel')} type="transparent" intent="neutral" onClick={leave} /><div className="rw">{perms.export.has ? <Button label={t('aud.export')} icon="file_download" type="outlined" intent="neutral" disabled={!perms.export.can} onClick={X.onExport} /> : null}<Button label={t('aud.next')} icon="arrow_forward" disabled={!mkPerm.can} onClick={X.onNext} /></div></>,
    null,
    { groups: [...critGroups, { title: t('aud.secPrev'), body: <>{al}{pv}</> }] });   // the criteria and the preview are the content; the actions are in the card on the right
}
