// Data & Integration, the field mapping (rule DI-07): canonical field -> source field -> source -> data status. Read only; the mapping itself is the one the rules always had (`SR_MAPF`).
import { SR_FIELDS, SR_MAPF } from '../rules/model.ts';
import { intView, type IntData, type IntState } from './status.ts';

export interface IntMapRow { field: string; sf: string; source: string; data: IntData; /** the field has no source field in the mapping */ unmapped: boolean }
/** `unmapped` lists canonical fields to show as having no mapping (the scenario of a missing mapping); a field without an entry in `SR_MAPF` is unmapped too. */
export function intMapping(st: IntState, today: string, unmapped: ReadonlySet<string> = new Set()): IntMapRow[] {
  const v = intView(st, today);
  return SR_FIELDS.map((f) => { const sf = SR_MAPF[f[0]]; return { field: f[0], sf: sf && !unmapped.has(f[0]) ? sf : '', source: f[2], data: v[f[2]]?.data ?? 'missing', unmapped: !sf || unmapped.has(f[0]) }; });
}
