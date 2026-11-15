// The browser copy of the external signals state (rule XS-13): ONE json under `kora.react.external` with a schema version. Same pattern as the sources store (`store.ts`): reading is cheap and always
// matches what is stored; a value that is not valid is thrown away and the defaults apply (`recovered`); readers subscribe to be told when it changes.
import { readRaw, removeKey, writeJSON } from '../../lib/reactStorage.ts';
import { XS_KEY, xsDefault, xsMigrate, type ExtState } from './external.ts';

let cache: { raw: string | null; state: ExtState; recovered: boolean } | null = null;
let mem: ExtState | null = null;   // the state while the browser refuses to store it
const subs = new Set<() => void>();
const emit = (): void => { subs.forEach((f) => f()); };

function read(): { state: ExtState; recovered: boolean } {
  const raw = readRaw(XS_KEY);
  if (cache && cache.raw === raw && !(raw == null && mem)) return cache;
  if (raw == null) { cache = { raw, state: mem ?? xsDefault(), recovered: false }; return cache; }
  let parsed: unknown = null, bad = false;
  try { parsed = JSON.parse(raw); } catch { bad = true; }
  const m = bad ? { state: xsDefault(), recovered: true } : xsMigrate(parsed);
  cache = { raw, state: m.state, recovered: m.recovered }; return cache;
}
export const getXs = (): ExtState => read().state;
/** True when the stored value was damaged and the defaults were used instead. */
export const xsRecovered = (): boolean => read().recovered;
export const subscribeXs = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Stores a state; false when the browser refused (the state then only lives in memory). */
export function setXs(s: ExtState): boolean { const ok = writeJSON(XS_KEY, s); mem = ok ? null : s; cache = null; emit(); return ok; }
/** Rule XS-13: Reset demo data clears events, mappings, priority, freshness and the outbound log. */
export function resetXs(): void { removeKey(XS_KEY); mem = null; cache = null; emit(); }
/** Writes any value as the stored state (the scenario of a damaged store: the app then reads it back and recovers). */
export function writeXsRaw(v: unknown): boolean { const ok = writeJSON(XS_KEY, v); cache = null; emit(); return ok; }
