// Applies resolveRoute() to the current HashRouter location. `canAccess` is injected so that M2 can supply the real
// role check (navOk/pageAllowed); until then it is absent and every known route renders.
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../providers/SessionProvider';
import { resolveRoute, type RouteKey } from './routes';

export interface PageInfo { route: RouteKey; arg: string; sub: string }

export function RouteGate({ login, page, restricted, canAccess }: {
  login: ReactNode;
  page: (p: PageInfo) => ReactNode;
  restricted?: (p: PageInfo) => ReactNode;
  canAccess?: (route: RouteKey) => boolean;
}) {
  const { pathname } = useLocation();
  const { signedIn } = useSession();
  const r = resolveRoute('#' + pathname, signedIn);
  if (r.kind === 'redirect') return <Navigate replace to={r.to.slice(1)} />;
  if (r.kind === 'login') return <>{login}</>;
  if (canAccess && !canAccess(r.route) && restricted) return <>{restricted(r)}</>;
  return <>{page(r)}</>;
}
