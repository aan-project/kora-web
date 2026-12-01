// Language-free derived values of the prototype (section 5a).
import { diff } from './dates.ts';
import type { Activity, Opportunity } from './types.ts';

export const RANK: Readonly<Record<string, number>> = { high: 3, medium: 2, low: 1 };
export const SORD: Readonly<Record<string, number>> = { new: 1, in_progress: 2, completed: 3, dismissed: 4, expired: 5 };
export const isActive = (o: Opportunity): boolean => ['new', 'in_progress'].includes(o.status);
export const aStatus = (a: Activity): string => a.state === 'done' ? 'done' : diff(a.due) < 0 ? 'overdue' : a.state;
export const isDueNow = (a: Activity): boolean => a.state !== 'done' && diff(a.due) <= 0;
