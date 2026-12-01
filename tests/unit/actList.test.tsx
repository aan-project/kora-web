// M7 slice 7.3a: the Activities list equals the prototype's actView() for roles, languages, tabs, search by field, filters, selection, columns, paging and the activities scenarios
// (baseline/golden/act-list.json, captured from the frozen oracle), and its page head / permission banner equal pageHead('activities').
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import golden from '../../baseline/golden/act-list.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import type { RoleKey } from '../../src/domain/roles/roles';
import { ActListHead } from '../../src/features/activities/ActListRoute';
import { canon } from './helpers/canon';
import { renderActCase, type ActCase } from './helpers/actListFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle, no page errors, plain page slice (no table library)', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.meta.dt).toBe(false); expect(golden.cases.length).toBe(83); }); });   // was 87 until 2026-10-30: the cases of the removed roles Approver and Auditor were deleted (RL-01, docs/removed-checks-2026-10-30.md)

describe('list markup equals actView()', () => {
  // AS-01 (2026-12-01, owner): the cases that open the oracle's tabs `tasks` (open only) or `fu` (Follow-ups) or `over` (Overdue) list other rows than My Tasks (everything not done) does; those cases test a behaviour that was changed on purpose and are replaced by tests/unit/rules/mytasks.rules.test.tsx.
  for (const c of (golden.cases as unknown as ActCase[]).filter((x) => !['tasks', 'fu', 'over'].includes(String((x.a as { tab?: string } | undefined)?.tab ?? '')))) {
    it(`${c.name} [${c.role} ${c.lang} ${c.fx.join('+')} ${JSON.stringify(c.a)}]`.slice(0, 200), () => { expect(canon(renderActCase(c))).toBe(canon(c.html)); });
  }
});

describe('page head equals pageHead("activities")', () => {
  for (const h of golden.heads as { role: string; lang: string; actdeny: boolean; html: string }[]) {
    it(`${h.role} ${h.lang}${h.actdeny ? ' actdeny' : ''}`, () => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: h.lang }));
      const got = renderToStaticMarkup(<PrefsProvider><ActListHead role={h.role as RoleKey} actdeny={h.actdeny} /></PrefsProvider>);
      expect(canon(got)).toBe(canon(h.html));
    });
  }
});
