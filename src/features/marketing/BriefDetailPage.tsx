// Engagement brief page `#/marketing/brief/<id>` for a brief that cannot be edited (a detail page with two columns since DS 2.67, owner revision 2026-11-11; it was the read-only drawer of the prototype, rule DK-10).
// A brief that can be edited (a draft or a rejected one, with the permission) opens the form page BriefFormPage instead (rule DK-01). Presentational.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Card, DetailRow } from '../../design-system/components/Card';
import { DetailLayout, DetailPanel } from '../../design-system/components/DetailLayout';
import { BStBadge } from '../../design-system/components/DomainBadges';
import { Icon } from '../../design-system/components/Icon';
import { ErrorState, RetryButton } from '../../design-system/components/States';
import type { SeedData } from '../../domain/data/types.ts';
import { segName, type BriefForm, type MktStore } from '../../domain/marketing';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import type { MktPerm } from './AudFormPage';
import { DetailItem } from '../../design-system/components/DetailList';
import { UserName } from '../shared/UserName';

export interface BriefPerms { view: boolean; create: MktPerm; update: MktPerm; submit: MktPerm; segCreate: MktPerm }
export interface BriefDetailActions { onRetry(): void; onOpenReq(id: string): void; onClose(): void }
export interface BriefDetailPageProps { B: BriefForm; mk: MktStore; D: SeedData; on: (fx: string) => boolean; perms: BriefPerms; actions: BriefDetailActions }

/** A brief that can be edited (a draft or a rejected one, with the permission): it opens the form PAGE; any other brief opens the read-only page below (rule DK-01, DK-10). */
export const briefEditable = (mk: MktStore, id: string | null, perms: { create: { has: boolean }; update: { has: boolean } }): boolean => {
  const ex = id ? mk.briefs.find((x) => x.id === id) : null;
  return ['draft', 'rejected'].includes(ex ? ex.status : 'draft') && (ex ? perms.update.has : perms.create.has);
};

export function BriefDetailPage({ B, mk, on: fx, perms, actions: X }: BriefDetailPageProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const head = <PageHeader crumbs={[['#/home', t('nav.home')], ['#/marketing', t('nav.marketing')], ['#/marketing/brief/' + (B.id ?? ''), B.id ?? '']]} title={t('brf.d.title')} sub={B.id ? fill(t('brf.d.sub'), { id: B.id }) : ''} onBack={X.onClose} backLabel={t('hdr.back')} />;
  const ex = B.id ? mk.briefs.find((x) => x.id === B.id) : null;
  if (fx('briefdown') || !ex) {
    return <>{head}<Card title={t('fs.c.brief')} body={<ErrorState size="lg" icon="error_outline" title={t('brf.downT')} desc={t('brf.downD')} cta={<RetryButton onClick={X.onRetry as never} />} />} /></>;
  }
  const st = ex.status, r = ex.reqId ? mk.reqs.find((x) => x.id === ex.reqId) : null, tone = st === 'rejected' ? 'danger' : st === 'submitted' ? 'warning' : st === 'cancelled' ? 'neutral' : 'success';
  const side = (
    <div className="odside">
      <DetailPanel label={t('brf.d.sum')}
        head={<div className="c3id"><span className={`odav i-${tone}`} title={t('bs.' + st)}><Icon name="edit_note" /></span><span className="c3sub">{t('tbl.status')}</span><h2>{t('bs.' + st)}</h2><div className="odbdg"><BStBadge st={st} size="sm" /></div></div>}
        quick={r && perms.view ? <div className="c3qa"><Button full label={t('rq.view')} icon="arrow_forward" onClick={() => X.onOpenReq(r.id)} /></div> : undefined}
        body={<><DetailItem label={t('brf.name')}>{ex.name}</DetailItem><DetailItem label={t('aud.owner')}><UserName name={ex.owner} /></DetailItem>{r ? <DetailItem label={t('rq.id')}>{r.id}</DetailItem> : null}</>} />
    </div>);
  return (
    <>
      {head}
      <DetailLayout side="right" panel={side}>
        {['draft', 'rejected'].includes(st) ? null : <Alert intent="info" text={fill(t('brf.viewOnly'), { s: t('bs.' + st) })} />}
        <Card title={t('brf.g.basics')} body={<><DetailRow label={t('brf.name')}><span className="fw6">{ex.name}</span></DetailRow><DetailRow label={t('brf.obj')}>{t('brf.obj.' + ex.obj)}</DetailRow></>} />
        <Card title={t('brf.g.aud')} body={<><DetailRow label={t('brf.aud')}>{segName(mk.segs, ex.seg) + ' · ' + ex.seg}</DetailRow><DetailRow label={t('brf.otype')}>{ex.otype ? t('type.' + ex.otype) : '—'}</DetailRow><DetailRow label={t('brf.product')}>{ex.product || '—'}</DetailRow></>} />
        <Card title={t('brf.g.msg')} body={<><DetailRow label={t('brf.ch')}>{t('brf.ch.' + ex.ch)}</DetailRow><DetailRow label={t('brf.msg')}>{ex.msg}</DetailRow></>} />
        <Card title={t('brf.g.when')} body={<><DetailRow label={t('brf.period')}>{dfmt(ex.start, lang) + ' – ' + dfmt(ex.end, lang)}</DetailRow><DetailRow label={t('brf.metric')}>{ex.metric}</DetailRow><DetailRow label={t('brf.notes')}>{ex.notes || '—'}</DetailRow></>} />
      </DetailLayout>
    </>);
}
