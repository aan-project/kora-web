// The page body for a route, one chunk per page (M13.4): a page's code is fetched when its route is first opened. The route marker is rendered at once,
// the page appears when its chunk has loaded (nothing is shown meanwhile; the shell stays). Unit tests use RoutedPage.eager.tsx.
import { lazy, Suspense, type ComponentType } from 'react';
import { PagePlaceholder } from './pages/PlaceholderPages';
import { RouteMarker } from './RouteMarker';
import { pageId, pageKey, type PageKey } from './routeKey';
import type { PageInfo } from './routing/RouteGate';

type P = { id: string };
const L = <T,>(load: () => Promise<T>, pick: (m: T) => ComponentType<P>) => lazy(() => load().then((m) => ({ default: pick(m) })));
const noId = (C: ComponentType) => (() => <C />) as ComponentType<P>;
const ISSUES = L(() => import('../features/issues/IssuesPage'), (m) => m.IssuesRoute);
const REPORTS = L(() => import('../features/reports/ReportsPage'), (m) => m.ReportsRoute);
const BODY: Record<PageKey, ComponentType<P>> = {
  design: L(() => import('../features/design/DesignPage'), (m) => m.DesignRoute),
  home: L(() => import('../features/home/HomePage'), (m) => noId(m.HomePage)),
  opp: L(() => import('../features/opportunities/OppListRoute'), (m) => noId(m.OppListRoute)),
  oppd: L(() => import('../features/opportunities/OppDetailPage'), (m) => m.OppDetailPage),
  cust: L(() => import('../features/customers/CustListRoute'), (m) => noId(m.CustListRoute)),
  custd: L(() => import('../features/customers/Cust360Page'), (m) => m.Cust360Page),
  act: L(() => import('../features/activities/ActListRoute'), (m) => noId(m.ActListRoute)),
  an: L(() => import('../features/analytics/AnalyticsPage'), (m) => noId(m.AnalyticsRoute)),
  mkt: L(() => import('../features/marketing/MarketingPage'), (m) => noId(m.MarketingRoute)),
  mktseg: L(() => import('../features/marketing/MarketingFormPages'), (m) => m.SegmentFormRoute),
  mktbrief: L(() => import('../features/marketing/MarketingFormPages'), (m) => m.BriefFormRoute),
  mktreq: L(() => import('../features/marketing/MarketingFormPages'), (m) => m.RequestPageRoute),
  brand: L(() => import('../features/admin/BrandingPage'), (m) => noId(m.BrandingRoute)),
  rules: L(() => import('../features/rules/RulesListPage'), (m) => noId(m.RulesRoute)),
  ruled: L(() => import('../features/rules/RuleDetailPage'), (m) => m.RuleDetailPage),
  rulee: L(() => import('../features/rules/RuleEditorPage'), (m) => m.RuleEditorPage),
  users: L(() => import('../features/admin/UsersPage'), (m) => noId(m.UsersRoute)),
  scoring: L(() => import('../features/admin/RulesCfgPage'), (m) => noId(m.ScoringRoute)),
  catalog: L(() => import('../features/products/ProductsPage'), (m) => noId(m.ProductsRoute)),
  catalogd: L(() => import('../features/products/ProductDetailPage'), (m) => m.ProductDetailPage),
  detection: L(() => import('../features/admin/RulesCfgPage'), (m) => noId(m.DetectionRoute)),
  logpolicy: L(() => import('../features/admin/RulesCfgPage'), (m) => noId(m.LogPolicyRoute)),
  integration: L(() => import('../features/admin/RulesCfgPage'), (m) => m.IntegrationRoute),
  intform: L(() => import('../features/admin/RulesCfgPage'), (m) => m.IntegrationRoute),
  audit: L(() => import('../features/log/AuditPage'), (m) => noId(m.AuditRoute)),
  mylog: L(() => import('../features/log/MyLogPage'), (m) => noId(m.MyLogRoute)),
  reports: REPORTS,
  repcfg: REPORTS,   // the same component: the state of the page (the preview) stays while the person configures (rule DK-01)
  help: L(() => import('../features/help/HelpPage'), (m) => m.HelpRoute),
  helpd: L(() => import('../features/help/HelpPage'), (m) => m.HelpRoute),
  issues: ISSUES,
  issuesd: ISSUES,   // the same component: the list and the page of one report
};
export function RoutedPage({ page }: { page: PageInfo }) {
  const k = pageKey(page);
  if (!k) return <PagePlaceholder page={page} />;
  const Body = BODY[k];
  return <><RouteMarker page={page} /><Suspense fallback={null}><Body id={pageId(page)} /></Suspense></>;
}
