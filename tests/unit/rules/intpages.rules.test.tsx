// Rule guards: the pages of Data & Integration are submenus of the sidebar group, each with its own route (ids: docs/design-system/rules-register.md, DI-10 to DI-12, owner decision 2026-11-02).
// A failing test here means a rule is broken: do not weaken it.
import type { ReactNode } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { INT_PAGES, INT_PAGE_PERM, isIntPage } from '../../../src/domain/integration/pages';
import { navCur, navGroups } from '../../../src/domain/roles/nav';
import { ROLES } from '../../../src/domain/roles/roles';
import { RulesCfgPage } from '../../../src/features/admin/RulesCfgPage';
import { LogProvider } from '../../../src/features/log/LogProvider';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';
import { translate } from '../../../src/i18n';

const T = (k: string) => translate('en', k);
function Host({ children }: { children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><LogProvider>{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); window.location.hash = ''; });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const mount = async (sub?: string) => { signIn('adm'); render(<Host><RulesCfgPage route="integration" sub={sub} /></Host>); await act(async () => { vi.advanceTimersByTime(0); }); };
const q = (s: string) => document.querySelector(s);
const kids = (role: string) => navGroups(role as never).flatMap((g) => g.items).find((i) => i.k === 'integration-g')?.kids ?? [];

describe('The pages of Data & Integration', () => {
  it('[DI-10] the Administrator has the group "Data & Integration" with five submenus in this order (Execution routing last, XR-06), each with its own route; the group sits where the single entry sat', () => {
    expect(INT_PAGES).toEqual(['sources', 'signals', 'outbox', 'entities', 'routing']);
    expect(kids('adm').map((k) => [k.k, k.href, k.labelKey])).toEqual(INT_PAGES.map((p) => ['integration/' + p, '#/integration/' + p, 'nav.int.' + p]));
    const g = navGroups('adm').find((x) => x.items.some((i) => i.k === 'integration-g'))!;
    expect(g.key).toBe('admin'); expect(g.items.find((i) => i.k === 'integration-g')!.labelKey).toBe('nav.integration');
    for (const p of INT_PAGES) { expect(T('nav.int.' + p)).not.toBe('nav.int.' + p); expect(T('sub.int.' + p)).not.toBe('sub.int.' + p); }
  });
  it('[DI-10] the current entry is the page: a Data & Integration route is "integration/<page>", an unknown or missing page is the first; other routes keep their key', () => {
    expect(navCur('integration', 'outbox')).toBe('integration/outbox'); expect(navCur('integration')).toBe('integration/sources'); expect(navCur('integration', 'nope')).toBe('integration/sources');
    expect(navCur('rules')).toBe('rules'); expect(isIntPage('signals')).toBe(true); expect(isIntPage('x')).toBe(false); expect(isIntPage(undefined)).toBe(false);
  });
  it('[DI-10] each page shows only its own part: sources (the five source systems and the field mapping), signals (events, signal mapping, queue, priority), outbox (outgoing messages)', async () => {
    await mount('sources'); expect(document.querySelectorAll('[data-int-src]').length).toBe(5); expect(q('[data-int-map]')).not.toBeNull(); expect(q('[data-testid=xs-sum]')).toBeNull(); expect(q('h1')!.textContent).toBe(T('nav.int.sources')); cleanup();
    await mount('signals'); expect(q('[data-testid=xs-sum]')).not.toBeNull(); expect(q('[data-int-src]')).toBeNull(); expect(document.body.textContent).toContain(T('xs.map.t')); expect(document.body.textContent).not.toContain(T('xs.o.t')); expect(q('h1')!.textContent).toBe(T('nav.int.signals')); cleanup();
    await mount('outbox'); expect(document.body.textContent).toContain(T('xs.o.t')); expect(q('[data-testid=xs-sum]')).toBeNull(); expect(q('[data-int-src]')).toBeNull(); expect(q('h1')!.textContent).toBe(T('nav.int.outbox'));
  });
  it('[DI-10] the breadcrumb reads Home, Data & Integration (the first page), the page', async () => {
    await mount('outbox'); const a = [...document.querySelectorAll('.crumb a')].map((x) => [x.textContent, x.getAttribute('href')]);
    expect(a).toEqual([[T('nav.home'), '#/home'], [T('nav.integration'), '#/integration/sources']]); expect(q('.crumb [aria-current]')!.textContent).toBe(T('nav.int.outbox'));
  });
  it('[DI-11] the old address #/integration (no page) and an unknown page open the first page without a page of their own', async () => {
    await mount(); expect(window.location.hash).toBe('#/integration/sources'); expect(q('h1')).toBeNull(); cleanup();
    window.location.hash = ''; await mount('nope'); expect(window.location.hash).toBe('#/integration/sources');
  });
  it('[DI-12] a page that needs a permission is a submenu only for a role that has it; the entity pack page asks for adm.signals and no page is gated by the pack state', () => {
    expect(INT_PAGE_PERM.entities).toBe('adm.signals'); expect(INT_PAGE_PERM.sources + INT_PAGE_PERM.signals + INT_PAGE_PERM.outbox).toBe('');
    for (const r of ['rm', 'sup', 'mkt']) { expect((ROLES as unknown as Record<string, { nav: readonly string[] }>)[r]!.nav).not.toContain('integration'); expect(kids(r)).toEqual([]); }
    expect(ROLES.adm.perms).toContain('adm.signals'); expect(kids('adm').length).toBe(5);
  });
});
