// Execution routing (rule XR-06): for each of the eight categories the group address of the team that executes, and the working days it has to confirm. The Administrator keeps it in
// Data & Integration; the members of a group are kept by the IT of the bank, not by Kora. Kept in the browser under `kora.react.execroute`; a damaged value gives the defaults back.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import { PRODUCT_CATS, type ProductCat } from '../products/taxonomy.ts';

export interface XRoute { /** the name of the team */ team: string; /** the group address (a distribution list) */ email: string; /** working days to confirm */ within: number }
export type XRoutes = Record<ProductCat, XRoute>;
export const ROUTE_KEY = 'execroute', ROUTE_SCHEMA = 1, WITHIN_MAX = 20;
/** The first routing: the teams of the email sheet; Mutual fund 2 working days, Bonds, Stocks and FX 1, the others 2 (owner decision 2026-11-10). */
export const ROUTE_DEFAULT: Readonly<XRoutes> = {
  mf: { team: 'Investment specialist', email: 'investment-specialist@bank', within: 2 },
  bond: { team: 'Dealer', email: 'dealer-fixedincome@bank', within: 1 },
  casa: { team: 'Operations account', email: 'operations-account@bank', within: 2 },
  td: { team: 'Operations deposit', email: 'operations-deposit@bank', within: 2 },
  fx: { team: 'Dealer treasury', email: 'dealer-treasury@bank', within: 1 },
  stock: { team: 'Dealer equity', email: 'dealer-equity@bank', within: 1 },
  gold: { team: 'Dealer equity', email: 'dealer-equity@bank', within: 1 },   // ETF Gold: the same as Stocks; not offered in the form or on the routing page (EXEC_CATS)
  bancas: { team: 'Bancassurance operations', email: 'bancassurance-ops@bank', within: 2 },
  credit: { team: 'Credit operations', email: 'operations-credit@bank', within: 2 },
};
export const routeDefault = (): XRoutes => Object.fromEntries(PRODUCT_CATS.map((c) => [c, { ...ROUTE_DEFAULT[c] }])) as XRoutes;
/** A group address: a local part, @, a domain without a space (the group addresses of the bank end in @bank). */
export const emailOk = (s: string): boolean => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*$/.test(s.trim());
export const withinOk = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= WITHIN_MAX;
/** The message key of what is wrong in a route, or ''. An empty address is allowed: it means no route (the request is recorded as failed, XR-05). */
export function routeErr(r: XRoute): '' | 'xr.rt.team' | 'xr.rt.email' | 'xr.rt.within' {
  if (!r.team.trim()) return 'xr.rt.team';
  if (r.email.trim() && !emailOk(r.email)) return 'xr.rt.email';
  return withinOk(r.within) ? '' : 'xr.rt.within';
}
export function loadRoutes(): XRoutes {
  const raw = readJSON<unknown>(ROUTE_KEY, null), d = routeDefault();
  if (!raw || typeof raw !== 'object' || (raw as { v?: number }).v !== ROUTE_SCHEMA) return d;
  const m = (raw as { routes?: Record<string, unknown> }).routes ?? {};
  for (const c of PRODUCT_CATS) {
    const x = m[c] as Partial<XRoute> | undefined;
    if (x && typeof x.team === 'string' && typeof x.email === 'string' && withinOk(x.within)) { const r = { team: x.team, email: x.email, within: x.within }; if (!routeErr(r)) d[c] = r; }
  }
  return d;
}
export const saveRoutes = (r: XRoutes): boolean => writeJSON(ROUTE_KEY, { v: ROUTE_SCHEMA, routes: r });
export const clearRoutes = (): boolean => writeJSON(ROUTE_KEY, { v: ROUTE_SCHEMA, routes: routeDefault() });
