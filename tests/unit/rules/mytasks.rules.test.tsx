// Rule guards (owner 2026-12-01): open and follow-up are ONE count, My Tasks (AS-01, AS-02). A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { actCounts, actStatItems, aBase, applyActStat, ATABS, aStatus, initialActList, inTab } from '../../../src/domain/activities';
import { createSeed } from '../../../src/domain/data/seed';
import { navCount } from '../../../src/domain/roles/nav';

const D = createSeed(), RMS = [...new Set(D.ACTS.map((a) => a.rm))];
const rm = RMS.find((n) => D.ACTS.some((a) => a.rm === n && a.state === 'followup' && aStatus(a) === 'followup')) ?? RMS[0]!;
const base = aBase(D.ACTS, 'rm', rm, {});

describe('My Tasks (AS-01)', () => {
  it('[AS-01] the cards are Total, My Tasks, Completed and Overdue; My Tasks is open + follow-up and the three groups add up to Total', () => {
    const items = actStatItems(base, initialActList()), by = Object.fromEntries(items.map((s) => [s.k, s]));
    expect(items.map((s) => s.k)).toEqual(['a:all', 'a:tasks', 'a:done', 'a:over']); expect(ATABS).toEqual(['tasks', 'done', 'over']);
    const open = base.filter((a) => aStatus(a) === 'open').length, fu = base.filter((a) => aStatus(a) === 'followup').length;
    expect(fu).toBeGreaterThan(0); expect(by['a:tasks']!.n).toBe(open + fu); expect(by['a:all']!.n).toBe(base.length);
    expect(by['a:tasks']!.n + by['a:done']!.n + by['a:over']!.n).toBe(by['a:all']!.n);
    for (const k of ['a:tasks', 'a:done', 'a:over']) expect(by[k]!.pct).toBe(Math.round(by[k]!.n / base.length * 100)); expect(by['a:all']!.pct).toBe(100);
    expect(actCounts(base).tasks).toBe(open + fu);
  });
  it('[AS-01] the card My Tasks narrows the list to open and follow-up rows (the badge of a row still tells which); a stored tab `fu` opens My Tasks', () => {
    const rows = base.filter((a) => inTab(a, 'tasks')); expect(rows.length).toBe(actCounts(base).tasks); expect(new Set(rows.map(aStatus))).toEqual(new Set(['open', 'followup']));
    expect(base.filter((a) => inTab(a, 'fu' as never)).length).toBe(rows.length);
    const A = applyActStat(initialActList(), 'tasks'); expect(A.tab).toBe('tasks'); expect(applyActStat({ ...initialActList(), tab: 'fu' as never }, 'tasks').tab).toBe('all');
  });
  it('[AS-01] the text of the card Follow-ups and of the tab is gone from both languages', () => {
    for (const l of ['en', 'id']) expect(readFileSync(`src/i18n/${l}.json`, 'utf8')).not.toContain('"act.tab.fu"');
    expect(readFileSync('src/domain/activities/list.ts', 'utf8')).not.toContain("'a:fu'");
  });
});
describe('Count on the menu Activities (AS-02)', () => {
  it('[AS-02] the count is the open and follow-up activities of the scope: the same number as the card My Tasks', () => {
    expect(navCount('activities', 'rm', rm, D.OPPS, D.ACTS)).toBe(actCounts(base).tasks);
    const sup = 'Yohanes Setiawan', sb = aBase(D.ACTS, 'sup', sup, {}); expect(navCount('activities', 'sup', sup, D.OPPS, D.ACTS)).toBe(actCounts(sb).tasks);
  });
});
