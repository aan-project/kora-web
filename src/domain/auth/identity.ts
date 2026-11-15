// Identity from the identity source (rules ID-01, ID-02; owner decision 2026-11-06). Kora is signed in through SSO Cashdoor and manages no account: no account creation, no password store, no reset.
// Cashdoor can send the identity, the role and the direct manager of every user. The NAMES of its claims are not known yet: nothing here guesses them. `fromClaims` reads the claims the way the
// configuration `CASHDOOR_CLAIMS` says and refuses with a cause while it is empty. The prototype uses `DEMO_IDENTITIES`, an invented directory that is labelled demo wherever it is shown.
import type { RoleKey } from '../roles/roles.ts';

export interface Identity {
  id: string; name: string; email: string;
  /** the role as the identity source names it (it is mapped to a Kora role by the Administrator, `RoleMap`) */ sourceRole: string;
  managerId?: string; unit: string; position: string; status: 'active' | 'inactive'; lastLogin: string;
}
/** source role -> Kora role; a source role that is not in the map has no Kora role (rule ID-02). */
export type RoleMap = Readonly<Record<string, RoleKey>>;
export interface CashdoorClaimNames { id?: string; name?: string; email?: string; role?: string; manager?: string; unit?: string; position?: string }
/** Open question to the owner: the claim names of Cashdoor. Empty on purpose. */
export const CASHDOOR_CLAIMS: CashdoorClaimNames = {};
export type ClaimIssue = { issue: 'claimNamesUnknown' } | { issue: 'missingClaim'; detail: string };
export function fromClaims(raw: Record<string, unknown>, n: CashdoorClaimNames): Identity | ClaimIssue {
  if (!n.id || !n.name || !n.role) return { issue: 'claimNamesUnknown' };
  const get = (k?: string) => (k && raw[k] !== undefined && raw[k] !== null ? String(raw[k]) : '');
  for (const [k, c] of [['id', n.id], ['name', n.name], ['role', n.role]] as const) if (!get(c)) return { issue: 'missingClaim', detail: k };
  return { id: get(n.id), name: get(n.name), email: get(n.email), sourceRole: get(n.role), managerId: get(n.manager) || undefined, unit: get(n.unit), position: get(n.position), status: 'active', lastLogin: '' };
}

const day = '2026-10-03T';
const S = { adm: 'DEMO_ADMIN', bm: 'DEMO_BRANCH_MANAGER', rm: 'DEMO_RM', mkt: 'DEMO_MARKETING' } as const;
/** The invented directory of the demo identity source (the stand-in for Cashdoor). Its source roles are demo values, not Cashdoor's. */
export const DEMO_IDENTITIES: readonly Identity[] = [
  { id: 'U-0005', name: 'Yohanes Setiawan', email: 'yohanes.setiawan@kora-demo.id', sourceRole: S.bm, unit: 'Jakarta Selatan', position: 'Branch Manager', status: 'active', lastLogin: day + '08:55:00' },
  { id: 'U-0001', name: 'Andi Wijaya', email: 'andi.wijaya@kora-demo.id', sourceRole: S.rm, managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Senior Relationship Manager', status: 'active', lastLogin: day + '08:41:00' },
  { id: 'U-0002', name: 'Rizky Pratama', email: 'rizky.pratama@kora-demo.id', sourceRole: S.rm, managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Relationship Manager', status: 'active', lastLogin: day + '08:12:00' },
  { id: 'U-0003', name: 'Maya Putri', email: 'maya.putri@kora-demo.id', sourceRole: S.rm, managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Relationship Manager', status: 'active', lastLogin: day + '09:03:00' },
  { id: 'U-0004', name: 'Dewi Lestari', email: 'dewi.lestari@kora-demo.id', sourceRole: S.rm, managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Junior Relationship Manager', status: 'active', lastLogin: day + '07:58:00' },
  { id: 'U-0006', name: 'Ratih Anggraeni', email: 'ratih.anggraeni@kora-demo.id', sourceRole: S.mkt, managerId: 'U-0005', unit: 'Jakarta Selatan', position: 'Marketing', status: 'active', lastLogin: day + '09:10:00' },
  { id: 'U-0007', name: 'Fikri Ramadhan', email: 'fikri.ramadhan@kora-demo.id', sourceRole: S.adm, unit: 'Head office', position: 'Administrator', status: 'active', lastLogin: day + '09:15:00' },
];
/** The mapping the demo starts with; the Administrator changes it on Users & Roles. */
export const DEFAULT_ROLE_MAP: RoleMap = { [S.adm]: 'adm', [S.bm]: 'sup', [S.rm]: 'rm', [S.mkt]: 'mkt' };
