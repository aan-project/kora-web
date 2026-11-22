// The Badge of the external signals (rule XS-03), kept apart so that the Opportunity detail does not load the whole Data & Integration view. Both read the central badge map.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { badgeFor } from '../../domain/badgeIcons';
import { fill } from '../../i18n/fill.ts';

/** The category Badge of the source of an external signal (rule XS-03): "WMS alert · <reference>". It is a category, never a status. */
export function XsSourceBadge({ source, refId }: { source: string; refId: string }) {
  const { t } = usePrefs(), b = badgeFor('signalOrigin', 'external');
  return <Badge label={fill(t('xs.src.badge'), { s: source, r: refId })} intent={b.intent} domain="signalOrigin" />;
}
