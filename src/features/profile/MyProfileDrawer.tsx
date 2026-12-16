// My profile (rule AV-06, owner decision 2026-11-26): the detail of the signed-in person, from the avatar menu: the facts of the profile card (PC-01), the certifications of an RM (PC-06), and for an RM the link to the page of the RM (RD-01). Read only.
import { Avatar } from '../../design-system/components/Avatar';
import { Badge } from '../../design-system/components/Badge';
import { LinkButton } from '../../design-system/components/Button';
import { GroupTitle } from '../../design-system/components/Card';
import { DetailItem, DetailList } from '../../design-system/components/DetailList';
import { Drawer } from '../../design-system/components/Drawer';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { badgeProps } from '../../domain/badgeIcons';
import { certItems } from '../../domain/certs/certs.ts';
import { dfmt } from '../../domain/data/format.ts';
import { useUserCard, useViewer } from '../shared/UserName';

export function MyProfileDrawer({ onClose }: { onClose: () => void }) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { sess, role } = useSession(), viewer = useViewer(), card = useUserCard(viewer.name);
  const certs = role === 'rm' ? certItems(viewer.name, lang) : [];
  return (
    <Drawer title={t('mp.title')} size="sm" onClose={onClose}
      footer={<>
        {role === 'rm' ? <LinkButton label={t('mp.view')} href={'#/analytics/' + encodeURIComponent(viewer.name)} type="soft" intent="neutral" /> : null}
        <button type="button" className="btn b-fill i-brand s-md" data-testid="mp-close" onClick={onClose}>{t('lg.close')}</button>
      </>}>
      <div className="c3id" data-testid="mp-head"><Avatar name={viewer.name} variant="picture" cls="c3av" /><h2>{viewer.name}</h2><span className="c3sub">{card?.subtitle ?? t('role.' + role + '.name')}</span></div>
      <DetailList layout="rows">
        {(card?.rows ?? []).map(([k, v]) => <DetailItem key={k} label={k}>{v}</DetailItem>)}
        {sess?.email ? <DetailItem label={t('ch.email')}>{sess.email}</DetailItem> : null}
      </DetailList>
      {certs.length ? <><GroupTitle text={t('pc.cert')} />
        <DetailList layout="rows">{certs.map((c) => <DetailItem key={c.id} label={c.title}><Badge label={t(c.valid ? 'pc.cert.on' : 'pc.cert.off')} {...badgeProps('fixed', c.valid ? 'pc.cert.on' : 'pc.cert.off')} /> {t('pc.certU')} {dfmt(c.until, lang)}</DetailItem>)}</DetailList></> : null}
    </Drawer>
  );
}
