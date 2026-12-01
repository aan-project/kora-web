// Rule guards (owner 2026-12-01): open, follow-up and overdue are ONE count, My Tasks (AS-01, AS-02). A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ABORD, aBadge, actCounts, actStatItems, aBase, applyActStat, ATABS, aStatus, initialActList, inTab } from '../../../src/domain/activities';
import { createSeed } from '../../../src/domain/data/seed';
import { BADGE_MAP } from '../../../src/domain/badgeIcons';
import { translate } from '../../../src/i18n';
import { navCount, navGroups, navKey } from '../../../src/domain/roles/nav';

const D = createSeed(), RMS = [...new Set(D.ACTS.map((a) => a.rm))];
const rm = RMS.find((n) => D.ACTS.some((a) => a.rm === n && a.state === 'followup' && aStatus(a) === 'followup')) ?? RMS[0]!;
const base = aBase(D.ACTS, 'rm', rm, {});

describe('To do (AS-01)', () => {
  it('[AS-01] the cards are Total, To do and Completed; To do is everything not done (open, follow-up and overdue) and To do + Completed = Total', () => {
    const items = actStatItems(base, initialActList()), by = Object.fromEntries(items.map((s) => [s.k, s]));
    expect(items.map((s) => s.k)).toEqual(['a:all', 'a:tasks', 'a:done']); expect(ATABS).toEqual(['tasks', 'done']);
    const left = (k: string) => base.filter((a) => aStatus(a) === k).length, notDone = left('open') + left('followup') + left('overdue');
    expect(left('followup')).toBeGreaterThan(0); expect(left('overdue')).toBeGreaterThan(0); expect(by['a:tasks']!.n).toBe(notDone); expect(by['a:all']!.n).toBe(base.length);
    expect(by['a:tasks']!.n + by['a:done']!.n).toBe(by['a:all']!.n);
    for (const k of ['a:tasks', 'a:done']) expect(by[k]!.pct).toBe(Math.round(by[k]!.n / base.length * 100)); expect(by['a:all']!.pct).toBe(100);
    expect(actCounts(base)).toEqual({ tasks: notDone, done: left('done') });
  });
  it('[AS-01] the card My Tasks narrows the list to every row that is not done (the badge of a row still tells which); a stored tab `fu` or `over` opens My Tasks', () => {
    const rows = base.filter((a) => inTab(a, 'tasks')); expect(rows.length).toBe(actCounts(base).tasks); expect(new Set(rows.map(aStatus))).toEqual(new Set(['open', 'followup', 'overdue']));
    for (const old of ['fu', 'over']) expect(base.filter((a) => inTab(a, old as never)).length).toBe(rows.length);
    const A = applyActStat(initialActList(), 'tasks'); expect(A.tab).toBe('tasks'); for (const old of ['fu', 'over']) expect(applyActStat({ ...initialActList(), tab: old as never }, 'tasks').tab).toBe('all');
  });
  it('[AS-01] the text of the cards Follow-ups and Overdue is gone from both languages', () => {
    for (const l of ['en', 'id']) { const j = readFileSync(`src/i18n/${l}.json`, 'utf8'); expect(j).not.toContain('"act.tab.fu"'); expect(j).not.toContain('"act.tab.over"'); }
    const s = readFileSync('src/domain/activities/list.ts', 'utf8'); expect(s).not.toContain("'a:fu'"); expect(s).not.toContain("'a:over'");
  });
});
describe('Count on the menu Activities (AS-02)', () => {
  it('[AS-02] the count is the activities of the scope that are not done: the same number as the card My Tasks', () => {
    expect(navCount('activities', 'rm', rm, D.OPPS, D.ACTS)).toBe(actCounts(base).tasks);
    const sup = 'Yohanes Setiawan', sb = aBase(D.ACTS, 'sup', sup, {}); expect(navCount('activities', 'sup', sup, D.OPPS, D.ACTS)).toBe(actCounts(sb).tasks);
  });
});
describe('Late follow-up (AS-03)', () => {
  it('[AS-03] an open activity past its date is Overdue, a follow-up past its date is a Late follow-up, the rest keep their state; the counts still call both overdue', () => {
    const past = { due: '2020-01-01' }, future = { due: '2099-01-01' };
    expect(aBadge({ state: 'open', ...past })).toBe('overdue'); expect(aBadge({ state: 'followup', ...past })).toBe('lateFollowup');
    expect(aBadge({ state: 'open', ...future })).toBe('open'); expect(aBadge({ state: 'followup', ...future })).toBe('followup'); expect(aBadge({ state: 'done', ...past })).toBe('done');
    expect(aStatus({ state: 'followup', ...past })).toBe('overdue');
    expect(Object.keys(ABORD).sort((a, b) => ABORD[a as keyof typeof ABORD] - ABORD[b as keyof typeof ABORD])).toEqual(['overdue', 'lateFollowup', 'open', 'followup', 'done']);
  });
  it('[AS-03] both late statuses are a danger badge from the central map, named in English and Indonesian', () => {
    expect(BADGE_MAP.actStatus!.overdue).toEqual({ intent: 'danger' }); expect(BADGE_MAP.actStatus!.lateFollowup).toEqual({ intent: 'danger' });
    expect([translate('en', 'as.overdue'), translate('en', 'as.lateFollowup'), translate('id', 'as.overdue'), translate('id', 'as.lateFollowup')]).toEqual(['Overdue', 'Late follow-up', 'Terlambat', 'Tindak lanjut terlambat']);
  });
});
describe('The menu is My Tasks (AS-04)', () => {
  it('[AS-04] the menu Activities is My Tasks, Team Tasks for the Branch Manager, and the card inside is To do; the route and the word Activity stay', () => {
    expect([navKey('activities', 'rm'), navKey('activities', 'adm'), navKey('activities', 'sup'), navKey('activities'), navKey('opportunities', 'sup')]).toEqual(['nav.activities', 'nav.activities', 'nav.activitiesTeam', 'nav.activities', 'nav.opportunities']);
    expect([translate('en', 'nav.activities'), translate('id', 'nav.activities'), translate('en', 'nav.activitiesTeam'), translate('id', 'nav.activitiesTeam')]).toEqual(['My Tasks', 'Tugas Saya', 'Team Tasks', 'Tugas Tim']);
    expect([translate('en', 'act.tab.tasks'), translate('id', 'act.tab.tasks'), translate('en', 'as.open'), translate('en', 'act.entity')]).toEqual(['To do', 'Perlu dikerjakan', 'Open', 'Activities']);
    const sb = aBase(D.ACTS, 'sup', 'Yohanes Setiawan', {}), card = actStatItems(sb, initialActList())[1]!; expect([card.k, card.labelKey]).toEqual(['a:tasks', 'act.tab.tasks']);
    const items = navGroups('sup').flatMap((g) => g.items).find((i) => i.k === 'activities')!, mine = navGroups('rm').flatMap((g) => g.items).find((i) => i.k === 'activities')!; expect([items.labelKey, items.href, mine.labelKey]).toEqual(['nav.activitiesTeam', '#/activities', 'nav.activities']);
  });
});
