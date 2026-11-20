// Engagement request page `#/marketing/request/<id>` (a detail page with two columns since DS 2.67, owner revision 2026-11-11; it was the drawer reqDrawer of the prototype): the request, its brief plan, a preview of the audience and the activities created from it in the wide column; the status, the facts and the review (accept / reject, convert, complete) in the narrow column. Presentational.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card, DetailRow } from '../../design-system/components/Card';
import { DetailLayout, DetailPanel } from '../../design-system/components/DetailLayout';
import { Icon } from '../../design-system/components/Icon';
import { AStBadge, BStBadge } from '../../design-system/components/DomainBadges';
import { PageHeader } from '../../app/shell/PageHeader';
import { DetailItem } from '../../design-system/components/DetailList';
import { Textarea } from '../../design-system/components/Field';
import { IconTile } from '../../design-system/components/Hints';
import { AlertAction, EmptyState, ErrorState, RetryButton } from '../../design-system/components/States';
import { CHI } from '../../domain/badgeMaps';
import { aStatus } from '../../domain/data/derive.ts';
import type { SeedData } from '../../domain/data/types.ts';
import { aTitle } from '../../domain/home/util.ts';
import { CHINT } from '../../domain/home/schedule.ts';
import { audMatch, canTrans, type MktStore } from '../../domain/marketing';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import type { MktPerm } from './AudFormPage';
import { AudPreview } from './AudPreview';
import type { ReactNode } from 'react';
import { UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';

export interface ReqForm { id: string; mode: 'view' | 'reject'; reason: string; notes: string; touched: boolean; err: string; busy: boolean; last: string; sim: unknown }
export interface ReqPerms { review: MktPerm; briefView: boolean; briefUpdate: MktPerm; navOpps: boolean; /** Marketing is in the menu of the role (a Branch Manager reviews from Home and has no Marketing page to go back to) */ navMkt?: boolean }
export interface ReqActions { onReason(v: string): void; onNotes(v: string): void; onMode(m: 'view' | 'reject'): void; onReview(k: 'accept' | 'reject' | 'done' | 'conv'): void; onRetry(): void; onOpenBrief(id: string): void; onClose(): void }
export interface ReqPageProps { Q: ReqForm; mk: MktStore; D: SeedData; on: (fx: string) => boolean; perms: ReqPerms; actions: ReqActions }

export function ReqPage({ Q, mk, D, on: fx, perms, actions: X }: ReqPageProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const r = mk.reqs.find((x) => x.id === Q.id); if (!r) return null;
  const b = mk.briefs.find((x) => x.id === r.briefId), sg = mk.segs.find((x) => x.id === r.seg), aud = sg ? audMatch(sg.crit, sg.inc, D, lang) : [];
  const rev = perms.review.has, revOk = perms.review.can && !fx('unauth'), down = fx('statusdown');
  const msgs: Record<string, string> = { dup: 'rq.e.dup', save: 'rq.e.save', conv: 'rq.e.conv', convnone: 'rq.e.convnone' };
  const retry = <RetryButton onClick={X.onRetry as never} />;
  const al = <>{rev && fx('unauth') ? <Alert intent="warning" text={t('rq.e.unauth')} /> : null}{Q.err ? <Alert intent="danger" text={t(msgs[Q.err]!)} extra={Q.err === 'save' || Q.err === 'conv' ? <AlertAction k="state.retry" onClick={X.onRetry as never} /> : undefined} /> : null}</>;
  const stat = down
    ? <ErrorState size="sm" icon="sync_problem" title={t('rq.downT')} desc={t('rq.downD')} cta={retry} />
    : <><DetailItem label={t('rq.reviewer')}>{r.reviewer ? <UserName name={r.reviewer} /> : '—'}</DetailItem><DetailItem label={t('rq.reviewed')}>{r.reviewed ? dfmt(r.reviewed, lang) : '—'}</DetailItem><DetailItem label={t('rq.notes')}>{r.notes || '—'}</DetailItem>{r.completed ? <DetailItem label={t('bs.completed')}>{dfmt(r.completed, lang)}</DetailItem> : null}</>;
  const det = <><DetailRow label={t('rq.id')}>{r.id}</DetailRow><DetailRow label={t('rq.brief')}>{b ? b.name + ' · ' + b.id : r.briefId}</DetailRow><DetailRow label={t('rq.aud')}>{(sg ? sg.name : r.seg) + ' · ' + fill(t('brf.audN'), { n: aud.length })}</DetailRow>
    <DetailRow label={t('brf.otype')}>{r.otype ? t('type.' + r.otype) : '—'}</DetailRow><DetailRow label={t('rq.team')}>{r.team + ' · ' + t('role.' + r.role + '.name')}</DetailRow><DetailRow label={t('rq.by')}>{r.by}</DetailRow><DetailRow label={t('rq.date')}>{dfmt(r.date, lang)}</DetailRow>
    <DetailRow label={t('rq.due')}>{dfmt(r.due, lang)}</DetailRow><DetailRow label={t('brf.pri')}><Badge label={t('pri.' + r.pri)} {...badgeProps('priority', r.pri)} /></DetailRow><DetailRow label={t('rq.desc')}>{r.desc || '—'}</DetailRow></>;
  const plan = b ? <><DetailRow label={t('brf.obj')}>{t('brf.obj.' + b.obj)}</DetailRow><DetailRow label={t('brf.ch')}>{t('brf.ch.' + b.ch)}</DetailRow><DetailRow label={t('brf.msg')}>{b.msg}</DetailRow><DetailRow label={t('brf.period')}>{dfmt(b.start, lang) + ' – ' + dfmt(b.end, lang)}</DetailRow><DetailRow label={t('brf.metric')}>{b.metric}</DetailRow></> : null;
  const acts = r.acts.map((id) => {
    const a = D.ACTS.find((x) => x.id === id); if (!a) return null;
    const o = D.OPPS[a.oi]!, c = D.CUS.find((z) => z.id === o.cid);
    return <div className="li" key={id}><IconTile icon={CHI[a.ch]!} intent={CHINT[a.ch] || 'info'} /><div className="m"><span className="t">{a.id} · {aTitle(a, lang)}</span><span className="mut">{c?.name} · {a.rm} · {o.id}</span></div><AStBadge st={aStatus(a)} size="sm" />
      {perms.navOpps ? <LinkButton icon="chevron_right" href={'#/opportunities/' + o.id} type="transparent" intent="neutral" size="sm" aria={t('tbl.view')} title={t('tbl.view')} /> : null}</div>;
  }).filter((x) => x !== null);
  const sub = r.status === 'submitted', acc = r.status === 'accepted';
  const form = rev && !down && sub ? (Q.mode === 'reject'
    ? <Textarea id="rq-reason" req label={t('rq.reason')} val={Q.reason} err={Q.touched && !Q.reason.trim() ? 'rq.e.reason' : ''} max={500} onChange={X.onReason} />
    : <Textarea id="rq-notes" opt label={t('rq.notesOpt')} val={Q.notes} max={500} onChange={X.onNotes} />) : null;
  let foot: ReactNode = null;
  if (rev && !down) {
    if (sub) foot = Q.mode === 'reject'
      ? <><Button label={t('aud.back')} type="transparent" intent="neutral" onClick={() => X.onMode('view')} /><Button label={t('rq.confirmRej')} icon="block" intent="danger" disabled={!revOk || Q.busy} onClick={() => X.onReview('reject')} /></>
      : <><Button label={t('rq.reject')} type="outlined" intent="neutral" disabled={!revOk} onClick={() => X.onMode('reject')} /><Button label={t('rq.accept')} icon="check" disabled={!revOk || Q.busy} onClick={() => X.onReview('accept')} /></>;
    else if (acc) foot = <><Button label={t('rq.conv')} icon="playlist_add" type="outlined" intent="neutral" disabled={!revOk || Q.busy || r.acts.length > 0} onClick={() => X.onReview('conv')} /><Button label={t('rq.done')} icon="task_alt" disabled={!revOk || Q.busy} onClick={() => X.onReview('done')} /></>;
  } else if (r.status === 'rejected' && b && perms.briefUpdate.has && canTrans(b.status, 'draft')) foot = <Button label={t('rq.revise')} icon="edit_note" disabled={!perms.briefUpdate.can} onClick={() => X.onOpenBrief(b.id)} />;
  const tone = r.status === 'rejected' ? 'danger' : r.status === 'submitted' ? 'warning' : 'success';
  const side = (
    <div className="odside">
      <DetailPanel label={t('rq.d.sum')}
        head={<div className="c3id"><span className={`odav i-${tone}`} title={t('bs.' + r.status)}><Icon name="fact_check" /></span><span className="c3sub">{t('rq.status')}</span><h2>{t('bs.' + r.status)}</h2><div className="odbdg"><BStBadge st={r.status} size="sm" /></div></div>}
        body={stat} />
      {foot || form ? <Card title={t('rq.d.reviewT')} body={form ?? <p className="mut">{t(acc ? 'rq.convH' : 'rq.d.reviewH')}</p>} footer={foot} /> : null}
    </div>);
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ...(perms.navMkt === false ? [] : [['#/marketing', t('nav.marketing')] as const]), ['#/marketing/request/' + r.id, r.id]]} title={t('rq.d.title')} sub={fill(t('rq.d.sub'), { id: r.id })} onBack={X.onClose} backLabel={t('hdr.back')} />
      <DetailLayout side="right" panel={side}>
        {al}
        <Card title={t('rq.details')} body={det} />
        {plan ? <Card title={t('rq.plan')} body={plan} /> : null}
        <Card title={t('rq.audPrev')} body={aud.length ? <AudPreview id="rq-aud" rows={aud} D={D} lang={lang} /> : <EmptyState size="md" icon="search_off" title={t('aud.noneT')} desc={t('aud.noneD')} />} />
        {acts.length ? <Card title={t('rq.acts')} body={<div className="pv">{acts}</div>} /> : null}
      </DetailLayout>
    </>);
}
