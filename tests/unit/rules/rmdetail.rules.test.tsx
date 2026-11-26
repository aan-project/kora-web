// [RD-01] [PC-07] The detail page of an RM: the route `analytics/<rm>`, who may open it, and the button on the profile card of an RM.
import { describe, expect, it } from 'vitest';
import { PAGE_LAYOUT, pageKey } from '../../../src/app/routeKey';
import { RMS } from '../../../src/domain/data/seed';
import { inScope } from '../../../src/domain/roles/access';
import { ROLES, type RoleKey } from '../../../src/domain/roles/roles';
import { readFileSync } from 'node:fs';

const page = (arg: string) => ({ route: 'analytics', arg, sub: '' }) as never;
const open = (role: RoleKey, name: string) => RMS.filter((rm) => inScope(role, rm, name, {}, ROLES[role].an));
describe('[RD-01] the page of one RM', () => {
  it('analytics/<rm> is the detail page, analytics alone stays the list', () => {
    expect(pageKey(page('Maya Putri'))).toBe('rmd'); expect(pageKey(page(''))).toBe('an'); expect(PAGE_LAYOUT.rmd).toBe('detail');
  });
  it('an RM opens only his own page, a Branch Manager the team, the Administrator everyone', () => {
    expect(open('rm', 'Andi Wijaya')).toEqual(['Andi Wijaya']);
    expect(open('sup', 'Yohanes Setiawan').length).toBeGreaterThan(1); expect(open('sup', 'Yohanes Setiawan').every((r) => RMS.includes(r))).toBe(true);
    expect(open('adm', 'Fikri Ramadhan')).toEqual([...RMS]);
  });
  it('the page has three panels (DK-18) and the figures of the team table', () => {
    const s = readFileSync('src/features/analytics/RmDetailPage.tsx', 'utf8');
    expect(s).toContain('<DetailLayout panel={panel} third={third}>'); expect(s).toContain('rmRows(env');
  });
  it('every tab starts with the stat cards the two tables are the List pattern (ListTable) and the activities the timeline, not the mini lists of the side panels', () => {
    const s = readFileSync('src/features/analytics/RmDetailPage.tsx', 'utf8');
    expect(s).toContain('<StatCards slot="statDetail"'); expect((s.match(/<ListTable /g) ?? []).length).toBe(2); expect(s).toContain('className="tl"');
    for (const old of ['OppMiniList', 'HomeCards']) expect(s, old).not.toContain(old);
  });
});
describe('[PC-07] the card of an RM has the button View Detail for the viewers who may open the page', () => {
  it('the card data carries an action to #/analytics/<rm> only for an RM the viewer may open', () => {
    const s = readFileSync('src/features/shared/UserName.tsx', 'utf8');
    expect(s).toContain("f.roleKey === 'rm'"); expect(s).toContain("'#/analytics/' + encodeURIComponent(f.name)"); expect(s).toContain('ROLES[viewer.role].an');
  });
});
