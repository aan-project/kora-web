// Signal rules, persisted state (prototype SR / SRCFG / SRTIPS and their loading). Keys: `srules`, `srcfg`, `srtips` under the React namespace.
// Older shapes are migrated; unreadable state falls back to the built-in demo rules and says so (`recovered`).
import { readJSON, readRaw, removeKey, writeJSON } from '../../lib/reactStorage.ts';
import { SR_CFG_KEY, SR_KEY, SR_SCHEMA, SR_SCHEMA_KEY, SR_TIP_KEY, srGroups, srLeaves, srMig, srUidGet, srUidSet, type SrRule } from './model.ts';
import { srSeed } from './seed.ts';

export interface SrLoaded { rules: SrRule[]; recovered: '' | 'bad' }
export function loadRules(): SrLoaded {
  let s: unknown = null; const raw = readRaw(SR_KEY);
  if (raw != null) { try { s = JSON.parse(raw); } catch { return { rules: srSeed(), recovered: 'bad' }; } }
  if (Array.isArray(s) && s.length) {
    try {
      const L = s.map((x) => srMig(x));
      srUidSet(Math.max(srUidGet(), ...L.flatMap((r) => [r.tree, r.rev && r.rev.tree].filter(Boolean).flatMap((tr) => [(tr as any).id, ...srLeaves(tr as any).map((c) => c.id), ...srGroups(tr as any).map((g) => g.n.id)]).map((i) => Number(String(i).slice(1)) || 0))));
      return { rules: L, recovered: '' };
    } catch { return { rules: srSeed(), recovered: 'bad' }; }
  }
  const recovered = s != null && !(Array.isArray(s) && !s.length) ? 'bad' : '';
  return { rules: srSeed(), recovered };
}
export const saveRules = (rules: readonly SrRule[]): void => { writeJSON(SR_KEY, rules); writeJSON(SR_SCHEMA_KEY, SR_SCHEMA); };
export const clearRules = (): void => { removeKey(SR_KEY); removeKey(SR_SCHEMA_KEY); };

/** The option "Require approval" and its key `srcfg` are gone with the maker-checker (rule RL-02); an old value in the browser is dropped. */
export const dropOldCfg = (): void => { removeKey(SR_CFG_KEY); };
export function loadTips(): Set<string> { const c = readJSON<unknown>(SR_TIP_KEY, []); return new Set(Array.isArray(c) ? (c as string[]) : []); }
export const saveTips = (s: ReadonlySet<string>): void => { writeJSON(SR_TIP_KEY, [...s]); };
