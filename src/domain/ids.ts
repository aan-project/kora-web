// Id helpers shared by the records of Kora (rule ids, activity ids). Moved out of the Marketing module when Marketing was removed (2026-11-20).
import { pad } from './data/dates.ts';

export const nextId = (p: string, list: readonly { id: string }[]): string =>
  p + '-' + String(list.reduce((m, x) => Math.max(m, Number(String(x.id).split('-')[1]) || 0), 0) + 1).padStart(3, '0');
export const nextActId = (acts: readonly { id: string }[]): string => pad('ACT', acts.reduce((m, a) => Math.max(m, Number(a.id.slice(4)) || 0), 0) + 1);
export const pctOf = (v: number, n: number): number => (n ? Math.round(v / n * 100) : 0);
