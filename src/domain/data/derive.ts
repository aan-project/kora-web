// Language-free derived values of the prototype (section 5a).
import { diff } from './dates.ts';
import type { Activity, Opportunity } from './types.ts';

export const RANK: Readonly<Record<string, number>> = { high: 3, medium: 2, low: 1 };
export const SORD: Readonly<Record<string, number>> = { new: 1, assigned: 2, in_progress: 3, completed: 4, dismissed: 5, expired: 6 };
export const isActive = (o: Opportunity): boolean => ['new', 'assigned', 'in_progress'].includes(o.status);
export const aStatus = (a: Activity): string => a.state === 'done' ? 'done' : diff(a.due) < 0 ? 'overdue' : a.state;
export const isDueNow = (a: Activity): boolean => a.state !== 'done' && diff(a.due) <= 0;
