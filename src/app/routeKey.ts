// Which page body a route shows (shared by the lazy production map and the eager test map, so they cannot drift apart).
import { intFormOf } from '../domain/integration/pages.ts';
import type { PageInfo } from './routing/RouteGate';

export type PageKey =
  | 'design' | 'home' | 'opp' | 'oppd' | 'cust' | 'custd' | 'act' | 'an' | 'mkt' | 'mktseg' | 'mktbrief' | 'mktreq' | 'brand' | 'rules' | 'ruled' | 'rulee' | 'users' | 'scoring' | 'catalog' | 'catalogd' | 'detection' | 'logpolicy' | 'integration' | 'intform' | 'audit' | 'mylog' | 'reports' | 'repcfg' | 'help' | 'helpd' | 'issues' | 'issuesd';

/** Page layout per page key (rule SB-05, owner decision 2026-10-24): 'detail' = one entity worked on full width (detail, editor); the sidebar collapses there whatever the preference.
 *  The Record is exhaustive, so a new page key does not compile until it declares its layout: a new detail page needs `layout: 'detail'` here and nothing in AppShell. */
export const PAGE_LAYOUT: Readonly<Record<PageKey, 'list' | 'detail'>> = {
  design: 'list', home: 'list', opp: 'list', oppd: 'detail', cust: 'list', custd: 'detail', act: 'list', an: 'list', mkt: 'list', mktseg: 'detail', mktbrief: 'detail', mktreq: 'detail', brand: 'list', rules: 'list', ruled: 'detail', rulee: 'detail',
  users: 'list', scoring: 'list', catalog: 'list', catalogd: 'detail', detection: 'list', logpolicy: 'list', integration: 'list', intform: 'detail', audit: 'list', mylog: 'list', reports: 'list', repcfg: 'detail', help: 'list', helpd: 'detail', issues: 'list', issuesd: 'detail',
};

export function pageKey(page: PageInfo): PageKey | null {
  const r = page.route as string;
  if (r === 'design' || r === 'home') return r;
  if (r === 'activities') return 'act';
  if (r === 'opportunities') return page.arg ? 'oppd' : 'opp';
  if (r === 'customers') return page.arg ? 'custd' : 'cust';
  if (r === 'analytics') return 'an';
  if (r === 'marketing') return page.arg === 'segment' && page.sub ? 'mktseg' : page.arg === 'brief' && page.sub ? 'mktbrief' : page.arg === 'request' && page.sub ? 'mktreq' : 'mkt';   // the add / edit form pages (rule DK-01)
  if (r === 'branding') return 'brand';
  if (r === 'rules') return !page.arg ? 'rules' : page.arg === 'new' || page.sub === 'edit' ? 'rulee' : 'ruled';
  if (r === 'help') return page.arg ? 'helpd' : 'help';
  if (r === 'issues') return page.arg ? 'issuesd' : 'issues';   // the page of one report (DS 2.67)
  if (r === 'catalog') return page.arg ? 'catalogd' : 'catalog';
  if (r === 'integration') return intFormOf(pageId(page)) ? 'intform' : 'integration';   // the add / edit form pages of Data & Integration (rule DK-01)
  if (r === 'reports') return page.arg === 'configure' ? 'repcfg' : 'reports';   // the page Configure a report (rule DK-01)
  if (['users', 'scoring', 'detection', 'logpolicy', 'audit', 'mylog'].includes(r)) return r as PageKey;
  return null;
}
/** Id handed to the detail and editor pages ('' for a new rule). */
export const pageId = (page: PageInfo): string => (page.route === 'marketing' ? (page.sub === 'new' ? '' : page.sub ?? '') : page.route === 'integration' ? (page.sub ? page.arg + '/' + page.sub : page.arg ?? '') : page.arg === 'new' ? '' : page.arg ?? '');

/** True for a route whose page has the detail layout (Opportunity detail, Customer 360, Signal rule detail, Signal rule editor). */
export const isDetailPage = (page: PageInfo): boolean => { const k = pageKey(page); return !!k && PAGE_LAYOUT[k] === 'detail'; };
/** Identity of the current page, for state that must end when the route changes. */
export const pageRouteId = (page: PageInfo): string => `${page.route}/${page.arg ?? ''}/${page.sub ?? ''}`;
