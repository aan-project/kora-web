// The page body for a route, with every page imported up front. Production uses RoutedPage.tsx (one chunk per page); the unit tests render this one because
// a lazy page would need an async wait in each of them. Both read the same route -> page table (routeKey.ts).
import type { ReactNode } from 'react';
import { DesignRoute } from '../features/design/DesignPage';
import { HomePage } from '../features/home/HomePage';
import { RuleDetailPage } from '../features/rules/RuleDetailPage';
import { RuleEditorPage } from '../features/rules/RuleEditorPage';
import { RulesRoute } from '../features/rules/RulesListPage';
import { MarketingRoute } from '../features/marketing/MarketingPage';
import { BriefFormRoute, RequestPageRoute, SegmentFormRoute } from '../features/marketing/MarketingFormPages';
import { BrandingRoute } from '../features/admin/BrandingPage';
import { UsersRoute } from '../features/admin/UsersPage';
import { DetectionRoute, IntegrationRoute, LogPolicyRoute, ScoringRoute } from '../features/admin/RulesCfgPage';
import { ProductsRoute } from '../features/products/ProductsPage';
import { ProductDetailPage } from '../features/products/ProductDetailPage';
import { AuditRoute } from '../features/log/AuditPage';
import { MyLogRoute } from '../features/log/MyLogPage';
import { AnalyticsRoute } from '../features/analytics/AnalyticsPage';
import { ReportsRoute } from '../features/reports/ReportsPage';
import { HelpRoute } from '../features/help/HelpPage';
import { IssuesRoute } from '../features/issues/IssuesPage';
import { ActListRoute } from '../features/activities/ActListRoute';
import { OppDetailPage } from '../features/opportunities/OppDetailPage';
import { Cust360Page } from '../features/customers/Cust360Page';
import { CustListRoute } from '../features/customers/CustListRoute';
import { OppListRoute } from '../features/opportunities/OppListRoute';
import { PagePlaceholder } from './pages/PlaceholderPages';
import { RouteMarker } from './RouteMarker';
import { pageId, pageKey, type PageKey } from './routeKey';
import type { PageInfo } from './routing/RouteGate';

const BODY: Record<PageKey, (id: string) => ReactNode> = {
  design: (id) => <DesignRoute id={id} />, home: () => <HomePage />, opp: () => <OppListRoute />, oppd: (id) => <OppDetailPage id={id} />, cust: () => <CustListRoute />, custd: (id) => <Cust360Page id={id} />,
  act: () => <ActListRoute />, an: () => <AnalyticsRoute />, mkt: () => <MarketingRoute />, mktseg: (id) => <SegmentFormRoute id={id} />, mktbrief: (id) => <BriefFormRoute id={id} />, mktreq: (id) => <RequestPageRoute id={id} />, brand: () => <BrandingRoute />, rules: () => <RulesRoute />, ruled: (id) => <RuleDetailPage id={id} />,
  rulee: (id) => <RuleEditorPage id={id} />, users: () => <UsersRoute />, scoring: () => <ScoringRoute />, catalog: () => <ProductsRoute />, catalogd: (id) => <ProductDetailPage id={id} />, detection: () => <DetectionRoute />,
  logpolicy: () => <LogPolicyRoute />, integration: (id) => <IntegrationRoute id={id} />, intform: (id) => <IntegrationRoute id={id} />, audit: () => <AuditRoute />, mylog: () => <MyLogRoute />, reports: () => <ReportsRoute />, repcfg: (id) => <ReportsRoute id={id} />, help: (id) => <HelpRoute id={id} />, helpd: (id) => <HelpRoute id={id} />, issues: (id) => <IssuesRoute id={id} />, issuesd: (id) => <IssuesRoute id={id} />,
};
export function RoutedPage({ page }: { page: PageInfo }) {
  const k = pageKey(page);
  return k ? <><RouteMarker page={page} />{BODY[k](pageId(page))}</> : <PagePlaceholder page={page} />;
}
