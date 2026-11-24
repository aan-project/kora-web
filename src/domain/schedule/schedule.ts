// Schedule management (rules SM-01 to SM-05, owner decisions 2026-11-24). Pure. An activity has a start time and a duration; two activities of the same day that overlap are a conflict
// (touching end and start is not). Two kinds: the RM is already busy, or the customer is already booked. Both are only a warning: the save is never blocked.
import type { Activity, Channel, Opportunity } from '../data/types.ts';

/** Duration in minutes, by channel, when an activity has none of its own (SM-01): a meeting one hour, every other contact half an hour. */
export const DEFAULT_DUR: Record<string, number> = { meeting: 60 };
export const BASE_DUR = 30;
export const durOf = (ch: Channel | string, dur?: number): number => (dur && dur > 0 ? dur : DEFAULT_DUR[ch] ?? BASE_DUR);
/** The choices of the Duration field, in minutes. */
export const DUR_OPTS: readonly number[] = [15, 30, 45, 60, 90, 120];
export const toMin = (hm: string): number => { const m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : 0; };
export const fromMin = (n: number): string => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export interface Span { start: number; end: number }
export const spanOf = (at: string, dur: number): Span => { const s = toMin(at); return { start: s, end: s + dur }; };
export const overlap = (a: Span, b: Span): boolean => a.start < b.end && b.start < a.end;
export const actSpan = (a: Pick<Activity, 'at' | 'ch'> & { dur?: number }): Span => spanOf(a.at, durOf(a.ch, a.dur));
/** An activity that still takes time of someone: not done (a finished one is the past; there is no cancelled state). */
const live = (a: Activity): boolean => a.state !== 'done';

export interface SlotQuery { date: string; at: string; dur: number; rm: string; cid?: string; /** the activity being rescheduled: it does not conflict with itself */ ignoreId?: string }
export interface Conflicts { rm: Activity[]; customer: Activity[] }
/** SM-02: the activities of the same day that overlap the slot, split in those of the same RM and those of the same customer (an activity can be in both). */
export function scheduleConflicts(q: SlotQuery, acts: readonly Activity[], opps: readonly Opportunity[]): Conflicts {
  const me = spanOf(q.at, q.dur), out: Conflicts = { rm: [], customer: [] };
  for (const a of acts) {
    if (!live(a) || a.id === q.ignoreId || a.due !== q.date || !overlap(me, actSpan(a))) continue;
    if (a.rm === q.rm) out.rm.push(a);
    if (q.cid && opps[a.oi]?.cid === q.cid) out.customer.push(a);
  }
  return out;
}
export const hasConflict = (c: Conflicts): boolean => c.rm.length + c.customer.length > 0;
/** SM-04: the first start (steps of 15 minutes, from `from`) at which the slot is free for the RM, or null when the day has none. */
export function nextFree(q: Omit<SlotQuery, 'at'>, from: string, acts: readonly Activity[], opps: readonly Opportunity[]): string | null {
  for (let m = Math.ceil(toMin(from) / 15) * 15; m + q.dur <= 24 * 60; m += 15) {
    const at = fromMin(m), c = scheduleConflicts({ ...q, at }, acts, opps);
    if (!c.rm.length && !c.customer.length) return at;
  }
  return null;
}
/** The blocks of one day for the timeline (SM-03): the live activities of the RM, with the customer's ones marked. */
export interface DayBlock { id: string; start: number; end: number; title: string; sub?: string; kind: 'rm' | 'customer' }
export function dayBlocks(date: string, rm: string, cid: string | undefined, acts: readonly Activity[], opps: readonly Opportunity[], ignoreId?: string): DayBlock[] {
  return acts.filter((a) => live(a) && a.id !== ignoreId && a.due === date && (a.rm === rm || (!!cid && opps[a.oi]?.cid === cid)))
    .map((a) => { const s = actSpan(a); return { id: a.id, start: s.start, end: s.end, title: a.title, kind: a.rm === rm ? 'rm' as const : 'customer' as const }; })
    .sort((x, y) => x.start - y.start);
}
