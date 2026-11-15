// Admin Home: the setup checklist and the figures (prototype admChecks / admRail / admHome). Pure: brand, users, catalog, weights and data are passed in.
import type { Brand } from '../../design-system/tokens/palette.ts';
import { BDEF } from '../../design-system/tokens/palette.ts';
import { aStatus } from '../data/derive.ts';
import type { SeedData } from '../data/types.ts';
import type { Product } from '../rx/catalog.ts';
import { rxwOk, type RxWeights } from '../rx/weights.ts';
import { DEMO_USERS, type RoleKey } from '../roles/roles.ts';

export type AdmUser = readonly [name: string, role: RoleKey, team: string, status: 'active' | 'inactive'];
export interface AdmInputs { brand: Brand; users: readonly AdmUser[]; catalog: readonly Product[]; weights: RxWeights;
  /** the source systems of Data & Integration (rule HM-03): connected of total and whether all are connected with fresh data; without it the prototype's placeholder (0 of 6) */ src?: { conn: number; total: number; ok: boolean } }
/** The demo directory as the Users page will edit it: everyone active until changed. */
export const defaultUsers = (): AdmUser[] => DEMO_USERS.map((u) => [u[0], u[1], u[2], 'active'] as AdmUser);

/** Brand differs from the defaults in what the checklist looks at. */
export const brandCustom = (b: Brand): boolean => b.primary.toLowerCase() !== BDEF.primary || b.appName !== BDEF.appName || b.font !== BDEF.font || b.secondary.toLowerCase() !== BDEF.secondary;
/** Brand differs from the defaults in anything, logos and favicon included (hero summary and KPI). */
export const brandCustomAny = (b: Brand): boolean => brandCustom(b) || !!b.logoLight || !!b.logoDark || !!b.favicon;

export type AdmCheck = readonly [key: string, ok: boolean, href: string];
export function admChecks(i: AdmInputs): AdmCheck[] {
  const b = i.brand;
  return [
    ['brand', brandCustom(b), '#/branding'], ['logo', !!b.logoLight && !!b.logoDark, '#/branding'], ['fav', !!b.favicon, '#/branding'],
    ['admin', i.users.some((u) => u[1] === 'adm' && u[3] === 'active'), '#/users'], ['team', i.users.filter((u) => (u[1] === 'rm' || u[1] === 'sup') && u[3] === 'active').every((u) => !!u[2]), '#/users'],
    ['rules', rxwOk(i.weights), '#/scoring'], ['cat', i.catalog.every((p) => p.avail), '#/catalog'], ['src', i.src ? i.src.ok : false, '#/integration/sources'],
  ];
}
export interface AdmDq { fl: number; pd: number; ov: number; ex: number; ia: number }
export const admDq = (D: SeedData): AdmDq => ({
  fl: D.TXN.filter((x) => x.st === 'failed').length, pd: D.TXN.filter((x) => x.st === 'pending').length, ov: D.ACTS.filter((a) => aStatus(a) === 'overdue').length,
  ex: D.OPPS.filter((o) => o.status === 'expired').length, ia: D.CUS.filter((c) => c.status === 'inactive').length,
});
