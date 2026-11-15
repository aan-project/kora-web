// Rule guards: the organisation hierarchy (OG-01, OG-02, OG-04; owner decision 2026-11-06). Ids: docs/design-system/rules-register.md. A failing test here means a rule is broken: do not weaken it.
import { describe, expect, it } from 'vitest';
import { DEMO_ORG } from '../../../src/domain/org/demo';
import { managerChain, orgIssues, subordinatesOf, type OrgUser } from '../../../src/domain/org/model';
import { TEAM } from '../../../src/domain/roles/roles';

const u = (id: string, role: OrgUser['role'], managerId?: string): OrgUser => ({ id, name: id.toUpperCase(), role, managerId, unit: 'B', position: '', status: 'active', lastLogin: '' });
// Branch A: BM1 over RM1, RM2 and the marketing user M1, and over a second manager BM2 (over RM3); branch B: BM3 over RM4 only (no layer between)
const ORG: OrgUser[] = [u('bm1', 'sup'), u('rm1', 'rm', 'bm1'), u('rm2', 'rm', 'bm1'), u('m1', 'mkt', 'bm1'), u('bm2', 'sup', 'bm1'), u('rm3', 'rm', 'bm2'), u('bm3', 'sup'), u('rm4', 'rm', 'bm3'), u('adm', 'adm')];
const ids = (l: readonly OrgUser[]) => l.map((x) => x.id).sort();

describe('organisation hierarchy [OG-01] [OG-02] [OG-04]', () => {
  it('[OG-02] the team of a person is all their subordinates, at any depth, never the person and never a user of another branch', () => {
    expect(ids(subordinatesOf(ORG, 'bm1'))).toEqual(['bm2', 'm1', 'rm1', 'rm2', 'rm3']);
    expect(ids(subordinatesOf(ORG, 'bm2'))).toEqual(['rm3']); expect(ids(subordinatesOf(ORG, 'bm3'))).toEqual(['rm4']);
    expect(subordinatesOf(ORG, 'rm1')).toEqual([]); expect(subordinatesOf(ORG, 'nobody')).toEqual([]);
  });
  it('[OG-02] a cycle does not loop, does not make a person their own subordinate, and is reported (OG-04)', () => {
    const cyc = [u('a', 'sup', 'c'), u('b', 'sup', 'a'), u('c', 'sup', 'b'), u('x', 'rm', 'a')];
    expect(ids(subordinatesOf(cyc, 'a'))).toEqual(['b', 'c', 'x']);
    expect(orgIssues(cyc).filter((i) => i.kind === 'cycle').map((i) => i.id).sort()).toEqual(['a', 'b', 'c']);
    expect(managerChain(cyc, 'x').length).toBeLessThanOrEqual(cyc.length);
  });
  it('[OG-04] missing data is reported with its cause, never read as "no team": an unknown manager, an unknown role, a manager that is not a manager', () => {
    const bad = [u('bm', 'sup'), u('r1', 'rm', 'ghost'), { ...u('r2', 'rm', 'bm'), role: 'boss' as never }, u('r3', 'rm', 'r1')];
    const k = (id: string) => orgIssues(bad).filter((i) => i.id === id).map((i) => i.kind);
    expect(k('r1')).toContain('missingManager'); expect(k('r2')).toContain('unknownRole'); expect(k('r3')).toContain('managerNotManager');
    expect(orgIssues(ORG)).toEqual([]);
  });
  it('[OG-01] every user has exactly one manager at most (managerId) and the demo organisation is the demo branch: the manager of the five staff is the Branch Manager, the team equals the demo TEAM', () => {
    expect(DEMO_ORG.every((x) => typeof x.id === 'string' && x.id.length > 0)).toBe(true); expect(new Set(DEMO_ORG.map((x) => x.id)).size).toBe(DEMO_ORG.length);
    expect(orgIssues(DEMO_ORG)).toEqual([]);
    const bm = DEMO_ORG.find((x) => x.name === TEAM.lead)!; expect(bm.role).toBe('sup');
    expect(subordinatesOf(DEMO_ORG, bm.id).filter((x) => x.role === 'rm').map((x) => x.name)).toEqual([...TEAM.members]);   // the order of the demo team is kept
    expect(subordinatesOf(DEMO_ORG, bm.id).filter((x) => x.role === 'mkt').map((x) => x.name)).toEqual(['Ratih Anggraeni']);   // Marketing is under the Branch Manager too
  });
});

import { inScope, teamMembers, teamPeople } from '../../../src/domain/roles/access';
describe('access follows the hierarchy [OG-02]', () => {
  const org: OrgUser[] = [u('bm1', 'sup'), { ...u('rm1', 'rm', 'bm1'), name: 'R One' }, { ...u('rm2', 'rm', 'bm1'), name: 'R Two' }, { ...u('m1', 'mkt', 'bm1'), name: 'M One' }, { ...u('bm2', 'sup'), name: 'BM Two' }, { ...u('rm3', 'rm', 'bm2'), name: 'R Three' }];
  org[0] = { ...org[0]!, name: 'BM One' };
  it('[OG-02] a Branch Manager has the RMs under them as team (records) and the RMs and Marketing as people (activity log); another branch is not theirs', () => {
    expect(teamMembers({ org }, 'BM One')).toEqual(['R One', 'R Two']); expect(teamPeople({ org }, 'BM One')).toEqual(['R One', 'R Two', 'M One']);
    expect(teamMembers({ org }, 'BM Two')).toEqual(['R Three']);
    expect(inScope('sup', 'R Three', 'BM One', { org })).toBe(false); expect(inScope('sup', 'R Three', 'BM Two', { org })).toBe(true); expect(inScope('sup', 'R One', 'BM One', { org })).toBe(true);
    expect(inScope('rm', 'R One', 'R One', { org })).toBe(true); expect(inScope('rm', 'R Two', 'R One', { org })).toBe(false);
  });
  it('[OG-02] without a known manager the demo branch is used (callers that do not know the viewer keep the state they had), and the demo team is the demo TEAM', () => {
    expect(teamMembers()).toEqual([...TEAM.members]); expect(teamMembers({}, 'Yohanes Setiawan')).toEqual([...TEAM.members]); expect(teamPeople({}, 'Yohanes Setiawan')).toEqual([...TEAM.members, 'Ratih Anggraeni']);
    expect(teamMembers({ noteam: true }, 'Yohanes Setiawan')).toEqual(['Andi Wijaya', 'Rizky Pratama']);   // the scenario "incomplete team mapping" is unchanged
  });
});

import { translate } from '../../../src/i18n';
describe('role and position [OG-03], a move in the hierarchy [OG-05]', () => {
  it('[OG-03] the capabilities are the four roles (RL-01), the position is data of the identity source: the role `sup` is shown as Branch Manager (Kepala Cabang), and no role was added', () => {
    expect(translate('en', 'role.sup.name')).toBe('Branch Manager'); expect(translate('id', 'role.sup.name')).toBe('Kepala Cabang');
    expect(DEMO_ORG.find((x) => x.role === 'sup')!.position).toBe('Branch Manager'); expect([...new Set(DEMO_ORG.map((x) => x.role))].sort()).toEqual(['adm', 'mkt', 'rm', 'sup']);
  });
  it('[OG-05] when a person moves to another manager the new team has them and the old one does not, with no step to do by hand; what was written in the past is not touched', () => {
    const org: OrgUser[] = [{ ...u('bm1', 'sup'), name: 'BM One' }, { ...u('bm2', 'sup'), name: 'BM Two' }, { ...u('rm1', 'rm', 'bm1'), name: 'R One' }];
    expect(teamMembers({ org }, 'BM One')).toEqual(['R One']); expect(inScope('sup', 'R One', 'BM Two', { org })).toBe(false);
    const moved = org.map((x) => (x.id === 'rm1' ? { ...x, managerId: 'bm2' } : x));
    expect(teamMembers({ org: moved }, 'BM One')).toEqual([]); expect(teamMembers({ org: moved }, 'BM Two')).toEqual(['R One']); expect(inScope('sup', 'R One', 'BM Two', { org: moved })).toBe(true);
    expect(Object.keys(org[2]!)).toContain('managerId'); expect(org[2]!.managerId).toBe('bm1');   // the old organisation is unchanged: nothing is rewritten
  });
});
