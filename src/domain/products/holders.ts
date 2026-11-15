// Product catalogue, the customers who hold a product (rule PD-06): the holdings are DEMO data made from the product code and the customer id, so the same product always has the same holders.
// What a person sees follows the scope of the role: an RM the own customers, a Supervisor the team (the whole subtree of the hierarchy), Marketing everyone; an Administrator (scope `none`) only the count and the total, no names.
import type { Customer } from '../data/types.ts';
import { dAdd } from '../data/dates.ts';
import { inScope, type AccessFlags } from '../roles/access.ts';
import { ROLES, type RoleKey } from '../roles/roles.ts';
import type { ProductInfo } from './directory.ts';
import { hash, rng } from './rng.ts';

export interface Holder { cid: string; name: string; seg: string; rm: string; units: number | null; value: number; since: string }
export interface Holders { /** the rows this role may see (empty for an Administrator) */ rows: Holder[]; /** the customers who hold the product, everyone counted */ count: number; total: number; /** the customers who hold it inside the scope of the role (the count of the list) */ scoped: number; scopedTotal: number; names: boolean }
const SHARE: Readonly<Record<string, number>> = { mf: 36, bond: 20, casa: 62, td: 32, fx: 8, stock: 12, gold: 9, bancas: 16, credit: 26 };

/** All the holders of a product, whoever may see them (the base of the other functions). */
export function allHolders(p: ProductInfo, customers: readonly Customer[]): Holder[] {
  const out: Holder[] = [], span = Math.max(30, Math.round((Date.parse(dAdd(0)) - Date.parse(p.launch)) / 864e5));
  customers.forEach((c) => {
    if (hash(p.code + ':' + c.id) % 100 >= (SHARE[p.category] ?? 10)) return;
    const r = rng('h:' + p.code + ':' + c.id), value = Math.max(0.01, Math.round(c.aum * (0.03 + r() * 0.3) * 100) / 100) * 1e9;
    const nav = typeof p.m.nav === 'number' ? p.m.nav : typeof p.m.price === 'number' ? p.m.price : 0;
    out.push({ cid: c.id, name: c.name, seg: c.seg, rm: c.rm, units: nav ? Math.round(value / nav) : null, value: Math.round(value), since: dAdd(-Math.round(r() * span)) });
  });
  return out.sort((a, b) => b.value - a.value || a.cid.localeCompare(b.cid));
}
/** What a role sees of the holders. An Administrator gets no rows: only the numbers. */
export function holdersFor(p: ProductInfo, customers: readonly Customer[], role: RoleKey, sessName: string | null, flags: AccessFlags = {}): Holders {
  const all = allHolders(p, customers), sc = ROLES[role].scope, names = sc !== 'none';
  const mine = names ? all.filter((h) => inScope(role, h.rm, sessName, flags)) : [];
  const sum = (l: readonly Holder[]) => l.reduce((n, h) => n + h.value, 0);
  return { rows: mine, count: all.length, total: sum(all), scoped: names ? mine.length : all.length, scopedTotal: names ? sum(mine) : sum(all), names };
}
