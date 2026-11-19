// The RM turns the pattern of a customer off (rule RS-11, owner decision 2026-11-19, design 4.3): the pattern may be wrong or out of date, so the RM can stop it for that customer.
// Kept in the browser under `kora.react.respoff` like the other preferences; a stored value that is not a list of ids is ignored. Only the id of the customer is stored, never a reason or a text.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';

export const RESP_OFF_KEY = 'respoff';
const clean = (v: unknown): string[] => Array.isArray(v) ? [...new Set(v.filter((i): i is string => typeof i === 'string'))] : [];
export const respOffLoad = (): string[] => clean(readJSON<unknown>(RESP_OFF_KEY, []));
export const respIsOff = (cid: string): boolean => respOffLoad().includes(cid);
/** Turns the pattern of one customer off or on again. False when the browser refused to save. */
export function respOffSet(cid: string, off: boolean): boolean {
  const rest = respOffLoad().filter((i) => i !== cid);
  return writeJSON(RESP_OFF_KEY, off ? [...rest, cid] : rest);
}
