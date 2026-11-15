// Rule guards of DS 2.82 (owner revisions 2026-11-13): the tabs Role mapping, Role definitions and Permission matrix of Users & Roles are tables of the List pattern like the tab Users, and the
// explanations above them are in the Disclaimers (TB-26); every text key used in the code exists in the dictionary (a raw key such as "ff.time" is never shown) (TX-01).
import { readdirSync, readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import en from '../../../src/i18n/en.json';
import id from '../../../src/i18n/id.json';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DEFAULT_ROLE_MAP, DEMO_IDENTITIES } from '../../../src/domain/auth/identity';
import { userRows } from '../../../src/domain/org/build';
import { DEMO_ORG } from '../../../src/domain/org/demo';
import { translate } from '../../../src/i18n';
import { UsersView, USERS_LIST0, type UsersTab } from '../../../src/features/admin/UsersView';

beforeEach(() => { localStorage.clear(); });
afterEach(cleanup);
const noop = () => undefined, T = (k: string) => translate('en', k);
const sources = [...new Set(DEMO_IDENTITIES.map((i) => i.sourceRole))].map((src) => ({ src, n: DEMO_IDENTITIES.filter((i) => i.sourceRole === src).length }));
const mount = (tab: UsersTab) => render(<PrefsProvider><UsersView role="adm" cfg={false} noTeam={false} tsz="md" rows={userRows(DEMO_IDENTITIES, DEMO_ORG)} issues={0} map={DEFAULT_ROLE_MAP} sources={sources} canMap onView={noop} onMap={noop}
  tab={tab} ls={USERS_LIST0} onTab={noop} onField={noop} onQuery={noop} onClearQuery={noop} onFilters={noop} onPage={noop} onRpp={noop} onClear={noop} onRetry={noop} onRefresh={noop} /></PrefsProvider>);

describe('Role mapping, Role definitions and Permission matrix are List tables (TB-26)', () => {
  for (const [tab, tid, hint] of [['map', 'um-map', 'um.map.hint'], ['roles', 'um-roles', 'um.g.rolesD'], ['perm', 'um-perm', 'um.g.permD']] as const) {
    it(`[TB-26] ${tab}: the toolbar (search, Show / hide columns), the table with a frozen first column and sortable headers, the Pagination; the explanation is not above the table but in the Disclaimers`, () => {
      const { container } = mount(tab);
      expect(container.querySelector('.tb .combo')).toBeTruthy(); expect(container.querySelector('.tb button[aria-label="' + T('tbl.colsT') + '"]')).toBeTruthy();
      expect(container.querySelector(`table#ktbl-${tid} th.fl`)).toBeTruthy(); expect(container.querySelectorAll(`table#ktbl-${tid} th[aria-sort]`).length).toBeGreaterThan(1); expect(container.textContent).toContain(T('tbl.showing').split('{')[0]!.trim());
      const srtabs = container.querySelector('.srtabs')!, card = srtabs.closest('section')!, disc = [...container.querySelectorAll('section.card')].find((c) => (c.querySelector('.ch h2')?.textContent ?? '') === T('dsc.title'))!;
      expect(card.textContent, 'the explanation is not in the card of the table').not.toContain(T(hint)); expect(disc.textContent).toContain(T(hint)); expect(disc.textContent).toContain(T('users.note'));
      expect(card.querySelector(':scope > .cb > p.mut'), 'no paragraph above the table').toBeNull();
    });
  }
  it('[TB-26] the Permission matrix keeps its role columns centred and a role column sorts by who has the permission; the Role mapping keeps its Select in a cell', () => {
    const a = mount('perm'); expect(a.container.querySelectorAll('table#ktbl-um-perm th.pmc')).toHaveLength(4); expect(a.container.querySelector('td.pmc .pmy')).toBeTruthy(); a.unmount();
    const b = mount('map'); expect(b.container.querySelectorAll('table#ktbl-um-map tbody tr')).toHaveLength(sources.length); expect(b.container.querySelector('table#ktbl-um-map tbody select, table#ktbl-um-map tbody .sl-t')).toBeTruthy();
  });
});

describe('every text key used in the code exists (TX-01)', () => {
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d + '/' + e.name) : /\.tsx?$/.test(e.name) && e.name !== 'dsMeta.ts' ? [d + '/' + e.name] : []));
  it('[TX-01] a `t(\'key\')` of the code is in the English and in the Indonesian dictionary (a key that is built from a prefix is not looked at)', () => {
    const E = en as Record<string, string>, I = id as Record<string, string>, miss: string[] = [];
    for (const f of walk('src')) for (const m of readFileSync(f, 'utf8').matchAll(/\bt\('([a-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+)'\s*[,)]/g)) if (!(m[1]! in E) || !(m[1]! in I)) miss.push(f.replace('src/', '') + ' ' + m[1]);
    expect(miss).toEqual([]);
  });
  it('[TX-01] the label of the time of a date and time (Reschedule, Take Action) says Time in English and Jam in Indonesian', () => { expect((en as Record<string, string>)['ff.time']).toBe('Time'); expect((id as Record<string, string>)['ff.time']).toBe('Jam'); });
});
