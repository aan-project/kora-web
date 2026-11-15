// The read state of the notifications (rule NT-04): kept in the browser per signed-in account, under `kora.react.notifread`, like the other preferences. A stored value that is not valid is ignored (nothing is read).
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';

export const NT_READ_KEY = 'notifread', NT_READ_MAX = 200;
type Store = Record<string, string[]>;
const clean = (v: unknown): Store => {
  const o: Store = {}; if (!v || typeof v !== 'object' || Array.isArray(v)) return o;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (Array.isArray(x)) o[k] = x.filter((i): i is string => typeof i === 'string').slice(-NT_READ_MAX);
  return o;
};
/** The account key: the role and the email of the session (the demo switches the role of one login). */
export const ntUser = (role: string, email: string, name: string): string => role + ':' + (email || name);
export const ntLoadRead = (user: string): string[] => clean(readJSON<unknown>(NT_READ_KEY, {}))[user] ?? [];
/** Saves the read ids of one account; ids no longer in `keep` are dropped (the list only holds what the account can still see). False when the browser refused. */
export function ntSaveRead(user: string, ids: readonly string[], keep?: readonly string[]): boolean {
  const all = clean(readJSON<unknown>(NT_READ_KEY, {})), k = keep ? new Set(keep) : null;
  all[user] = [...new Set(ids)].filter((i) => !k || k.has(i)).slice(-NT_READ_MAX);
  return writeJSON(NT_READ_KEY, all);
}
