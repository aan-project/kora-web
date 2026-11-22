// Rule guard: the List pattern on the Audit log and Users & Roles (TB-17; owner decision 2026-11-06). Ids: docs/design-system/rules-register.md. A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { auditList } from '../../../src/domain/log';
import { DEMO_IDENTITIES } from '../../../src/domain/auth/identity';
import { userRows } from '../../../src/domain/org/build';
import { DEMO_ORG } from '../../../src/domain/org/demo';
import { filterUsers, USERS_LIST0 } from '../../../src/features/admin/UsersView';

const src = (f: string) => readFileSync(f, 'utf8');
describe('List pattern on Audit log and Users & Roles [TB-17]', () => {
  it('[TB-17] both views are built from the standard parts: SearchBar, the Advanced filter button, Pagination, the frozen first and action column, no private pager or filter row', () => {
    for (const f of ['src/features/log/LogViews.tsx', 'src/features/admin/UsersView.tsx']) {
      const s = src(f);
      for (const k of ['<SearchBar', "t('tbl.adv')", '<Pagination', 'className="fl f2"', 'className="fr"', "t('tbl.colsT')"]) expect(s, `${f} ${k}`).toContain(k);
    }
    const css = src('src/design-system/styles/40-activity-log.css'); expect(css).not.toContain('.alog-pg'); expect(css).not.toContain('.alog-f4');
    expect(src('src/features/log/LogViews.tsx')).not.toContain('alog-pg'); expect(src('src/features/log/LogViews.tsx')).not.toContain('alog-f4');
  });
  it('[TB-17] Users & Roles has the tabs Users, Role mapping, Roles and Permissions and does not use the jump rail', () => {
    const s = src('src/features/admin/UsersView.tsx'); expect(s).toContain('<Tabs'); expect(s).not.toContain('AnchorNav'); expect(s).not.toContain('JumpHead');
    for (const t of ["'users'", "'map'", "'roles'", "'perm'"]) expect(s).toContain(t);
  });
  it('[TB-17] the search combo narrows the Audit log to one field (user, action, object); "all" keeps the old behaviour', () => {
    const env = { lang: 'en' as const, opps: [], acts: [], customers: [] };
    const e = (id: string, u: string, a: string) => ({ id, ts: '2026-10-02T09:00:00', cat: 'biz', a, u, r: 'rm', ok: true, o: null }) as never;
    const all = [e('1', 'Andi Wijaya', 'take'), e('2', 'Rizky Pratama', 'take')];
    expect(auditList(all, { q: 'andi', qf: 'user', per: 'all' }, env as never).length).toBe(1);
    expect(auditList(all, { q: 'andi', qf: 'obj', per: 'all' }, env as never).length).toBe(0);
    expect(auditList(all, { q: 'andi', qf: 'all', per: 'all' }, env as never).length).toBe(1);
  });
  it('[TB-17] the Users list filters by name, role and manager in the search and by role, manager and status in the Advanced filter', () => {
    const t = (k: string) => (k === 'role.rm.name' ? 'Relationship manager' : k), us = userRows(DEMO_IDENTITIES, DEMO_ORG);
    expect(filterUsers(us, { ...USERS_LIST0, q: 'andi' }, t).map((x) => x.name)).toEqual(['Andi Wijaya']);
    expect(filterUsers(us, { ...USERS_LIST0, qf: 'role', q: 'relationship' }, t).length).toBeGreaterThan(1);
    expect(filterUsers(us, { ...USERS_LIST0, qf: 'manager', q: 'yohanes' }, t).length).toBe(4);   // the four RMs are under the Branch Manager (Marketing was removed on 2026-11-20)
    expect(filterUsers(us, { ...USERS_LIST0, f: { role: 'adm', manager: '', status: '' } }, t).every((x) => x.role === 'adm')).toBe(true);
    expect(filterUsers(us, { ...USERS_LIST0, f: { role: '', manager: '', status: 'inactive' } }, t).length).toBe(0);
    expect(filterUsers(us, USERS_LIST0, t).map((x) => x.id)).toEqual(us.map((x) => x.id));
  });
});
