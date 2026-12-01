// Rule guards (owner 2026-12-01): no Assigned status (OS-01), one open activity per opportunity and Change next step (OS-02), an opportunity that waits for its activity leaves the Home lists (OS-03). A failing test here means a rule is broken: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { createSeed, seedCfg } from '../../../src/domain/data/seed';
import { TODAY, dAdd } from '../../../src/domain/data/dates';
import { isActive } from '../../../src/domain/data/derive';
import { BADGE_MAP } from '../../../src/domain/badgeIcons';
import { KB_STATUSES, asgApply, editTake, initTake, openActOf, takeCheck, takeEffect } from '../../../src/domain/opportunities';
import { navCount } from '../../../src/domain/roles/nav';
import { rmHomeSets } from '../../../src/domain/home/rmHome';
import type { Activity } from '../../../src/domain/data/types';

const ORACLE = seedCfg.assigned;
afterEach(() => { seedCfg.assigned = ORACLE; });

describe('No Assigned status (OS-01)', () => {
  it('[OS-01] the opportunities the prototype had as Assigned are New, no status is Assigned, and the Kanban has five columns', () => {
    seedCfg.assigned = 'new';
    const S = createSeed(), seen = new Set(S.OPPS.map((o) => o.status as string));
    expect(seen.has('assigned')).toBe(false); expect(S.OPPS[0]!.status).toBe('new'); expect(seen.has('new')).toBe(true); expect(seen.has('in_progress')).toBe(true);
    expect([...KB_STATUSES]).toEqual(['new', 'in_progress', 'completed', 'dismissed', 'expired']); expect(Object.keys(BADGE_MAP.oppStatus!)).not.toContain('assigned');
    expect(S.OPPS.filter((o) => isActive(o)).length).toBe(S.OPPS.filter((o) => o.status === 'new' || o.status === 'in_progress').length);
  });
  it('[OS-01] assigning changes the owner and the open activities, never the status; the menu count is the New opportunities', () => {
    seedCfg.assigned = 'new';
    const S = createSeed(), o = S.OPPS.find((x) => x.status === 'new')!, other = S.OPPS.find((x) => x.rm !== o.rm)!.rm;
    const r = asgApply({ ids: [o.id], rm: other }, S.OPPS, S.ACTS); expect(r.err).toBe('');
    const after = r.opps.find((x) => x.id === o.id)!; expect(after.rm).toBe(other); expect(after.status).toBe('new');
    const rm = S.OPPS[0]!.rm; expect(navCount('opportunities', 'rm', rm, S.OPPS, S.ACTS)).toBe(S.OPPS.filter((x) => x.rm === rm && x.status === 'new').length);
  });
});

describe('One open activity, Change next step (OS-02)', () => {
  const S = createSeed(), o = S.OPPS.find((x) => x.status === 'new')!, oi = S.OPPS.indexOf(o);
  const base = initTake(o, 'en'), T0 = { ...base, dt: '2099-01-01T08:00', ch: 'phone', action: 'Call the customer' };
  it('[OS-02] the first Take Action makes the activity; the next one has the form filled from it and changes THAT activity (same id, one more entry nowhere)', () => {
    const acts0 = S.ACTS.filter((a) => a.oi !== oi), e1 = takeEffect(T0, o, oi, acts0, undefined); expect(e1.before).toBeUndefined(); expect(e1.status).toBe('in_progress');
    const acts1 = [...acts0, e1.act], open = openActOf(o, S.OPPS, acts1)!; expect(open.id).toBe(e1.act.id);
    const T1 = editTake({ ...base, ch: 'email' }, open); expect([T1.editId, T1.action, T1.ch, T1.dt]).toEqual([open.id, 'Call the customer', 'phone', '2099-01-01T08:00']);
    const e2 = takeEffect({ ...T1, ch: 'whatsapp', dt: '2099-01-09T10:30', action: 'Send the brochure' }, { ...o, status: 'in_progress' }, oi, acts1, undefined);
    expect(e2.act.id).toBe(open.id); expect(e2.before).toEqual(open); expect([e2.act.ch, e2.act.due, e2.act.at, e2.act.title]).toEqual(['whatsapp', '2099-01-09', '10:30', 'Send the brochure']); expect(e2.act.state).toBe('open'); expect(e2.status).toBe('in_progress');
    const acts2 = acts1.map((a) => (a.id === e2.act.id ? e2.act : a)); expect(acts2.filter((a) => a.oi === oi && a.state !== 'done')).toHaveLength(1);
  });
  it('[OS-02] a second open activity is refused (duplicate); changing the open one and an opportunity without one are not; the old same-channel rule is gone', () => {
    const open: Activity = { id: 'ACT-9001', oi, ch: 'phone', due: '2099-01-01', at: '08:00', state: 'open', rm: o.rm, created: TODAY, outcome: '', title: 't', notes: '' };
    const fx = { duplicate: false, conflict: false, assign: false }, F = (editId?: string, ch = 'email') => takeCheck({ oid: o.id, ch, rm: o.rm, dt: '2099-01-05T09:00', ...(editId ? { editId } : {}) }, S.OPPS, [open], fx);
    expect(F()).toBe('duplicate'); expect(F('ACT-9001')).toBeNull(); expect(F('ACT-9001', 'phone')).toBeNull();
    expect(takeCheck({ oid: o.id, ch: 'phone', rm: o.rm, dt: '2099-01-05T09:00' }, S.OPPS, [{ ...open, state: 'done' }], fx)).toBeNull();
  });
});

describe('An opportunity that waits for its activity (OS-03)', () => {
  it('[OS-03] an opportunity whose open activity is dated after today is not in the Priority list of the RM Home; it is back on the day and when it is overdue', () => {
    const S = createSeed(), rm = 'Andi Wijaya', mine = S.OPPS.filter((x) => x.rm === rm && isActive(x)), top0 = rmHomeSets(rm, S.OPPS, S.ACTS, S.CUS, {}).top;
    const o = top0[0]!, oi = S.OPPS.indexOf(o), without = S.ACTS.filter((a) => !(a.oi === oi && a.state !== 'done')), mk = (due: string): Activity => ({ id: 'ACT-9002', oi, ch: 'phone', due, at: '09:00', state: 'open', rm, created: TODAY, outcome: '', title: 't', notes: '' });
    const ids = (acts: Activity[]) => rmHomeSets(rm, S.OPPS, acts, S.CUS, {}).top.map((x) => x.id);
    expect(mine.length).toBeGreaterThan(5); expect(ids([...without, mk(dAdd(7))])).not.toContain(o.id); expect(ids([...without, mk(TODAY)])).toContain(o.id); expect(ids([...without, mk(dAdd(-2))])).toContain(o.id); expect(ids([...without, { ...mk(dAdd(7)), state: 'done' }])).toContain(o.id);
    expect(rmHomeSets(rm, S.OPPS, [...without, mk(dAdd(7))], S.CUS, {}).A.length).toBe(rmHomeSets(rm, S.OPPS, without, S.CUS, {}).A.length);   // the count of active opportunities is not changed
  });
});
