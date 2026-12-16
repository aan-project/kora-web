// Cards shared by several Home screens (prototype SIMPLE_TBL, reqLi, supReqCard, rxMonitorCard).
import { DotText } from '../../design-system/components/DotText';
import type { ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { OutBadge } from '../../design-system/components/DomainBadges';
import type { Activity, Customer, Opportunity, Outcome } from '../../domain/data/types.ts';
import { cusName } from '../../domain/home/util.ts';
import type { HomeData } from '../../domain/home/data.ts';
import { rxTitle } from '../../domain/rx';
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

export interface RxMonitorProps { data: HomeData; role: RoleKey; sessName: string | null; lang: Lang; rxView: boolean; noteam?: boolean }
export function RxMonitorCard({ data, role, sessName, lang, rxView, noteam }: RxMonitorProps) {
  const { t } = usePrefs();
  if (!rxView) return null;
  const S = data.seed, sc = ROLES[role].an, sel = data.rxsel, dec = data.rxdec;
  const os = S.OPPS.filter((o: Opportunity) => inScope(role, o.rm, sessName, { noteam }, sc) && (sel[o.id] || dec[o.id]));
  const sels = os.filter((o) => sel[o.id]), conf = sels.filter((o) => sel[o.id].status === 'confirmed');
  const outs = conf.filter((o) => { const a = S.ACTS.find((z: Activity) => z.id === sel[o.id].actId); return a && S.OUTS.some((z: Outcome) => z.aid === a.id); }), decs = os.filter((o) => dec[o.id]);
  const sum = <p className="mut"><DotText>{fill(t('rx.mon.sum'), { s: sels.length, c: conf.length, o: outs.length, d: decs.length })}</DotText></p>;
  const title = (z: Parameters<typeof rxTitle>[0]) => rxTitle(z, S.OPPS, data.catalog, lang);
  const rows = os.length ? os.map((o) => {
    const s = sel[o.id], d = dec[o.id], a = s && s.actId ? S.ACTS.find((z: Activity) => z.id === s.actId) : undefined, out = a ? S.OUTS.find((z: Outcome) => z.aid === a.id) : undefined;
    const status = s ? (s.status === 'confirmed' ? <><Badge label={t('rx.st.confirmed')} {...badgeProps('rxSelection', 'confirmed')} />{a ? <> <span className="mut">{a.id}</span></> : null}</> : s.status === 'unavailable' ? <Badge label={t('rx.st.unavail')} {...badgeProps('rxSelection', 'unavail')} /> : <Badge label={t('rx.st.pending')} {...badgeProps('rxSelection', 'pending')} />) : <Badge label={t('rx.st.none')} {...badgeProps('rxSelection', 'none')} />;
    return (
      <tr key={o.id}><td><div><CustomerName name={cusName(S.CUS as Customer[], o.cid)} id={o.cid} /></div><div className="mut"><DotText>{o.id} · <UserName name={o.rm} /></DotText></div></td>
        <td style={{ whiteSpace: 'normal', minWidth: 220 }}>{s ? s.snap.map((z) => (z.rank ? '#' + z.rank + ' ' : '') + title(z)).join(' + ') : t('rx.nr.' + d.reason)}</td>
        <td>{status}</td><td>{out ? <OutBadge k={out.key} size="sm" /> : <span className="mut">—</span>}</td><td className="fr"><LinkButton label={t('tbl.view')} href={`#/opportunities/${o.id}`} type="transparent" size="sm" /></td></tr>
    );
  }) : <tr><td colSpan={5} className="mut">{t('rx.mon.none')}</td></tr>;
  return <Card title={t('rx.mon.title')} body={<>{sum}<Table head={<><th>{t('tbl.customer')}</th><th>{t('rx.mon.dec')}</th><th>{t('tbl.status')}</th><th>{t('rx.act')}</th><th className="fr"><span className="sr-only">{t('tbl.action')}</span></th></>} rows={rows} minW={760} /></>} />;
}
