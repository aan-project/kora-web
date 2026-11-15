// Saved report configurations and the generated-files history (prototype REP / saveRep, kept in the browser; generated files are downloaded, not stored). Simulated configurations (`sim`) are never saved.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import type { RepCfg, RepRun, RepStore } from './model.ts';

const KEY = 'reports';
export function loadRep(): RepStore {
  const r = readJSON<Partial<RepStore> | null>(KEY, null);
  return r && Array.isArray(r.cfgs) && Array.isArray(r.runs) ? { cfgs: r.cfgs as RepCfg[], runs: r.runs as RepRun[] } : { cfgs: [], runs: [] };
}
export const saveRep = (st: RepStore): void => { writeJSON(KEY, { cfgs: st.cfgs.filter((c) => !c.sim), runs: st.runs }); };
