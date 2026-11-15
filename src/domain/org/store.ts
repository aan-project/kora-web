// The role mapping kept by the Administrator (React key `rolemap`) and the organisation built from the demo identities with it (rule ID-02). The organisation is cached: the access functions ask for it per row.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import { DEFAULT_ROLE_MAP, DEMO_IDENTITIES, type Identity, type RoleMap } from '../auth/identity.ts';
import { isRoleKey, type RoleKey } from '../roles/roles.ts';
import { buildOrg } from './build.ts';
import type { OrgIssue, OrgUser } from './model.ts';

export const ROLEMAP_KEY = 'rolemap';
let cache: { users: OrgUser[]; issues: OrgIssue[] } | null = null;
/** The default mapping with the saved one on top: a saved role replaces the default, a saved empty text means "not mapped" (the Administrator took the mapping away), anything else is ignored. */
export function loadRoleMap(): RoleMap {
  const saved = readJSON<unknown>(ROLEMAP_KEY, null), out: Record<string, RoleKey> = { ...DEFAULT_ROLE_MAP };
  if (saved && typeof saved === 'object') for (const [k, v] of Object.entries(saved as Record<string, unknown>)) { if (isRoleKey(v)) out[k] = v; else if (v === '') delete out[k]; }
  return out;
}
export function saveRoleMap(map: RoleMap): void {
  const out: Record<string, string> = { ...map }; for (const k of Object.keys(DEFAULT_ROLE_MAP)) if (!(k in map)) out[k] = '';   // a default that was taken away is kept as "not mapped"
  writeJSON(ROLEMAP_KEY, out); cache = null;
}
export function orgState(ids: readonly Identity[] = DEMO_IDENTITIES): { users: OrgUser[]; issues: OrgIssue[] } {
  if (ids === DEMO_IDENTITIES) return cache ?? (cache = buildOrg(ids, loadRoleMap()));
  return buildOrg(ids, loadRoleMap());
}
export const currentOrg = (): OrgUser[] => orgState().users;
export const resetOrgCache = (): void => { cache = null; };
