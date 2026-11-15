// Cards shared by several Home screens (prototype SIMPLE_TBL, reqLi, supReqCard, rxMonitorCard).
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { BStBadge, OutBadge } from '../../design-system/components/DomainBadges';
import { IconTile } from '../../design-system/components/Hints';
import { dfmt } from '../../lib/dateFormat';
import type { Activity, Customer, Opportunity, Outcome } from '../../domain/data/types.ts';
import { cusName } from '../../domain/home/util.ts';
import type { HomeData } from '../../domain/home/data.ts';
import { segName, type Request } from '../../domain/marketing';
import { pName, prodOf, rxTitle } from '../../domain/rx';
import { fill } from '../../i18n/fill.ts';
import type { Lang } from '../../i18n';
import { inScope } from '../../domain/roles/access.ts';
import { ROLES, type RoleKey } from '../../domain/roles/roles.ts';
import { CustomerName, UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';

export function Table({ head, rows, minW = 640 }: { head: ReactNode; rows: ReactNode; minW?: number }) {
  const { prefs } = usePrefs();
  const size = ['sm', 'md', 'lg'].includes(prefs.table) ? prefs.table : 'md';
  return <div className={`tw t-${size}`}><table style={{ minWidth: minW }}><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>;
}

export function ReqLi({ r, data, lang, reviewer, onOpen }: { r: Request; data: HomeData; lang: Lang; reviewer: boolean; onOpen?: (id: string) => void }) {
  const { t } = usePrefs(), b = data.mkt.briefs.find((x) => x.id === r.briefId), rev = reviewer && r.status === 'submitted';
  return (
    <div className="li"><IconTile icon="outbox" /><div className="m"><span className="t">{b ? b.name : r.briefId}</span><span className="mut">{r.id} · {segName(data.mkt.segs, r.seg)} · {t('rq.due')} {dfmt(r.due, lang)}</span></div>
      <div className="x"><BStBadge st={r.status} size="sm" /><span className="mut">{t('pri.' + r.pri)}</span></div><Button label={t(rev ? 'rq.review' : 'tbl.view')} type="transparent" size="sm" onClick={() => onOpen?.(r.id)} /></div>
  );
}
export function SupReqCard({ data, team, lang, reviewer, onOpen }: { data: HomeData; team: string; lang: Lang; reviewer: boolean; onOpen?: (id: string) => void }) {
  const { t } = usePrefs();
  if (!reviewer) return null;
  const L = data.mkt.reqs.filter((r) => r.team === team).sort((a, b) => (a.status === 'submitted' ? 0 : 1) - (b.status === 'submitted' ? 0 : 1) || b.date.localeCompare(a.date)), p = L.filter((r) => r.status === 'submitted').length;
  return <Card title={t('rq.cardT')} flush={L.length > 0} actions={p ? <Badge label={fill(t('rq.pending'), { n: p })} {...badgeProps('fixed', 'rq.pending')} /> : undefined}
    body={L.length ? <>{L.map((r) => <ReqLi key={r.id} r={r} data={data} lang={lang} reviewer={reviewer} onOpen={onOpen} />)}</> : <div className="li mut">{t('rq.none')}</div>} />;
}

export interface RxMonitorProps { data: HomeData; role: RoleKey; sessName: string | null; lang: Lang; rxView: boolean; noteam?: boolean }
export function RxMonitorCard({ data, role, sessName, lang, rxView, noteam }: RxMonitorProps) {
  const { t } = usePrefs();
  if (!rxView) return null;
  const S = data.seed, sc = ROLES[role].an, sel = data.rxsel, dec = data.rxdec;
  const os = S.OPPS.filter((o: Opportunity) => inScope(role, o.rm, sessName, { noteam }, sc) && (sel[o.id] || dec[o.id]));
  const sels = os.filter((o) => sel[o.id]), conf = sels.filter((o) => sel[o.id].status === 'confirmed');
  const outs = conf.filter((o) => { const a = S.ACTS.find((z: Activity) => z.id === sel[o.id].actId); return a && S.OUTS.some((z: Outcome) => z.aid === a.id); }), decs = os.filter((o) => dec[o.id]);
  const sum = <p className="mut">{fill(t('rx.mon.sum'), { s: sels.length, c: conf.length, o: outs.length, d: decs.length })}</p>;
  const title = (z: Parameters<typeof rxTitle>[0]) => rxTitle(z, S.OPPS, data.catalog, lang);
  if (role === 'mkt') {
    const by: Record<string, { n: number; o: number }> = {};
    sels.forEach((o) => sel[o.id].snap.forEach((s) => { const k = s.code || '—'; by[k] = by[k] || { n: 0, o: 0 }; by[k].n++; if (outs.includes(o)) by[k].o++; }));
    const keys = Object.keys(by);
    const rows = keys.length ? keys.map((k) => <tr key={k}><td>{k === '—' ? t('rx.noProd') : pName(prodOf(data.catalog, k), lang) + ' · ' + k}</td><td className="num">{by[k].n}</td><td className="num">{by[k].o}</td></tr>) : <tr><td colSpan={3} className="mut">{t('rx.mon.none')}</td></tr>;
    return <Card title={t('rx.mon.titleM')} body={<>{sum}<p className="mut">{t('rx.mon.agg')}</p><Table head={<><th>{t('rx.l.product')}</th><th className="num">{t('rx.mon.sel')}</th><th className="num">{t('rx.mon.out')}</th></>} rows={rows} minW={420} /></>} />;
  }
  const rows = os.length ? os.map((o) => {
    const s = sel[o.id], d = dec[o.id], a = s && s.actId ? S.ACTS.find((z: Activity) => z.id === s.actId) : undefined, out = a ? S.OUTS.find((z: Outcome) => z.aid === a.id) : undefined;
    const status = s ? (s.status === 'confirmed' ? <><Badge label={t('rx.st.confirmed')} {...badgeProps('rxSelection', 'confirmed')} />{a ? <> <span className="mut">{a.id}</span></> : null}</> : s.status === 'unavailable' ? <Badge label={t('rx.st.unavail')} {...badgeProps('rxSelection', 'unavail')} /> : <Badge label={t('rx.st.pending')} {...badgeProps('rxSelection', 'pending')} />) : <Badge label={t('rx.st.none')} {...badgeProps('rxSelection', 'none')} />;
    return (
      <tr key={o.id}><td><div><CustomerName name={cusName(S.CUS as Customer[], o.cid)} id={o.cid} /></div><div className="mut">{o.id} · <UserName name={o.rm} /></div></td>
        <td style={{ whiteSpace: 'normal', minWidth: 220 }}>{s ? s.snap.map((z) => (z.rank ? '#' + z.rank + ' ' : '') + title(z)).join(' + ') : t('rx.nr.' + d.reason)}</td>
        <td>{status}</td><td>{out ? <OutBadge k={out.key} size="sm" /> : <span className="mut">—</span>}</td><td className="fr"><LinkButton label={t('tbl.view')} href={`#/opportunities/${o.id}`} type="transparent" size="sm" /></td></tr>
    );
  }) : <tr><td colSpan={5} className="mut">{t('rx.mon.none')}</td></tr>;
  return <Card title={t('rx.mon.title')} body={<>{sum}<Table head={<><th>{t('tbl.customer')}</th><th>{t('rx.mon.dec')}</th><th>{t('tbl.status')}</th><th>{t('rx.act')}</th><th className="fr"><span className="sr-only">{t('tbl.action')}</span></th></>} rows={rows} minW={760} /></>} />;
}
