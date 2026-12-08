// Sharing out the high priority tasks of a person who is away (rules HO-01, HO-02, HO-04, owner decision 2026-12-08). Pure.
// Only the activity changes (who does it, and when if it must): the customer and the opportunity keep their owner.
import type { Activity, Opportunity } from '../data/types.ts';
import type { OrgUser } from '../org/model.ts';
import { durOf, hasConflict, nextFree, scheduleConflicts, toMin } from '../schedule/schedule.ts';
import { absenceOn, isAway, isWorkingDay, type Handover, type LeaveState } from './leave.ts';

export interface HoCtx { acts: readonly Activity[]; opps: readonly Opportunity[]; org: readonly OrgUser[]; today: string }
const DAY_START = '09:00', DAY_END = 17 * 60;
const addDay = (iso: string, n: number): string => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

/** The other active RMs of the same Branch Manager. */
export function hoTeam(org: readonly OrgUser[], name: string): string[] {
  const me = org.find((u) => u.name === name);
  return me?.managerId ? org.filter((u) => u.role === 'rm' && u.status === 'active' && u.managerId === me.managerId && u.name !== name).map((u) => u.name) : [];
}
/** The time at which `rm` can do the task on `day`: its own time when that is free, else the next free one that ends by 17:00; null when there is none. */
export function hoSlot(a: Activity, rm: string, day: string, acts: readonly Activity[], opps: readonly Opportunity[]): string | null {
  const q = { date: day, dur: durOf(a.ch, a.dur), rm, cid: opps[a.oi]?.cid, ignoreId: a.id }, at = a.at || DAY_START;
  if (!hasConflict(scheduleConflicts({ ...q, at }, acts, opps))) return at;
  const free = nextFree(q, toMin(at) < toMin(DAY_START) ? DAY_START : at, acts, opps);
  return free && toMin(free) + q.dur <= DAY_END ? free : null;
}
/** The people who can take the task on `day`, the best first: fewest tasks that day, then fewest handovers received, then the name. */
export function hoRank(names: readonly string[], day: string, s: LeaveState, acts: readonly Activity[]): string[] {
  const load = (n: string) => acts.filter((a) => a.state !== 'done' && a.rm === n && a.due === day).length;
  const got = (n: string) => s.items.filter((h) => h.status !== 'closed' && h.to === n).length;
  return names.filter((n) => !isAway(s, n, day)).sort((x, y) => load(x) - load(y) || got(x) - got(y) || x.localeCompare(y));
}

/** Plans every high priority task whose doer is away on its date. Planning twice makes nothing new. */
export function hoPlan(s: LeaveState, c: HoCtx): { state: LeaveState; made: Handover[] } {
  let state = s; const work = [...c.acts], made: Handover[] = [];
  const order = [...work].sort((a, b) => (a.due + a.at + a.id).localeCompare(b.due + b.at + b.id));
  for (const a of order) {
    const o = c.opps[a.oi], old = state.items.find((h) => h.act === a.id && h.status !== 'closed');
    if (!o || o.pri !== 'high' || a.state === 'done' || a.due < c.today || !isAway(state, a.rm, a.due) || old?.status === 'rejected') continue;
    const from = old ? old.from : a.rm, wasDue = old ? old.wasDue : a.due, wasAt = old ? old.wasAt : a.at, no = old ? old.no : [];
    const rest = { ...state, items: state.items.filter((h) => h.act !== a.id) };
    const end = absenceOn(state, from, a.due)?.to ?? a.due, team = hoTeam(c.org, from).filter((n) => !no.includes(n));
    let found: { to: string; due: string; at: string } | null = null;
    for (let day = a.due; !found && day <= end; day = addDay(day, 1)) {
      if (!isWorkingDay(day)) continue;
      for (const n of hoRank(team, day, rest, work)) { const at = hoSlot(a, n, day, work, c.opps); if (at) { found = { to: n, due: day, at }; break; } }
    }
    if (!found && old?.status === 'none') continue;
    // nobody can take over from a substitute who is away too: the task goes back to its first doer, where the Branch Manager finds it
    if (!found && old) work[work.findIndex((x) => x.id === a.id)] = { ...a, rm: from, due: wasDue, at: wasAt };
    const item: Handover = { act: a.id, from, owner: old ? old.owner : o.rm, to: found?.to ?? '', due: found?.due ?? wasDue, at: found?.at ?? wasAt, wasDue, wasAt, made: c.today, status: found ? 'active' : 'none', no };
    state = { ...rest, items: [...rest.items, item] }; made.push(item);
    if (found) work[work.findIndex((x) => x.id === a.id)] = { ...a, rm: found.to, due: found.due, at: found.at };
  }
  return { state, made };
}

const moved = (a: Activity, rm: string, due: string, at: string): Activity => (a.rm === rm && a.due === due && a.at === at ? a : { ...a, rm, due, at });
/** The activities as they are with the handovers of the state: used after a load and after a plan. */
export function hoApply(s: LeaveState, acts: readonly Activity[]): Activity[] {
  return acts.map((a) => { const h = s.items.find((x) => x.act === a.id && (x.status === 'active' || x.status === 'rejected')); return h && a.state !== 'done' ? moved(a, h.to, h.due, h.at) : a; });
}
/** The activities of handovers that were given back: the first doer, date and time again. */
export function hoRestore(acts: readonly Activity[], back: readonly Handover[]): Activity[] {
  return acts.map((a) => { const h = back.find((x) => x.act === a.id); return h && a.state !== 'done' ? moved(a, h.from, h.wasDue, h.wasAt) : a; });
}
/** Keeps the records in step with what happened to the tasks: done closes, a new date is remembered, a new owner of the opportunity (the Branch Manager assigned it) takes the task along. */
export function hoSync(s: LeaveState, acts: readonly Activity[], opps: readonly Opportunity[]): { state: LeaveState; acts: Activity[] } {
  const next = [...acts], items: Handover[] = [];
  for (const h of s.items) {
    const i = next.findIndex((a) => a.id === h.act), a = next[i];
    if (!a || h.status === 'closed') { items.push(h); continue; }
    if (a.state === 'done') { items.push({ ...h, status: 'closed' }); continue; }
    const owner = opps[a.oi]?.rm ?? h.owner;
    if (owner !== h.owner) {
      next[i] = moved(a, owner, a.due, a.at);
      if (h.status !== 'none') items.push({ ...h, status: 'closed' });
      continue;
    }
    if (h.status === 'none') { if (a.rm === h.from) items.push(h); continue; }
    if (a.rm !== h.to) { items.push({ ...h, status: 'closed' }); continue; }
    items.push(a.due === h.due && a.at === h.at ? h : { ...h, due: a.due, at: a.at, touched: true });
  }
  const same = items.length === s.items.length && items.every((h, i) => h === s.items[i]);
  return { state: same ? s : { ...s, items }, acts: next };
}
/** What a substitute may look at while a handed task is not done: the opportunity and the customer, nothing more. */
export function hoGuest(s: LeaveState, acts: readonly Activity[], opps: readonly Opportunity[], name: string): { opps: Set<string>; cids: Set<string> } {
  const out = { opps: new Set<string>(), cids: new Set<string>() };
  for (const h of s.items) {
    if ((h.status !== 'active' && h.status !== 'rejected') || h.to !== name) continue;
    const a = acts.find((x) => x.id === h.act), o = a && a.state !== 'done' ? opps[a.oi] : undefined;
    if (o) { out.opps.add(o.id); out.cids.add(o.cid); }
  }
  return out;
}

/** The follow-up of a handed task belongs to the person who had it first (it is planned again when it falls inside the absence). */
export function hoFollowUp(s: LeaveState, actId: string, fu: Activity): Activity {
  const h = s.items.find((x) => x.act === actId && (x.status === 'active' || x.status === 'rejected'));
  return h && fu.rm === h.to ? { ...fu, rm: h.from } : fu;
}
/** Plans on the data of the app: stores the records and puts them on the activities. Returns the new records. */
export function hoRun(d: { leave: LeaveState; seed: { ACTS: Activity[]; OPPS: Opportunity[] } }, org: readonly OrgUser[], today: string): Handover[] {
  const r = hoPlan(d.leave, { acts: d.seed.ACTS, opps: d.seed.OPPS, org, today });
  if (!r.made.length) return [];
  d.leave = r.state; d.seed = { ...d.seed, ACTS: hoApply(r.state, hoRestore(d.seed.ACTS, r.made.filter((h) => h.status === 'none'))) };
  return r.made;
}
/** The activity log keeps each task that was handed to someone (rule HO-06). */
export const hoLogs = (made: readonly Handover[]) => made.filter((h) => h.status === 'active').map((h) => ({ cat: 'biz' as const, a: 'handover', o: { t: 'act', id: h.act }, m: { from: h.from, to: h.to } }));
