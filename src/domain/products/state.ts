// Product catalogue, who may change what (rules PD-01, PD-02, PD-10) and the saved availability of the products that are not the engine's own (the engine's ten keep `pcat`, `savePcat`).
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import { roleHas } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';

/** Only an Administrator changes whether a product is available; every role sees the catalogue (PD-01). */
export const canChangeAvail = (role: RoleKey): boolean => roleHas(role, 'adm.rules');
/** Rates and fees are shown as the source sends them: nobody edits them in this product, whatever the role (PD-02). */
export const canEditRate = (_role: RoleKey): boolean => false;

export const AVAIL_KEY = 'pdavail';
export const loadAvail = (): Record<string, boolean> => {
  const v = readJSON<unknown>(AVAIL_KEY, {});
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === 'boolean')) as Record<string, boolean> : {};
};
export const saveAvail = (m: Record<string, boolean>): void => { writeJSON(AVAIL_KEY, m); };
