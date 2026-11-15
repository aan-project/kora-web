// Data & Integration, the mapping of the risk profile (rule RK-02, owner decision 2026-11-10): the code the source system sends for the risk profile of a customer -> the level of the risk scale of Kora.
// The bank decides how many levels there are (RK-01) and the source decides its own codes, so the link between them is data an Administrator keeps, not code. The demo codes are made up (the KYC /
// suitability system sends its own); in production the list of codes comes from the source and the Administrator only chooses the level of each. Kept in the browser under `kora.react.riskmap`.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import { RISK_MAX, riskKeyOf } from './scale.ts';

export interface RiskMapRow { /** the code of the source system */ code: string; /** the level of the scale (1..N) */ level: number }
export const RISK_MAP_KEY = 'riskmap', RISK_MAP_SCHEMA = 1;
/** The first mapping: four demo codes of the suitability system, one per level. */
export const RISK_MAP_DEFAULT: readonly RiskMapRow[] = [{ code: 'KYC-R1', level: 1 }, { code: 'KYC-R2', level: 2 }, { code: 'KYC-R3', level: 3 }, { code: 'KYC-R4', level: 4 }];
export const riskMapDefault = (): RiskMapRow[] => RISK_MAP_DEFAULT.map((r) => ({ ...r }));
export const levelOk = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= RISK_MAX;
/** The level a code of the source gives; 0 when the code is not in the mapping. */
export const levelOfSource = (code: string, map: readonly RiskMapRow[]): number => map.find((r) => r.code === code)?.level ?? 0;
/** The name of the level a code gives ('' when the code is not mapped). */
export const riskOfSource = (code: string, map: readonly RiskMapRow[]): string => riskKeyOf(levelOfSource(code, map));
/** The levels of the scale that no code reaches: no customer can have such a profile until a code is mapped to it. */
export const levelsWithoutCode = (map: readonly RiskMapRow[]): number[] => Array.from({ length: RISK_MAX }, (_, i) => i + 1).filter((l) => !map.some((r) => r.level === l));
/** Changes the level of one code; an unknown code or a level outside the scale changes nothing. */
export function setLevel(map: readonly RiskMapRow[], code: string, level: number): RiskMapRow[] {
  if (!levelOk(level) || !map.some((r) => r.code === code)) return map.map((r) => ({ ...r }));
  return map.map((r) => (r.code === code ? { ...r, level } : { ...r }));
}
export function loadRiskMap(): RiskMapRow[] {
  const raw = readJSON<unknown>(RISK_MAP_KEY, null), d = riskMapDefault();
  if (!raw || typeof raw !== 'object' || (raw as { v?: number }).v !== RISK_MAP_SCHEMA) return d;
  const m = (raw as { rows?: unknown }).rows; if (!Array.isArray(m)) return d;
  return d.map((r) => { const x = m.find((y) => y && (y as RiskMapRow).code === r.code) as RiskMapRow | undefined; return x && levelOk(x.level) ? { code: r.code, level: x.level } : r; });
}
export const saveRiskMap = (rows: readonly RiskMapRow[]): boolean => writeJSON(RISK_MAP_KEY, { v: RISK_MAP_SCHEMA, rows });
export const clearRiskMap = (): boolean => writeJSON(RISK_MAP_KEY, { v: RISK_MAP_SCHEMA, rows: riskMapDefault() });
