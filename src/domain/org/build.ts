// The organisation from the identities of the identity source and the role mapping of the Administrator (rules ID-02, OG-01, OG-04). A user whose source role has no Kora role is left out of the
// organisation and reported (`unmappedRole`): nobody gets a role by guess.
import type { Identity, RoleMap } from '../auth/identity.ts';
import { orgIssues, type OrgIssue, type OrgUser, type UserRow } from './model.ts';

export function buildOrg(ids: readonly Identity[], map: RoleMap): { users: OrgUser[]; issues: OrgIssue[] } {
  const users: OrgUser[] = [], issues: OrgIssue[] = [];
  for (const i of ids) {
    const role = map[i.sourceRole];
    if (!role) { issues.push({ kind: 'unmappedRole', id: i.id, detail: i.sourceRole }); continue; }
    users.push({ id: i.id, name: i.name, role, managerId: i.managerId, unit: i.unit, position: i.position, status: i.status, lastLogin: i.lastLogin });
  }
  return { users, issues: [...issues, ...orgIssues(users)] };
}

/** The rows of the Users screen: every identity, with its mapped Kora role (null when unmapped) and the name of its manager. */
export function userRows(ids: readonly Identity[], users: readonly OrgUser[]): UserRow[] {
  const roleOf = new Map(users.map((u) => [u.id, u.role] as const)), nameOf = new Map(ids.map((i) => [i.id, i.name] as const));
  return ids.map((i) => ({ id: i.id, name: i.name, role: roleOf.get(i.id) ?? null, sourceRole: i.sourceRole, position: i.position, manager: i.managerId ? nameOf.get(i.managerId) ?? '' : '', unit: i.unit, status: i.status, lastLogin: i.lastLogin }));
}
