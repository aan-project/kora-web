import type { PageInfo } from './routing/RouteGate';

/** Route marker of the real pages (the placeholder carries the same test id as visible text): screen readers skip it, tests and e2e read it. */
export const RouteMarker = ({ page }: { page: PageInfo }) => <span className="sr-only" aria-hidden="true" data-testid="route">route={page.route} arg={page.arg || '-'} sub={page.sub || '-'}</span>;
