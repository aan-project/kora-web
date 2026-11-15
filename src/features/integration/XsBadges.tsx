// The two Badges of the external signals (rules XS-03, XS-10), kept apart so that the Opportunity detail does not load the whole Data & Integration view. Both read the central badge map.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Badge } from '../../design-system/components/Badge';
import { badgeFor } from '../../domain/badgeIcons';
import type { OutMsg } from '../../domain/integration/external.ts';
import { fill } from '../../i18n/fill.ts';

/** The category Badge of the source of an external signal (rule XS-03): "WMS alert · <reference>". It is a category, never a status. */
export function XsSourceBadge({ source, refId }: { source: string; refId: string }) {
  const { t } = usePrefs(), b = badgeFor('signalOrigin', 'external');
  return <Badge label={fill(t('xs.src.badge'), { s: source, r: refId })} intent={b.intent} icon={b.icon} domain="signalOrigin" />;
}
export function XsOutBadge({ status }: { status: OutMsg['status'] }) {
  const { t } = usePrefs(), b = badgeFor('outbound', status);
  return <Badge label={t('xs.out.' + status)} intent={b.intent} icon={b.icon} domain="outbound" />;
}
