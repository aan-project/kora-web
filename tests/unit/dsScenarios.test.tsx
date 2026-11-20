// Design System page under the design-screen scenarios (tokens / dssearch / copyfail) and the "Negative scenarios" section,
// against the frozen prototype (golden: baseline/golden/ds-scenarios.json and ds-page.json), plus behaviour (source-derived).
import { renderToStaticMarkup } from 'react-dom/server';
import { itOracle } from './helpers/rl02';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import scen from '../../baseline/golden/ds-scenarios.json';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../src/app/providers/VeilProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';
import { DesignPage, DesignSections, DS_ORDER } from '../../src/features/design/DesignPage';
import { RoutedPage } from '../../src/app/RoutedPage.eager';
import { ScenarioProvider, useScenario, type ScenarioApi } from '../../src/scenarios/ScenarioProvider';
import { canon } from './helpers/canon';

vi.mock('../../src/lib/cssVar', async () => {
  const g = await import('../../baseline/golden/ds-page.json');
  const cv = g.pages.en.cv as Record<string, string>;
  return { cv: (n: string) => cv[n] ?? '' };
});
beforeAll(() => {
  const orig = console.error.bind(console);
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (String(a[0]).includes('useLayoutEffect does nothing on the server')) return; orig(...a); });
});
afterAll(() => { vi.restoreAllMocks(); });
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.scrollTo = vi.fn() as unknown as typeof window.scrollTo; Element.prototype.scrollIntoView = vi.fn(); });
afterEach(() => cleanup());

const IDS: Record<string, string[]> = { tokens: ['ds-tokens'], dssearch: ['ds-search'], copyfail: ['ds-copy'], all: ['ds-tokens', 'ds-search', 'ds-copy'] };

describe('design page equals the prototype under the design scenarios (golden)', () => {
  it('golden provenance; the scenarios section is ported', () => {
    expect(scen.meta.oracleSha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(scen.meta.pageErrors).toEqual([]);
    expect(DS_ORDER.includes('scenarios')).toBe(true);
  });
  for (const [key, g] of Object.entries(scen.variants)) {
    const [lang, name] = key.split('.') as ['en' | 'id', string];
    itOracle('dsScenarios', `${key}: colors and scenarios sections`, () => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
      const d = document.createElement('div');
      d.innerHTML = renderToStaticMarkup(<PrefsProvider><SessionProvider><ScenarioProvider initialActive={IDS[name]!}><DesignSections /></ScenarioProvider></SessionProvider></PrefsProvider>);
      expect(canon(d.querySelector('section[data-ds="colors"]')!.outerHTML)).toBe(canon(g.colors));
      expect(canon(d.querySelector('section[data-ds="scenarios"]')!.outerHTML)).toBe(canon(g.scenarios));
    });
  }
});

let sc!: ScenarioApi;
function Probe() { sc = useScenario(); return null; }
const toast = vi.fn();
function Page({ page }: { page?: string }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider><DesignPage page={page} onToast={toast} /><Probe /></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const q = () => document.getElementById('dsq') as HTMLInputElement;

describe('design scenarios: behaviour', () => {
  beforeEach(() => toast.mockClear());
  it('search unavailable: field disabled, note instead of the count, nothing is filtered; restoring brings the search back', () => {
    render(<Page />);
    fireEvent.change(q(), { target: { value: 'zzzz-no-match' } });
    expect(document.getElementById('dsnone')).toBeTruthy();
    act(() => sc.activate('ds-search'));
    expect(q().disabled).toBe(true); expect(document.querySelector('.dsq')!.className).toBe('dsq off');
    expect(document.querySelector('.dsnote[role="status"]')!.textContent).toContain('Search is unavailable');
    expect(screen.queryByTestId('dsclear')).toBeNull();
    expect(document.getElementById('dsnone')).toBeNull();
    act(() => sc.restore('ds-search'));
    expect(q().disabled).toBe(false); expect(document.querySelector('.dsnote')).toBeNull();
  });
  it('token failure: the colour swatches give way to an error with Retry; Retry heals the scenario', () => {
    render(<Page page="colors" />); expect(document.querySelector('button.dssw')).toBeTruthy();
    act(() => sc.activate('ds-tokens'));
    expect(document.querySelector('#ds-colors .state.err h3')!.textContent).toBe('Color tokens unavailable');
    expect(document.querySelector('button.dssw')).toBeNull();
    expect(document.querySelector('#ds-colors .dsframe')).toBeTruthy();         // the dark-mode samples stay
    fireEvent.click(document.querySelector('#ds-colors .state.err button')!);
    expect(sc.active.has('ds-tokens')).toBe(false); expect(document.querySelector('button.dssw')).toBeTruthy();
  });
  it('clipboard blocked: a swatch shows the danger toast with the hex and never touches the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    render(<Page page="colors" />); act(() => sc.activate('ds-copy'));
    fireEvent.click(document.querySelector('button.dssw') as HTMLElement);
    await waitFor(() => expect(toast).toHaveBeenCalledTimes(1));
    expect(String(toast.mock.calls[0]![0])).toMatch(/^Could not copy automatically\. Hex code: #/); expect(toast.mock.calls[0]![1]).toBe('danger');
    expect(writeText).not.toHaveBeenCalled();
  });
  it('the scenarios section prints live counts from the registry', () => {
    render(<Page page="scenarios" />);
    const facts = [...document.querySelectorAll('#ds-scenarios .dsfacts > div')].map((e) => e.textContent);
    expect(facts).toEqual(['Scenarios defined169', 'Screens covered21', 'This page4']);   // 200 until 2026-10-30 (RL-02); 197 and 25 until 2026-11-20 (the 28 scenarios of Marketing and its screens were removed)
  });
});

function Shell({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ToastProvider><VeilProvider><OverlayProvider><ScenarioProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path="*" element={<RouteGate login={<p />} page={(p) => <AppShell page={p}><RoutedPage page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter><Probe />
    </ScenarioProvider></OverlayProvider></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Demo User', role: 'x', email: 'e' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };

describe('restricted-access scenario (every page except Home)', () => {
  it('turns the page into the restricted view and back', () => {
    signIn('adm'); render(<Shell at="/design" />);
    expect(document.querySelector('.dsmain')).toBeTruthy();
    act(() => sc.activate('r-ds-restrict'));
    expect(screen.getByTestId('restricted')).toBeTruthy(); expect(document.querySelector('.dsmain')).toBeNull();
    act(() => sc.restore('r-ds-restrict'));
    expect(screen.queryByTestId('restricted')).toBeNull(); expect(document.querySelector('.dsmain')).toBeTruthy();
  });
  it('a restricted scenario of another screen does not affect this page', () => {
    signIn('adm'); render(<Shell at="/design" />); act(() => sc.activate('l-forbidden'));
    expect(screen.queryByTestId('restricted')).toBeNull();
  });
});
