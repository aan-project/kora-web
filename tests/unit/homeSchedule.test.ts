// M6 slice 6.4: the Home calendar, schedule and reminder logic equals the frozen prototype (baseline/golden/home-schedule.json, fixed clock).
import { foldAsg, normAs } from './helpers/canon';
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/home-schedule.json';
import { TODAY } from '../../src/domain/data';
import { calSelect, hm, initialCal, isNow, tmin } from '../../src/domain/home';
import { initials } from '../../src/domain/home';
import { calResults, clockMin, navResults, railRows, whoResult } from './helpers/schedFixture';

const d = golden.data, clock = golden.meta.clock;
describe('calendar', () => {
  it('month grids (whole weeks, Sunday first, leap February included)', () => { expect(calResults(d.cal.map((c) => [c[0], c[1]] as number[]))).toEqual(d.cal); });
  it('month navigation wraps the year', () => { expect(navResults(d.nav.map((n) => [n[0], n[1], n[2]] as number[]))).toEqual(d.nav); });
  it('initial state and day selection', () => {
    expect(initialCal()).toEqual({ y: 2026, m: 9, sel: TODAY }); expect(calSelect('2027-02-14')).toEqual({ sel: '2027-02-14', y: 2027, m: 1 });
  });
});
describe.each(['rm', 'sup', 'rm-noact'] as const)('schedule for %s', (who) => {
  const [days, free] = (d.who as Record<string, unknown[]>)[who] as [{ days: string[]; dots: unknown[]; my: string[] }, unknown[]];
  const got = whoResult(who, clock);
  it('own activity list, dots and day lists over 45 days', () => { expect(got[0]).toEqual(days); });
  it('next free slot and greeting at 9 clock readings', () => { expect(got[1]).toEqual(free); });
});
describe('reminders (rail)', () => {
  it.each(Object.keys(d.rail))('%s', (key) => {
    const [lang, hhmi] = key.split('/'), [h, mi] = hhmi.split(':').map(Number);
    const rows = (d.rail as Record<string, string[][]>)[key];
    expect(foldAsg(JSON.parse(normAs(JSON.stringify(railRows(lang as 'en' | 'id', h, mi)))))).toEqual(foldAsg(JSON.parse(normAs(JSON.stringify(rows.map((r) => [r[0], r[1]]))))));   // AS-05: Task is the prototype's Activity
  });
});
describe('small helpers', () => {
  it('time text', () => { expect([hm(0), hm(570), hm(1019)]).toEqual(['00:00', '09:30', '16:59']); expect([tmin(), tmin('10:45'), tmin('00:05')]).toEqual([540, 645, 5]); });
  it('the "now" row: today, not done, inside the slot', () => {
    const a = { id: 'x', oi: 0, ch: 'phone', due: TODAY, at: '10:00', state: 'planned', rm: '', created: '', outcome: '', title: '', notes: '' } as never;
    expect([isNow(a, TODAY, 600), isNow(a, TODAY, 629), isNow(a, TODAY, 630), isNow(a, '2026-10-04', 600), isNow({ ...(a as object), state: 'done' } as never, TODAY, 600)]).toEqual([true, true, false, false, false]);
  });
  it('initials', () => { expect([initials('Andi Wijaya'), initials('maya'), initials(''), initials(null)]).toEqual(['AW', 'M', '?', '?']); expect(clockMin(10, 15)).toBe(615); });
});
