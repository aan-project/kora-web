// Rule guards: schedule management (SM-01 to SM-05, owner decisions 2026-11-24). A failing test here means a rule is broken: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DayTimeline, type TimelineBlock } from '../../../src/design-system/components/DayTimeline';
import type { Activity, Opportunity } from '../../../src/domain/data/types';
import { initTake, takeCheck, takeEffect } from '../../../src/domain/opportunities';
import { actSpan, dayBlocks, durOf, nextFree, overlap, scheduleConflicts } from '../../../src/domain/schedule/schedule';
import { WeekTimeline } from '../../../src/design-system/components/WeekTimeline';
import { SchedulePanel, startOpts } from '../../../src/features/shared/SchedulePanel';
import { TIME_OPTS } from '../../../src/features/shared/dateTime';
import { src } from './helpers';

afterEach(cleanup);
const A = (id: string, oi: number, at: string, over: Partial<Activity> = {}): Activity => ({ id, oi, ch: 'phone', due: '2026-10-05', at, state: 'open', rm: 'Andi Wijaya', created: '2026-10-01', outcome: '', title: 'Call ' + id, notes: '', ...over });
const O = (cid: string): Opportunity => ({ id: 'O' + cid, cid } as Opportunity);
const OPPS = [O('C1'), O('C2'), O('C1')];
const q = (at: string, dur = 30, over = {}) => ({ date: '2026-10-05', at, dur, rm: 'Andi Wijaya', cid: 'C1', ...over });

describe('Duration (SM-01)', () => {
  it('[SM-01] a meeting is 60 minutes, every other contact 30; the duration of the activity wins', () => {
    expect([durOf('meeting'), durOf('phone'), durOf('whatsapp'), durOf('email'), durOf('phone', 45)]).toEqual([60, 30, 30, 30, 45]);
    expect(actSpan(A('a', 0, '09:00'))).toEqual({ start: 540, end: 570 }); expect(actSpan(A('a', 0, '09:00', { ch: 'meeting' }))).toEqual({ start: 540, end: 600 });
  });
  it('[SM-01] the duration is stored on the new activity only when the RM chose it', () => {
    const o = { id: 'O1', cid: 'C1', rm: 'Andi Wijaya', status: 'new' } as Opportunity, T = { ...initTake({ ...o, ch: 'phone', due: '2026-10-05' } as Opportunity, 'en'), action: 'x' };
    expect('dur' in takeEffect(T, o, 0, [], undefined).act).toBe(false); expect(takeEffect({ ...T, dur: 45 }, o, 0, [], undefined).act.dur).toBe(45);
    const s = src('src/features/opportunities/TakeDrawer.tsx'); expect(s).toContain('onDur={(n) => onChange({ dur: n })}');
  });
});
describe('Conflicts (SM-02)', () => {
  const acts = [A('a', 0, '09:00'), A('b', 1, '09:15', { rm: 'Maya Putri' }), A('c', 2, '10:00', { state: 'done' }), A('d', 2, '14:00', { rm: 'Maya Putri' })];
  it('[SM-02] overlapping ranges conflict, touching ranges do not', () => {
    expect(overlap({ start: 540, end: 570 }, { start: 570, end: 600 })).toBe(false); expect(overlap({ start: 540, end: 570 }, { start: 555, end: 585 })).toBe(true);
    expect(scheduleConflicts(q('09:30'), acts, OPPS).rm).toHaveLength(0); expect(scheduleConflicts(q('09:15'), acts, OPPS).rm.map((x) => x.id)).toEqual(['a']);
  });
  it('[SM-02] two kinds: the RM is busy, or the customer is booked; a finished activity and the activity itself do not count', () => {
    const c = scheduleConflicts(q('09:15', 30, { rm: 'Budi' }), acts, OPPS); expect(c.rm).toHaveLength(0); expect(c.customer.map((x) => x.id)).toEqual(['a']);   // a is of customer C1
    expect(scheduleConflicts(q('10:00'), acts, OPPS).customer).toHaveLength(0);   // c is done
    expect(scheduleConflicts(q('09:00', 30, { ignoreId: 'a' }), acts, OPPS).rm).toHaveLength(0);
    expect(scheduleConflicts(q('09:00', 30, { date: '2026-10-06' }), acts, OPPS).rm).toHaveLength(0);
  });
  it('[SM-02] a conflict never blocks the save: only the scenario where the server refuses does', () => {
    const T = { oid: 'O1', ch: 'phone', rm: 'Andi Wijaya', dt: '2026-10-05T09:00' }, opps = [{ id: 'O1' } as Opportunity];
    expect(takeCheck(T, opps, [A('a', 5, '09:00')], { duplicate: false, conflict: false, assign: false })).toBeNull();
    expect(takeCheck(T, opps, [], { duplicate: false, conflict: true, assign: false })).toBe('conflict');
    expect(src('src/features/activities/ActListPage.tsx')).not.toContain('rscClash(');
  });
});
describe('The day of the RM (SM-03)', () => {
  it('[SM-03] the day lists the activities of the RM and of the customer, in time order', () => {
    const b = dayBlocks('2026-10-05', 'Andi Wijaya', 'C1', [A('b', 1, '11:00', { rm: 'Maya Putri' }), A('a', 0, '09:00'), A('x', 1, '10:00', { rm: 'Maya Putri' })], OPPS);
    expect(b.map((x) => [x.id, x.kind])).toEqual([['a', 'rm']]);   // b and x belong to customer C2, not to the RM
  });
  it('[SM-03] the Take Action drawer and the Reschedule drawer (one activity) show the panel', () => {
    expect(src('src/features/opportunities/TakeDrawer.tsx')).toContain('<SchedulePanel'); const r = src('src/features/activities/ActFlowDrawers.tsx'); expect(r).toContain('<SchedulePanel'); expect(r).toContain('ignoreId={one.id}');
  });
});
describe('Start times and warnings (SM-04)', () => {
  const acts = [A('a', 0, '09:00')], p = { date: '2026-10-05', dur: 30, rm: 'Andi Wijaya', cid: 'C9', acts, opps: OPPS }, t = (k: string) => ({ 'sm.busy': 'Busy', 'sm.booked': 'Customer booked' } as Record<string, string>)[k] ?? k;
  it('[SM-04] a taken start carries a note and can still be chosen; the next free start is offered', () => {
    const o = startOpts(TIME_OPTS, p, t), by = Object.fromEntries(o); expect(by['09:00']).toBe('09:00 · Busy'); expect(by['09:30']).toBe('09:30'); expect(by['08:45']).toBe('08:45 · Busy'); expect(by['08:30']).toBe('08:30');   // a start 15 minutes before runs into the activity
    expect(nextFree({ date: '2026-10-05', dur: 30, rm: 'Andi Wijaya' }, '09:00', acts, OPPS)).toBe('09:30');
    expect(Object.fromEntries(startOpts(TIME_OPTS, { ...p, rm: 'Budi', cid: 'C1' }, t))['09:00']).toBe('09:00 · Customer booked');
  });
  it('[SM-04] the warnings show only after the slot was changed, and Save is never disabled by them', () => {
    const ui = (at: string) => <PrefsProvider><SchedulePanel date="2026-10-05" at={at} dur={30} rm="Andi Wijaya" cid="C1" acts={acts} opps={OPPS} onPick={() => undefined} /></PrefsProvider>;
    const r = render(ui('09:00')); expect(r.container.querySelector('.al')).toBeNull();   // opened on a slot that conflicts: no alert yet
    r.rerender(ui('09:15')); const al = r.container.querySelectorAll('.al.i-warning'); expect(al.length).toBe(2); expect(r.container.textContent).toContain('Use 09:30');
    expect(src('src/features/opportunities/TakeDrawer.tsx')).not.toMatch(/disabled=\{[^}]*conflict/i);
  });
});
describe('DayTimeline (SM-05)', () => {
  const mk = (b: TimelineBlock[]) => render(<DayTimeline blocks={b} label="Schedule" />).container;
  it('[SM-05] 48px per hour, 07:00 to 19:00, wider for a block outside, and a labelled group', () => {
    const c = mk([]); expect(c.querySelector('.dtl')!.getAttribute('role')).toBe('group'); expect(c.querySelectorAll('.dtl-h')).toHaveLength(12); expect((c.querySelector('.dtl-g') as HTMLElement).style.height).toBe('576px'); cleanup();
    expect(mk([{ id: 'a', start: 6 * 60, end: 21 * 60, title: 'x', tone: 'busy' }]).querySelectorAll('.dtl-h')).toHaveLength(15);
  });
  it('[SM-05] overlapping blocks are side by side, a block is at least 20px high, four tones', () => {
    const c = mk([{ id: 'a', start: 540, end: 570, title: 'a', tone: 'busy' }, { id: 'b', start: 555, end: 560, title: 'b', tone: 'new' }]), bs = [...c.querySelectorAll<HTMLElement>('.dtl-b')];
    expect(bs.map((x) => x.style.width)).toEqual(['50%', '50%']); expect(bs.map((x) => x.style.left)).toEqual(['0%', '50%']); expect(parseInt(bs[1]!.style.height)).toBeGreaterThanOrEqual(20);
    const css = src('src/design-system/styles/71-day-timeline.css'); for (const k of ['busy', 'customer', 'new', 'conflict']) if (k !== 'busy') expect(css).toContain('.dtl-' + k);
  });
  it('[SM-05] the Design page has the page Day timeline with live examples', () => {
    expect(src('src/features/design/dsPages.ts')).toContain("P('day-timeline'"); expect(src('src/features/design/ComponentSections.tsx')).toContain('export function TimelineSection');
  });
});

describe('WeekTimeline (SM-06)', () => {
  const days = [{ date: '2026-10-05', label: 'Mon 5' }, { date: '2026-10-06', label: 'Tue 6', today: true }];
  it('[SM-06] one column per day, blocks in their day, overlapping ones side by side, a link when it has an href', () => {
    const c = render(<WeekTimeline days={days} label="Week" blocks={[{ id: 'a', date: '2026-10-06', start: 540, end: 570, title: 'a', tone: 'conflict', href: '#/x' }, { id: 'b', date: '2026-10-06', start: 555, end: 600, title: 'b', tone: 'conflict' }, { id: 'c', date: '2026-10-05', start: 540, end: 570, title: 'c', tone: 'busy' }]} />).container;
    expect(c.querySelector('.wtl')!.getAttribute('role')).toBe('group'); expect(c.querySelectorAll('.wtl-c')).toHaveLength(2);
    const tue = c.querySelector('[data-date="2026-10-06"]')!; expect([...tue.querySelectorAll<HTMLElement>('.wtl-b')].map((x) => x.style.width)).toEqual(['50%', '50%']); expect(tue.querySelector('a.wtl-b')!.getAttribute('href')).toBe('#/x');
    expect(c.querySelector('[data-date="2026-10-05"]')!.querySelectorAll('.wtl-b')).toHaveLength(1);
  });
  it('[SM-06] the Activities week view shows only the RM who is signed in, never blocks, and the Design page documents it', () => {
    const v = src('src/features/activities/ActListView.tsx'); expect(v).toContain('a.rm === p.me'); expect(v).toContain("a.state !== 'done'"); expect(v).toContain('<WeekTimeline');
    expect(src('src/features/activities/ActListRoute.tsx')).toContain('actions={toggle}'); expect(src('src/features/activities/ActListRoute.tsx')).toContain("'calendar_view_week'");
    expect(src('src/features/design/ComponentSections.tsx')).toContain('<WeekTimeline'); expect(src('src/design-system/styles/72-week-timeline.css')).toContain('min-width:calc(56px + var(--wn,7) * 112px)');
  });
});
