// Small recommendation (RX) building blocks shared by the opportunity list, the detail and Customer 360 (prototype Stars / Prov).
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { Icon } from '../../design-system/components/Icon';
import { fill } from '../../i18n/fill.ts';
import { badgeFor } from '../../domain/badgeIcons';

/** Five-star rating; renders nothing for 0 / missing (prototype Stars). */
export function Stars({ n, sm }: { n: number | null | undefined; sm?: boolean }) {
  const { t } = usePrefs();
  if (!n) return null;
  return <span className={`stars${sm ? ' sm' : ''}`} role="img" aria-label={fill(t('rx.starsA'), { n })}>{[1, 2, 3, 4, 5].map((i) => <Icon key={i} name={i <= n ? 'star' : 'star_border'} solid={i <= n} />)}</span>;
}
export const PROV: Record<string, string> = { ver: 'success', der: 'info', demo: 'purple', miss: 'warning', est: 'cyan' };
/** Provenance badge of a recommendation input (prototype Prov). */
export function Prov({ k }: { k: string }) { const { t } = usePrefs(); return <Badge label={t('rx.pv.' + k)} intent={badgeFor('provenance', k).intent} domain={'provenance'} value={k} />; }
