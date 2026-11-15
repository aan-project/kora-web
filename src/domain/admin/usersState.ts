// The demo user directory with its saved changes (prototype DEMO_USERS + USR_KEY + usrSave). Pure: callers pass the directory in and get the new one back.
// Persisted as { index: [role, status] } under the React key `users` (prototype `kora.users`, never read). Demonstration only: no real identity data.
import { readJSON, readRaw, writeJSON } from '../../lib/reactStorage.ts';
import { isRoleKey, type RoleKey } from '../roles/roles.ts';
import { demoUsers, type DemoUser } from './users.ts';

export const USERS_KEY = 'users';
export type UserStatus = 'active' | 'inactive';
/** One diff row of the activity log: [field key, old label key, new label key]. */
export type UserDiff = [field: string, from: string, to: string];

let cacheRaw: string | null | undefined, cacheVal: DemoUser[] = [];
/** `loadUsers()` for places that run hundreds of times per screen (every user name): parsed again only when the stored text changes. Callers must not modify the result. */
export function loadUsersCached(): DemoUser[] {
  const raw = readRaw(USERS_KEY);
  if (cacheRaw === undefined || raw !== cacheRaw) { cacheVal = loadUsers(); cacheRaw = raw; }
  return cacheVal;
}

/** The directory with the saved role / status of each user applied (prototype boot code at USR_KEY). */
export function loadUsers(): DemoUser[] {
  const saved = readJSON<Record<string, [string, string] | undefined>>(USERS_KEY, {});
  return demoUsers().map((u, i) => {
    const x = saved && typeof saved === 'object' ? saved[i] : undefined;
    const r: DemoUser = [u[0], u[1], u[2], 'active'];
    if (x && isRoleKey(x[0]) && (x[1] === 'active' || x[1] === 'inactive')) { r[1] = x[0]; r[3] = x[1]; }
    return r;
  });
}
export function saveUsers(users: readonly DemoUser[]): void {
  const o: Record<number, [string, string]> = {};
  users.forEach((u, i) => { o[i] = [u[1], u[3] ?? 'active']; });
  writeJSON(USERS_KEY, o);
}
export const statusOf = (u: DemoUser): UserStatus => u[3] === 'inactive' ? 'inactive' : 'active';

export type UserSave = { err: 'usr.v.admin' } | { err: ''; users: DemoUser[]; diff: UserDiff[] };
/** prototype usrSave: at least one active administrator must remain; the diff lists only what changed. */
export function applyUserEdit(users: readonly DemoUser[], i: number, role: RoleKey, status: UserStatus): UserSave {
  const admins = users.filter((u, k) => (k === i ? role : u[1]) === 'adm' && (k === i ? status : statusOf(u)) === 'active').length;
  if (!admins) return { err: 'usr.v.admin' };
  const next = users.map((u) => [...u] as DemoUser), u = next[i]!, ob: [RoleKey, UserStatus] = [u[1], statusOf(u)];
  u[1] = role; u[3] = status;
  const diff: UserDiff[] = [];
  if (ob[0] !== u[1]) diff.push(['users.role', 'role.' + ob[0] + '.name', 'role.' + u[1] + '.name']);
  if (ob[1] !== u[3]) diff.push(['users.status', ob[1] === 'inactive' ? 'users.inactive' : 'users.active', u[3] === 'inactive' ? 'users.inactive' : 'users.active']);
  return { err: '', users: next, diff };
}
