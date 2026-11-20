// Product catalogue, the customers who hold a product (rule PD-06): the holdings are DEMO data made from the product code and the customer id, so the same product always has the same holders.
// What a person sees follows the scope of the role: an RM the own customers, a Branch Manager the team (the whole subtree of the hierarchy), Marketing everyone; an Administrator (scope `none`) only the count and the total, no names.
import type { Customer } from '../data/types.ts';
import { inScope, type AccessFlags } from '../roles/access.ts';
import { ROLES, type RoleKey } from '../roles/roles.ts';
import type { ProductInfo } from './directory.ts';
import { NO_CTX, portfolioOf, type PortfolioCtx } from './portfolio.ts';

export interface Holder { cid: string; name: string; seg: string; rm: string; units: number | null; value: number; since: string }
export interface Holders { /** the rows this role may see (empty for an Administrator) */ rows: Holder[]; /** the customers who hold the product, everyone counted */ count: number; total: number; /** the customers who hold it inside the scope of the role (the count of the list) */ scoped: number; scopedTotal: number; names: boolean }
/** All the holders of a product, whoever may see them (the base of the other functions). Rule DA-02: a holder is a customer whose portfolio (`portfolioOf`) has the product, so this page and Customer 360 always say the same. */
export function allHolders(p: ProductInfo, customers: readonly Customer[], ctx: PortfolioCtx = NO_CTX): Holder[] {
  const out: Holder[] = [];
  customers.forEach((c) => {
    const h = portfolioOf(c, ctx).find((x) => x.code === p.code); if (!h) return;
    out.push({ cid: c.id, name: c.name, seg: c.seg, rm: c.rm, units: h.units, value: h.value, since: h.since });
  });
  return out.sort((a, b) => b.value - a.value || a.cid.localeCompare(b.cid));
}
/** What a role sees of the holders. An Administrator gets no rows: only the numbers. */
export function holdersFor(p: ProductInfo, customers: readonly Customer[], role: RoleKey, sessName: string | null, flags: AccessFlags = {}, ctx: PortfolioCtx = NO_CTX): Holders {
  const all = allHolders(p, customers, ctx), sc = ROLES[role].scope, names = sc !== 'none';
  const mine = names ? all.filter((h) => inScope(role, h.rm, sessName, flags)) : [];
  const sum = (l: readonly Holder[]) => l.reduce((n, h) => n + h.value, 0);
  return { rows: mine, count: all.length, total: sum(all), scoped: names ? mine.length : all.length, scopedTotal: names ? sum(mine) : sum(all), names };
}
