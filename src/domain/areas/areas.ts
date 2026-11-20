// The areas of the bank (rules AR-01 to AR-06, owner decision 2026-11-20): where a Signal rule applies. The list comes from Core Banking (the master data of the branches and cities) and is read only in Kora: nobody here edits it.
// A person belongs to the area of his unit; a customer belongs to the area of his RM (the RM is given to the customer by the branch where the account was opened). `all` means every area.
import { DEMO_ORG } from '../org/demo.ts';

export const AREA_ALL = 'all';
export interface Area { id: string; name: string }
/** The master data of Core Banking (demo copy). The names are place names: they are not translated. */
export const AREAS: readonly Area[] = [
  { id: 'jakarta', name: 'Jakarta' }, { id: 'depok', name: 'Depok' }, { id: 'bali', name: 'Bali' }, { id: 'bandung', name: 'Bandung' }, { id: 'surabaya', name: 'Surabaya' }, { id: 'medan', name: 'Medan' },
  { id: 'makassar', name: 'Makassar' }, { id: 'semarang', name: 'Semarang' }, { id: 'yogyakarta', name: 'Yogyakarta' }, { id: 'malang', name: 'Malang' }, { id: 'palembang', name: 'Palembang' },
];
export const isAreaId = (v: unknown): v is string => typeof v === 'string' && AREAS.some((a) => a.id === v);
export const areaName = (id: string): string => AREAS.find((a) => a.id === id)?.name ?? id;
/** The area of a unit of the bank: the area whose name the unit carries ("Jakarta Selatan" is Jakarta); null for the head office, which is in no area. */
export function unitArea(unit: string): string | null {
  const u = unit.trim().toLowerCase(); if (!u || u === 'head office') return null;
  return AREAS.find((a) => u.includes(a.name.toLowerCase()))?.id ?? 'jakarta';
}
const UNIT_OF = new Map(DEMO_ORG.map((u) => [u.name, u.unit]));
/** The area of a person of the demo directory; null for a person of no area (the Administrator at the head office); a name that is not in the directory is read as Jakarta, where the demo branch is. */
export const userArea = (name: string): string | null => (UNIT_OF.has(name) ? unitArea(UNIT_OF.get(name)!) : 'jakarta');
/** The area of a customer: the area of his RM. */
export const custArea = (c: { rm: string }): string => userArea(c.rm) ?? 'jakarta';
/** The areas of a rule; a rule without the field applies to every area. */
export const ruleAreas = (r: { areas?: readonly string[] | null }): readonly string[] => (r.areas && r.areas.length ? r.areas : [AREA_ALL]);
export const isAllAreas = (areas: readonly string[]): boolean => areas.includes(AREA_ALL);
/** Does a rule with these areas apply in `area`? */
export const inAreas = (areas: readonly string[], area: string | null): boolean => isAllAreas(areas) || (!!area && areas.includes(area));
/** A stored list of areas read back: only the known areas, no repeat; `all` wins; empty when nothing is left (the rule then applies to every area). */
export function cleanAreas(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const ids = [...new Set(v.filter((x): x is string => typeof x === 'string' && (x === AREA_ALL || isAreaId(x))))];
  return ids.includes(AREA_ALL) ? [AREA_ALL] : ids;
}
/** The areas a new rule starts with (rule AR-02): the Administrator every area; any other role the area of the person. */
export const defaultAreas = (role: string, actor: string): string[] => (role === 'adm' ? [AREA_ALL] : [userArea(actor) ?? 'jakarta']);
