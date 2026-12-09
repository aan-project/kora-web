// Rule guards (owner 2026-12-08, HO-01 to HO-04): high priority tasks of an RM who is away are shared out among the present RMs of the same Branch Manager. A failing test here means a rule is broken: do not weaken it.
import { describe, expect, it } from 'vitest';
import type { Activity, Opportunity } from '../../../src/domain/data/types';
import { DEMO_ORG } from '../../../src/domain/org/demo';
import { absenceErr, cleanLeave, emptyLeave, isAway, isWorkingDay, removeAbsence, saveAbsence, type LeaveState } from '../../../src/domain/handover/leave';
import { hoApply, hoGuest, hoPlan, hoRestore, hoSync } from '../../../src/domain/handover/plan';

const TODAY = '2026-10-03';   // a Saturday; 10-05 to 10-09 are Monday to Friday
const A = 'Andi Wijaya', B = 'Dewi Lestari', C = 'Maya Putri', D = 'Rizky Pratama';
const opp = (i: number, pri = 'high', rm = A): Opportunity => ({ id: 'OPP-' + i, cid: 'CUS-' + i, pri, rm, status: 'in_progress' } as unknown as Opportunity);
const act = (i: number, due: string, at: string, rm = A, o: Partial<Activity> = {}): Activity => ({ id: 'ACT-' + i, oi: i, ch: 'phone', due, at, state: 'open', rm, created: TODAY, outcome: '', title: '', notes: '', ...o });
const away = (s: LeaveState, rm: string, from: string, to: string) => saveAbsence(s, { rm, type: 'leave', from, to }, TODAY).state;
const ctx = (acts: Activity[], opps: Opportunity[]) => ({ acts, opps, org: DEMO_ORG, today: TODAY });
const counts = (l: { to: string }[]) => l.reduce<Record<string, number>>((m, h) => ({ ...m, [h.to]: (m[h.to] ?? 0) + 1 }), {});
const four = () => { const opps = [0, 1, 2, 3].map((i) => opp(i)); return { opps, acts: ['09:00', '10:00', '11:00', '13:00'].map((t, i) => act(i, '2026-10-05', t)) }; };
const week = () => away(emptyLeave(), A, '2026-10-05', '2026-10-09');

describe('Who gets the tasks (HO-01)', () => {
  it('[HO-01] four high tasks of one day go to the three present RMs: two, one and one; the time stays when it is free', () => {
    const { opps, acts } = four(), r = hoPlan(week(), ctx(acts, opps));
    expect(counts(r.made)).toEqual({ [B]: 2, [C]: 1, [D]: 1 });
    expect(r.made.map((h) => h.at)).toEqual(['09:00', '10:00', '11:00', '13:00']);
    expect(r.made.every((h) => h.from === A && h.status === 'active' && h.due === '2026-10-05')).toBe(true);
  });
  it('[HO-01] only high priority, unfinished tasks dated inside the absence and not before today move', () => {
    const opps = [opp(0, 'medium'), opp(1), opp(2), opp(3)];
    const acts = [act(0, '2026-10-05', '09:00'), act(1, '2026-10-12', '09:00'), act(2, '2026-10-05', '09:00', A, { state: 'done' }), act(3, '2026-10-02', '09:00')];
    expect(hoPlan(away(emptyLeave(), A, '2026-10-01', '2026-10-09'), ctx(acts, opps)).made).toEqual([]);
  });
  it('[HO-01] planning again makes nothing new', () => {
    const { opps, acts } = four(), r = hoPlan(week(), ctx(acts, opps));
    expect(hoPlan(r.state, ctx(hoApply(r.state, acts), opps)).made).toEqual([]);
  });
  it('[HO-01] a substitute who is then entered as away gives the task to another person', () => {
    const opps = [opp(0)], acts = [act(0, '2026-10-05', '09:00')], r = hoPlan(week(), ctx(acts, opps));
    const s = away(r.state, B, '2026-10-05', '2026-10-05'), again = hoPlan(s, ctx(hoApply(s, acts), opps));
    expect(again.made.map((h) => [h.to, h.from])).toEqual([[C, A]]); expect(again.state.items).toHaveLength(1);
  });
});
describe('Time and day (HO-02)', () => {
  it('[HO-02] a clash moves the task to the next free time of the same day', () => {
    const opps = [opp(0), opp(1, 'low', B), opp(2, 'low', C), opp(3, 'low', D)];
    const acts = [act(0, '2026-10-05', '10:00'), act(1, '2026-10-05', '10:00', B), act(2, '2026-10-05', '10:00', C), act(3, '2026-10-05', '10:00', D)];
    expect(hoPlan(week(), ctx(acts, opps)).made.map((h) => [h.to, h.due, h.at])).toEqual([[B, '2026-10-05', '10:30']]);
  });
  it('[HO-02] a person who is full until 17:00 is passed over', () => {
    const opps = [opp(0), opp(1, 'low', B)], acts = [act(0, '2026-10-05', '16:30'), act(1, '2026-10-05', '16:00', B, { dur: 60 })];
    expect(hoPlan(week(), ctx(acts, opps)).made.map((h) => [h.to, h.at])).toEqual([[C, '16:30']]);
  });
  it('[HO-02] a Saturday task goes to the next working day of the absence', () => {
    const r = hoPlan(away(emptyLeave(), A, '2026-10-03', '2026-10-06'), ctx([act(0, '2026-10-03', '14:00')], [opp(0)]));
    expect(r.made.map((h) => [h.due, h.at, h.wasDue])).toEqual([['2026-10-05', '14:00', '2026-10-03']]);
    expect([isWorkingDay('2026-10-03'), isWorkingDay('2026-10-04'), isWorkingDay('2026-10-05')]).toEqual([false, false, true]);
  });
  it('[HO-02] nobody present: the task stays and is marked for the Branch Manager', () => {
    let s = week(); for (const n of [B, C, D]) s = away(s, n, '2026-10-05', '2026-10-09');
    const acts = [act(0, '2026-10-05', '09:00')], r = hoPlan(s, ctx(acts, [opp(0)]));
    expect(r.state.items.map((h) => [h.status, h.to])).toEqual([['none', '']]);
    expect(hoApply(r.state, acts)).toEqual(acts); expect(hoPlan(r.state, ctx(acts, [opp(0)])).made).toEqual([]);
  });
});
describe('Absence data (HO-03)', () => {
  it('[HO-03] the end is not before the start, two absences of one person do not overlap, every field is required', () => {
    const s = week(), a = { rm: A, type: 'sick' as const, from: '2026-10-12', to: '2026-10-13' };
    expect(absenceErr(a, s)).toBe(''); expect(absenceErr({ ...a, to: '2026-10-09' }, s)).toBe('ab.err.order');
    expect(absenceErr({ ...a, from: '2026-10-09', to: '2026-10-12' }, s)).toBe('ab.err.overlap'); expect(absenceErr({ ...a, from: '' }, s)).toBe('ab.err.req');
    expect(absenceErr({ ...a, from: '2026-10-05', to: '2026-10-07' }, s, s.absences[0]!.id)).toBe('');
    expect([isAway(s, A, '2026-10-07'), isAway(s, A, '2026-10-10'), isAway(s, B, '2026-10-07')]).toEqual([true, false, false]);
  });
  it('[HO-03] a deleted absence gives back the untouched future tasks', () => {
    const { opps, acts } = four(), r = hoPlan(week(), ctx(acts, opps)), moved = hoApply(r.state, acts);
    const out = removeAbsence(r.state, r.state.absences[0]!.id, TODAY);
    expect(out.back).toHaveLength(4); expect(out.state.items).toEqual([]); expect(hoRestore(moved, out.back)).toEqual(acts);
  });
  it('[HO-03] a damaged or newer stored value is read as no absence', () => {
    for (const bad of ['x', null, { v: 9, absences: [{}] }, { v: 1, absences: 'x', items: null }]) expect(cleanLeave(bad)).toEqual(emptyLeave());
  });
});
describe('What follows the task (HO-04)', () => {
  const one = () => { const opps = [opp(0)], acts = [act(0, '2026-10-05', '09:00')], r = hoPlan(week(), ctx(acts, opps)); return { opps, state: r.state, acts: hoApply(r.state, acts) }; };
  it('[HO-04] only the activity changes: the opportunity keeps its owner; the substitute may see it and its customer while the task is not done', () => {
    const { opps, state, acts } = one();
    expect([acts[0]!.rm, opps[0]!.rm]).toEqual([B, A]);
    expect([[...hoGuest(state, acts, opps, B).opps], [...hoGuest(state, acts, opps, B).cids]]).toEqual([['OPP-0'], ['CUS-0']]);
    expect(hoGuest(state, acts, opps, C).opps.size).toBe(0);
    expect(hoGuest(state, [{ ...acts[0]!, state: 'done' }], opps, B).opps.size).toBe(0);
  });
  it('[HO-04] a finished task closes the handover; a rescheduled one is remembered', () => {
    const { opps, state, acts } = one();
    expect(hoSync(state, [{ ...acts[0]!, state: 'done' }], opps).state.items[0]!.status).toBe('closed');
    expect(hoSync(state, [{ ...acts[0]!, due: '2026-10-06', at: '11:00' }], opps).state.items[0]).toMatchObject({ due: '2026-10-06', at: '11:00', status: 'active' });
  });
  it('[HO-04] an opportunity the Branch Manager assigns again takes the task along and closes the handover', () => {
    const { opps, state, acts } = one(), r = hoSync(state, acts, [{ ...opps[0]!, rm: D }]);
    expect(r.state.items[0]!.status).toBe('closed'); expect(r.acts[0]!.rm).toBe(D);
  });
});
