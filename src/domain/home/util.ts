export const cusName = (customers: readonly { id: string; name: string }[], id: string): string => customers.find((c) => c.id === id)?.name ?? '';
export const initials = (n?: string | null): string => String(n || '?').split(' ').filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import type { Activity } from '../data/types.ts';
/** Activity title (prototype aTitle): follow-ups and custom titles win over the channel default. */
export const aTitle = (a: Pick<Activity, 'ch' | 'title'> & { kind?: string }, lang: Lang): string => (a.kind === 'follow' ? translate(lang, 'actt.follow') : (a.title || translate(lang, 'actt.' + a.ch)));
