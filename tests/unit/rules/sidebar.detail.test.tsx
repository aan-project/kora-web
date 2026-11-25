// Rule guards: the sidebar on detail-layout pages (SB-05, SB-30; owner decision 2026-10-24). Ids: docs/design-system/rules-register.md.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { LoginView } from '../../../src/features/auth/LoginView';
import { PagePlaceholder } from '../../../src/app/pages/PlaceholderPages';
import { OverlayProvider } from '../../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../../src/app/providers/VeilProvider';
import { RouteGate } from '../../../src/app/routing/RouteGate';
import { AppShell } from '../../../src/app/shell/AppShell';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';
import { PAGE_LAYOUT, isDetailPage, pageKey, type PageKey } from '../../../src/app/routeKey';
import { ROUTES } from '../../../src/app/routing/routes';

const page = (route: string, arg = '', sub = '') => ({ route, arg, sub }) as never;

describe('detail layout is declared per page key [SB-30]', () => {
  it('[SB-30] exactly these routes have the detail layout: Help Center topic, article and report, problem report, product detail, opportunity detail, Customer 360, Signal rule detail, Signal rule editor (new and edit)', () => {
    const detail: string[] = [];
    for (const r of ROUTES) for (const [arg, sub] of [['', ''], ['X-1', ''], ['X-1', 'edit'], ['new', '']]) if (isDetailPage(page(r, arg, sub))) detail.push(`${r}/${arg}${sub ? '/' + sub : ''}`);
    expect(detail.sort()).toEqual(['analytics/X-1', 'analytics/X-1/edit', 'analytics/new', 'catalog/X-1', 'catalog/X-1/edit', 'catalog/new', 'customers/X-1', 'customers/X-1/edit', 'customers/new', 'help/X-1', 'help/X-1/edit', 'help/new', 'issues/X-1', 'issues/X-1/edit', 'issues/new', 'opportunities/X-1', 'opportunities/X-1/edit', 'opportunities/new', 'rules/X-1', 'rules/X-1/edit', 'rules/new'].sort());
  });
  it('[SB-30] list, overview and admin pages are not detail pages, with or without an argument', () => {
    for (const r of ['home', 'reports', 'activities', 'users', 'audit', 'mylog', 'branding', 'design', 'integration', 'scoring', 'detection', 'logpolicy']) { expect(isDetailPage(page(r)), r).toBe(false); expect(isDetailPage(page(r, 'X-1')), r).toBe(false); }
    expect(isDetailPage(page('catalog')), 'catalog').toBe(false); expect(isDetailPage(page('catalog', 'RDPT-D02')), 'catalog/:code').toBe(true);   // SB-30 amended 2026-11-09: the product detail
    expect(isDetailPage(page('analytics')), 'analytics').toBe(false); expect(isDetailPage(page('analytics', 'Maya Putri')), 'analytics/:rm').toBe(true);   // SB-30 amended 2026-11-25 (owner: "Ya, ubah SB-30"): the page of one RM (RD-01)
    for (const r of ['opportunities', 'customers', 'rules']) expect(isDetailPage(page(r)), r).toBe(false);
  });
  it('[SB-30] every page key declares its layout (the table is exhaustive) and a new key with layout detail is a detail page', () => {
    const keys = Object.keys(PAGE_LAYOUT) as PageKey[]; expect(keys.length).toBeGreaterThanOrEqual(22);
    for (const r of ROUTES) for (const arg of ['', 'X-1', 'new']) { const k = pageKey(page(r, arg)); if (k) expect(PAGE_LAYOUT[k], `${r}/${arg}`).toMatch(/^(list|detail)$/); }
    expect(keys.filter((k) => PAGE_LAYOUT[k] === 'detail').sort()).toEqual(['catalogd', 'custd', 'helpd', 'intform', 'issuesd', 'oppd', 'repcfg', 'rmd', 'ruled', 'rulee']);
  });
});

function GoTo({ to, id }: { to: string; id: string }) { const n = useNavigate(); return <button type="button" data-testid={id} onClick={() => n(to)}>go</button>; }
function Shell({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <GoTo to="/customers/CUS-0001" id="to-c360" /><GoTo to="/rules/SRL-001" id="to-rule" /><GoTo to="/rules/new" id="to-new" /><GoTo to="/opportunities" id="to-list" /><GoTo to="/opportunities/OPP-0001" id="to-opp" />
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
const coll = () => document.querySelector('.shell')!.classList.contains('coll');
const prefs = () => JSON.parse(localStorage.getItem('kora.react.prefs') || '{}') as { sidebar?: string };
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 }); });
afterEach(cleanup);

describe('sidebar on detail pages [SB-30]', () => {
  it('[SB-30] a detail page opens collapsed with preference Auto, Expanded or Collapsed', () => {
    signIn('adm');
    for (const sidebar of [undefined, 'expanded', 'collapsed']) for (const at of ['/opportunities/OPP-0001', '/customers/CUS-0001', '/rules/SRL-001', '/rules/SRL-001/edit', '/rules/new']) {
      cleanup(); localStorage.setItem('kora.react.prefs', JSON.stringify(sidebar ? { sidebar } : {})); render(<Shell at={at} />); expect(coll(), `${sidebar} ${at}`).toBe(true);
    }
  });
  it('[SB-30] the edge button on a detail page overrides that page only: the stored preference stays, the override ends with the route and the list follows the preference again', () => {
    signIn('adm'); localStorage.setItem('kora.react.prefs', JSON.stringify({ sidebar: 'collapsed' })); render(<Shell at="/opportunities/OPP-0001" />);
    fireEvent.click(screen.getByTestId('sb-edge')); expect(coll()).toBe(false); expect(prefs().sidebar).toBe('collapsed');
    fireEvent.click(screen.getByTestId('to-list')); expect(coll()).toBe(true);                       // list: the stored Collapsed
    fireEvent.click(screen.getByTestId('to-opp')); expect(coll()).toBe(true);                        // the same detail page again: the old override is gone
    cleanup(); localStorage.setItem('kora.react.prefs', JSON.stringify({ sidebar: 'expanded' })); render(<Shell at="/opportunities/OPP-0001" />);
    fireEvent.click(screen.getByTestId('to-list')); expect(coll()).toBe(false);                      // list: the stored Expanded
  });
  it('[SB-30] moving from one detail page to another stays collapsed at every render (no expand-then-collapse), also after an override on the first one', () => {
    signIn('adm'); localStorage.setItem('kora.react.prefs', JSON.stringify({ sidebar: 'expanded' })); render(<Shell at="/opportunities/OPP-0001" />);
    const seen: boolean[] = [], shell = document.querySelector('.shell')!; const mo = new MutationObserver(() => seen.push(coll())); mo.observe(shell, { attributes: true, attributeFilter: ['class'] });
    fireEvent.click(screen.getByTestId('to-c360')); fireEvent.click(screen.getByTestId('to-rule')); fireEvent.click(screen.getByTestId('to-new')); mo.disconnect();
    expect(coll()).toBe(true); expect(seen.every(Boolean)).toBe(true);
    fireEvent.click(screen.getByTestId('sb-edge')); expect(coll()).toBe(false);                      // override on the rule editor
    const seen2: boolean[] = []; const mo2 = new MutationObserver(() => seen2.push(coll())); mo2.observe(document.querySelector('.shell')!, { attributes: true, attributeFilter: ['class'] });
    fireEvent.click(screen.getByTestId('to-rule')); mo2.disconnect(); expect(coll()).toBe(true); expect(seen2.every(Boolean)).toBe(true);
  });
});
