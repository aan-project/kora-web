// Rule guards: identity from Cashdoor and the role mapping done by the Kora Administrator (ID-01, ID-02, OG-04; owner decision 2026-11-06). A failing test here means a rule is broken: do not weaken it.
import { beforeEach, describe, expect, it } from 'vitest';
import { buildOrg } from '../../../src/domain/org/build';
import { DEMO_ORG } from '../../../src/domain/org/demo';
import { DEFAULT_ROLE_MAP, DEMO_IDENTITIES, fromClaims, CASHDOOR_CLAIMS } from '../../../src/domain/auth/identity';
import { currentOrg, loadRoleMap, saveRoleMap } from '../../../src/domain/org/store';
import { teamMembers } from '../../../src/domain/roles/access';

beforeEach(() => { localStorage.clear(); saveRoleMap(DEFAULT_ROLE_MAP); localStorage.clear(); });
describe('identity and role mapping [ID-01] [ID-02] [OG-04]', () => {
  it('[ID-02] the demo identity source with the default mapping gives exactly the demo organisation (the state before the mapping existed)', () => {
    const o = buildOrg(DEMO_IDENTITIES, DEFAULT_ROLE_MAP); expect(o.issues).toEqual([]); expect(o.users).toEqual(DEMO_ORG);
  });
  it('[ID-02] the Administrator of Kora maps the roles of the identity source to the roles of Kora: a role without a mapping gives the user no role and is reported, never a guess', () => {
    const map = { ...DEFAULT_ROLE_MAP }; delete (map as Record<string, string>)[DEMO_IDENTITIES.find((i) => i.name === 'Maya Putri')!.sourceRole];
    const o = buildOrg(DEMO_IDENTITIES, map);
    expect(o.users.some((u) => u.name === 'Maya Putri')).toBe(false); expect(o.issues.filter((i) => i.kind === 'unmappedRole').length).toBeGreaterThan(0);
    const swapped = buildOrg(DEMO_IDENTITIES, { ...DEFAULT_ROLE_MAP, [DEMO_IDENTITIES[1]!.sourceRole]: 'adm' });   // the RMs are mapped to Administrator: they are no longer anyone's RM
    expect(swapped.users.find((u) => u.name === 'Andi Wijaya')!.role).toBe('adm');
  });
  it('[ID-02] the mapping is kept (React key `rolemap`), is read by the access functions, and an unknown Kora role in it is ignored', () => {
    expect(loadRoleMap()).toEqual(DEFAULT_ROLE_MAP);
    saveRoleMap({ ...DEFAULT_ROLE_MAP, [DEMO_IDENTITIES[1]!.sourceRole]: 'adm' });
    expect(currentOrg().find((u) => u.name === 'Andi Wijaya')!.role).toBe('adm'); expect(teamMembers({}, 'Yohanes Setiawan')).not.toContain('Andi Wijaya');
    localStorage.setItem('kora.react.rolemap', JSON.stringify({ [DEMO_IDENTITIES[1]!.sourceRole]: 'boss' })); saveRoleMap(loadRoleMap());
    expect(loadRoleMap()[DEMO_IDENTITIES[1]!.sourceRole]).toBe(DEFAULT_ROLE_MAP[DEMO_IDENTITIES[1]!.sourceRole]);
  });
  it('[ID-01] Kora has no account, no password store and no reset for the identity source: the claim names of Cashdoor are not invented — without them the identity is refused with the cause', () => {
    expect(CASHDOOR_CLAIMS).toEqual({});
    expect(fromClaims({ sub: '1', name: 'X' }, CASHDOOR_CLAIMS)).toEqual({ issue: 'claimNamesUnknown' });
    expect(fromClaims({ a: '1', b: 'Z', c: 'ROLE_X', m: '9', u: 'HQ' }, { id: 'a', name: 'b', role: 'c', manager: 'm', unit: 'u' })).toMatchObject({ id: '1', name: 'Z', sourceRole: 'ROLE_X', managerId: '9', unit: 'HQ' });
    expect(fromClaims({ a: '1' }, { id: 'a', name: 'b', role: 'c' })).toEqual({ issue: 'missingClaim', detail: 'name' });
  });
});
