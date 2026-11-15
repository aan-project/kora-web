// The browser copy of the Data & Integration state (rule DI-08): ONE json under `kora.react.integration` with a schema version. Reading is cheap and always matches what is stored, so a test that clears
// the storage, or another tab, is seen at once; a value that is not valid is thrown away and the defaults apply (`recovered`). Readers subscribe to be told when it changes.
import { readRaw, removeKey, writeJSON } from '../../lib/reactStorage.ts';
import { ENT_KEY } from '../entities/pack.ts';
import { INT_KEY, intDefault, intMigrate, type IntState } from './status.ts';

let cache: { raw: string | null; state: IntState; recovered: boolean } | null = null;
let mem: IntState | null = null;   // the state while the browser refuses to store it
const subs = new Set<() => void>();
const emit = (): void => { subs.forEach((f) => f()); };

function read(): { state: IntState; recovered: boolean } {
  const raw = readRaw(INT_KEY);
  if (cache && cache.raw === raw && !(raw == null && mem)) return cache;
  if (raw == null) { cache = { raw, state: mem ?? intDefault(), recovered: false }; return cache; }
  let parsed: unknown = null, bad = false;
  try { parsed = JSON.parse(raw); } catch { bad = true; }
  const m = bad ? { state: intDefault(), recovered: true } : intMigrate(parsed);
  cache = { raw, state: m.state, recovered: m.recovered }; return cache;
}
export const getInt = (): IntState => read().state;
/** True when the stored value was damaged and the defaults were used instead (the host tells the user once and writes the defaults back). */
export const intRecovered = (): boolean => read().recovered;
export const subscribeInt = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Stores a state; false when the browser refused (the state then only lives in memory, rule DI-08). */
export function setInt(s: IntState): boolean {
  const ok = writeJSON(INT_KEY, s); mem = ok ? null : s; cache = null; emit(); return ok;
}
/** Rule DI-08: Reset demo data brings the five sources back to the initial state. The entity pack (rule EN-06) goes back to OFF too. */
export function resetInt(): void { removeKey(INT_KEY); removeKey(ENT_KEY); mem = null; cache = null; emit(); }
/** Writes any value as the stored state (the scenario of a damaged store: the app then reads it back and recovers). */
export function writeIntRaw(v: unknown): boolean { const ok = writeJSON(INT_KEY, v); cache = null; emit(); return ok; }
