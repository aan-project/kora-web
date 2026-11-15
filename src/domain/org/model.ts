// The organisation hierarchy (rules OG-01, OG-02, OG-04; owner decision 2026-11-06): every user has an id, a role (the capabilities), at most ONE manager (`managerId`) and a unit; the depth is free.
// The team of a person is all their subordinates at any depth. Pure: no storage, no DOM. Data that is missing or inconsistent is reported with its cause (`orgIssues`), never read as "no team".
import { isRoleKey, type RoleKey } from '../roles/roles.ts';

export interface OrgUser {
  id: string; name: string; role: RoleKey;
  /** the one direct manager; empty for the top of a branch, Admin and anyone Cashdoor does not give a manager */ managerId?: string;
  /** branch or unit, as the identity source gives it */ unit: string;
  /** the position (kedudukan) as the identity source gives it, for display: "Branch Manager", "Senior Relationship Manager"; the role is what the user may DO */ position: string;
  status: 'active' | 'inactive'; /** ISO date-time of the last sign-in, empty when unknown */ lastLogin: string;
}
export type OrgIssueKind = 'unmappedRole' | 'unknownRole' | 'missingManager' | 'managerNotManager' | 'cycle' | 'selfManager';
export interface OrgIssue { kind: OrgIssueKind; id: string; detail?: string }

/** All subordinates of a person, at any depth, in directory order. A cycle never loops and a person is never their own subordinate. */
export function subordinatesOf(users: readonly OrgUser[], id: string): OrgUser[] {
  const seen = new Set<string>([id]), out = new Set<string>(), queue = [id];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const u of users) if (u.managerId === cur && !seen.has(u.id)) { seen.add(u.id); out.add(u.id); queue.push(u.id); }
  }
  return users.filter((u) => out.has(u.id));
}

/** The managers above a person, nearest first; it stops at the top or when the chain would repeat. */
export function managerChain(users: readonly OrgUser[], id: string): OrgUser[] {
  const by = new Map(users.map((u) => [u.id, u] as const)), seen = new Set<string>([id]), out: OrgUser[] = [];
  let cur = by.get(id)?.managerId;
  while (cur && !seen.has(cur)) { const m = by.get(cur); if (!m) break; seen.add(cur); out.push(m); cur = m.managerId; }
  return out;
}

/** What is wrong with the structure, with the cause per user (rule OG-04). Empty when the structure is whole. */
export function orgIssues(users: readonly OrgUser[]): OrgIssue[] {
  const by = new Map(users.map((u) => [u.id, u] as const)), out: OrgIssue[] = [];
  for (const u of users) {
    if (!isRoleKey(u.role)) out.push({ kind: 'unknownRole', id: u.id, detail: String(u.role) });
    if (u.managerId) {
      const m = by.get(u.managerId);
      if (u.managerId === u.id) out.push({ kind: 'selfManager', id: u.id });
      else if (!m) out.push({ kind: 'missingManager', id: u.id, detail: u.managerId });
      else if (m.role !== 'sup') out.push({ kind: 'managerNotManager', id: u.id, detail: u.managerId });
    }
  }
  for (const u of users) {   // a cycle: walking up from the user comes back to the user
    let cur = u.managerId; const seen = new Set<string>();
    while (cur && !seen.has(cur)) { if (cur === u.id) { out.push({ kind: 'cycle', id: u.id }); break; } seen.add(cur); cur = by.get(cur)?.managerId; }
  }
  return out;
}

/** One person of the identity source as the Users screen shows them, with the Kora role the Administrator's mapping gives (null: the source role is not mapped, rule ID-02) and the name of the manager. */
export interface UserRow { id: string; name: string; role: RoleKey | null; sourceRole: string; position: string; manager: string; unit: string; status: 'active' | 'inactive'; lastLogin: string }
