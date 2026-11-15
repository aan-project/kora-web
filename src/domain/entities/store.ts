// The browser copy of the entity pack switch (rule EN-06): one json under `kora.react.integration.entities` with a schema version. Reset demo data removes it (resetInt). The demo records are never stored.
import { readRaw, removeKey, writeJSON } from '../../lib/reactStorage.ts';
import type { LogArgs } from '../log/store.ts';
import { ENT_KEY, ENT_SCHEMA, entMigrate, entSetPack, type EntCmd } from './pack.ts';

function read(): { on: boolean; recovered: boolean } {
  const raw = readRaw(ENT_KEY); if (raw == null) return { on: false, recovered: false };
  let v: unknown = null; try { v = JSON.parse(raw); } catch { return { on: false, recovered: true }; }
  return entMigrate(v);
}
export const getEntPack = (): boolean => read().on;
export const entPackRecovered = (): boolean => read().recovered;
export const resetEntPack = (): void => { removeKey(ENT_KEY); };
/** Writes any value as the stored state (the scenario of a damaged store: the pack then reads OFF). */
export const writeEntRaw = (v: unknown): boolean => writeJSON(ENT_KEY, v);
export interface EntApply { allowed: boolean; /** writes one audit entry (the host's log) */ write?: (a: LogArgs) => void; /** tells the host that the action was refused */ denied?: () => void; who?: string }
/** Rule EN-06: turns the pack on or off. Without the permission nothing changes and the host is told; when the state changes one audit entry is written; a browser that refuses to store changes nothing and says so. */
export function applyEntPack(want: boolean, o: EntApply): EntCmd & { saved: boolean } {
  const cur = getEntPack(), c = entSetPack(cur, want, o.allowed);
  if (c.kind === 'denied') { o.denied?.(); return { ...c, saved: false }; }
  if (!c.ok) return { ...c, saved: true };
  if (!writeJSON(ENT_KEY, { v: ENT_SCHEMA, on: c.on })) return { ok: false, kind: 'nothing', on: cur, saved: false };
  o.write?.({ cat: 'cfg', a: 'srentpack', o: { t: 'sr', id: '' }, m: { s: c.on ? 'on' : 'off' }, d: [['pack', cur ? 'on' : 'off', c.on ? 'on' : 'off']], ok: true, ...(o.who ? { who: o.who } : {}) });
  return { ...c, saved: true };
}
