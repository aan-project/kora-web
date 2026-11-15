// Activity log of a Signal rule (rules AL-01 to AL-04, owner decision 2026-10-25): the order of the events and the link from an event to its row in Versions. Pure.
import type { LogEntry } from '../log/catalog.ts';
import type { SrEvent, SrRule } from './model.ts';

/** The events of a rule and of its open revision, newest day first; inside a day the reverse of the order they were written in (stable), so an event without a time keeps its place. */
export function srSortEvents(r: Pick<SrRule, 'ev' | 'rev'>): SrEvent[] {
  const L = (r.ev || []).concat(r.rev && r.rev.ev ? r.rev.ev : []);
  return L.map((e, i) => [e, i] as const).sort((a, b) => (a[0].at < b[0].at ? 1 : a[0].at > b[0].at ? -1 : b[1] - a[1])).map((x) => x[0]);
}

/** The action of the Versions table that an event belongs to (each of these events is written together with one row, workflow.ts). */
export const SR_EV_HIST: Readonly<Record<string, string>> = { published: 'publish', scheduled: 'publish', paused: 'pause', resumed: 'resume', rolledback: 'restore' };

/** Index in `hist` of the row an event belongs to (same action, version and date), or -1: no row, no link (rule AL-03). */
export function srEventHist(r: Pick<SrRule, 'hist'>, e: SrEvent): number {
  const act = SR_EV_HIST[e.act];
  return act ? (r.hist || []).findIndex((h) => h.act === act && h.v === e.v && h.date === e.at) : -1;
}

/** The events of a rule as History list entries (rule AL-01, owner decision 2026-10-25: the Activity log uses the History list item). `ts` carries the time only when the event has one (`HH:MM`),
 * otherwise the time part stays empty: a time is never invented. Category: draft events are data changes, audit events are configuration. `hist` maps an entry id to the row of Versions (AL-03). */
export function srLogEntries(r: Pick<SrRule, 'ev' | 'rev' | 'hist'>): { entries: LogEntry[]; events: Map<string, SrEvent>; hist: Map<string, number> } {
  const entries: LogEntry[] = [], events = new Map<string, SrEvent>(), hist = new Map<string, number>();
  srSortEvents(r).forEach((e, i) => {
    const id = 'SRE-' + String(i + 1).padStart(4, '0'), h = srEventHist(r, e);
    events.set(id, e); if (h >= 0) hist.set(id, h);
    entries.push({ id, ts: e.at + 'T' + (e.tm ? e.tm + ':00' : ''), u: e.by, r: e.role, cat: e.k === 'draft' ? 'chg' : 'cfg', a: e.act, o: null, m: null, d: null, ok: null, scr: '', dev: '', ip: '' });
  });
  return { entries, events, hist };
}
