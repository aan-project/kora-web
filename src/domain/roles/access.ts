/* Pure access functions (prototype: roleHas, can, navOk, pageAllowed, teamMembers, inScope, permOf).
   Scenario flags (actdeny / restricted / noteam) belong to the scenario engine (M4); here they arrive through `flags`
   and default to off. Nothing here reads storage or the DOM. */
import { currentOrg } from '../org/store.ts';
import { subordinatesOf, type OrgUser } from '../org/model.ts';
import { ACTION_PERMS, PERM_OF, ROLES, SR_PERM, TEAM, type RecordScope, type RoleKey } from './roles.ts';

export interface AccessFlags { actdeny?: boolean; restricted?: boolean; noteam?: boolean; /** the organisation to read the hierarchy from (default: the demo organisation) */ org?: readonly OrgUser[] }

export const roleHas = (role: RoleKey, p: string): boolean => ROLES[role].perms.includes(p);

export const can = (role: RoleKey, p: string, f: AccessFlags = {}): boolean =>
  roleHas(role, p) && !(ACTION_PERMS.includes(p) && !!f.actdeny);

export const navOk = (role: RoleKey, route: string): boolean =>
  ROLES[role].nav.includes(route) || (route === 'mylog' && ROLES[role].perms.includes('log.view.own'));

export const pageAllowed = (role: RoleKey, route: string, f: AccessFlags = {}): boolean =>
  navOk(role, route) && !(route !== 'home' && !!f.restricted);

const incomplete = (l: readonly string[], f: AccessFlags): readonly string[] => (f.noteam ? l.filter((m) => m !== 'Maya Putri' && m !== 'Dewi Lestari') : l);
/** The people under a manager at any depth (rule OG-02) by name, in directory order, of the given roles. A manager the organisation does not know (or nobody: signed out) gets the demo branch, as before the hierarchy existed. */
function under(f: AccessFlags, manager: string | null | undefined, roles: readonly RoleKey[], demo: readonly string[]): readonly string[] {
  const org = f.org ?? currentOrg(), m = manager ? org.find((u) => u.name === manager) : undefined;
  return incomplete(m ? subordinatesOf(org, m.id).filter((u) => roles.includes(u.role)).map((u) => u.name) : demo, f);
}
/** The RMs of a manager: whose records (opportunities, customers, activities) the team scope covers, and who an opportunity can be assigned to. */
export const teamMembers = (f: AccessFlags = {}, manager?: string | null): readonly string[] => under(f, manager, ['rm'], TEAM.members);
/** Everyone under a manager (the RMs and Marketing): whose activity the manager sees in the activity log. */
export const teamPeople = (f: AccessFlags = {}, manager?: string | null): readonly string[] => under(f, manager, ['rm', 'mkt'], [...TEAM.members, 'Ratih Anggraeni']);

/** `sessName` is the signed-in user's name (prototype: sess.name); null when signed out. */
export function inScope(role: RoleKey, rm: string, sessName: string | null, f: AccessFlags = {}, scope: RecordScope = ROLES[role].scope): boolean {
  return scope === 'all' || (scope === 'own' && sessName !== null && rm === sessName) || (scope === 'team' && teamMembers(f, sessName).includes(rm));
}

export const permOf = (action: string): string => SR_PERM[action] || PERM_OF[action] || 'export';
