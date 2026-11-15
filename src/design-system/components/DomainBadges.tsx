// Port of PriBadge, StBadge, AStBadge, BStBadge, OutBadge, SegBadge, CStBadge (golden: the design-system page sections).
// Since DS 1.89 every wrapper is the one Badge (rules BD-01 to BD-03): the intent and the icon of a value come from the central map `domain/badgeIcons.ts`, never from the page.
// The `size` prop is still accepted so that no call site changes, but the badge has one size.
import { usePrefs } from '../../app/providers/PrefsProvider';
import { badgeFor, type BadgeDomain } from '../../domain/badgeIcons';
import { Badge } from './Badge';

/** `unknown` is the intent of a value the map does not know (the prototype's own fallback, for example the outcome badge is info). */
function Of({ domain, value, label, unknown }: { domain: BadgeDomain; value: string; label: string; unknown?: string }) { const b = badgeFor(domain, value, unknown); return <Badge label={label} intent={b.intent} icon={b.icon} domain={domain} value={value} />; }

export function PriBadge({ pri }: { pri: string; size?: string }) { const { t } = usePrefs(); return <Of domain="priority" value={pri} label={t('pri.' + pri)} />; }
export function StBadge({ st }: { st: string; size?: string }) { const { t } = usePrefs(); return <Of domain="oppStatus" value={st} label={t('os.' + st)} />; }
export function AStBadge({ st }: { st: string; size?: string }) { const { t } = usePrefs(); return <Of domain="actStatus" value={st} label={t('as.' + st)} />; }
export function BStBadge({ st }: { st: string; size?: string }) { const { t } = usePrefs(); return <Of domain="briefStatus" value={st} label={t('bs.' + st)} />; }
export function OutBadge({ k }: { k: string; size?: string }) { const { t } = usePrefs(); return <Of domain="outcome" value={k} label={t('out.' + k)} unknown="info" />; }
export function SegBadge({ seg }: { seg: string; size?: string }) { return <Of domain="segment" value={seg} label={seg} />; }
export function CStBadge({ st }: { st: string; size?: string }) { const { t } = usePrefs(); return <Of domain="personStatus" value={st} label={t('cst.' + st)} />; }
