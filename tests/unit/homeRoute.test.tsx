// M6 slice 6.8: the `home` route shows the signed-in role's Home inside the shell (real page, with the route marker); other routes keep the placeholder.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RoutedPage } from '../../src/app/RoutedPage.eager';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../src/app/providers/VeilProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';
import { LoginView } from '../../src/features/auth/LoginView';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

function Shell({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ScenarioProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><RoutedPage page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></ScenarioProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string, name: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
// The route test is about wiring, not drawing: the real chart library needs a real layout engine (jsdom has no ResizeObserver and no SVG layout), so charts are a no-op class here.
vi.mock('../../src/design-system/adapters/apexLoader', () => ({
  loadApex: () => Promise.resolve(class { render() { return Promise.resolve(); } destroy() {} updateOptions() { return Promise.resolve(); } }),
}));
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); window.scrollTo = vi.fn() as unknown as typeof window.scrollTo; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms: number) => { await act(async () => { vi.advanceTimersByTime(ms); }); };

describe('home route', () => {
  for (const [role, name, kpis] of [['rm', 'Andi Wijaya', 4], ['sup', 'Yohanes Setiawan', 4], ['mkt', 'Ratih Anggraeni', 4], ['adm', 'Fikri Ramadhan', 4]] as const) {
    it(`${role}: the Home loads inside the shell with its four KPIs and the route marker`, async () => {
      signIn(role, name); const { container } = render(<Shell at="/home" />);
      await settle(700);
      expect(container.querySelector('h1')?.textContent).toMatch(new RegExp(`, ${name}$`));
      expect(container.querySelectorAll('.kpis .kpi')).toHaveLength(kpis);
      expect(screen.getByTestId('route').textContent).toBe('route=home arg=- sub=-');
      expect(screen.queryByTestId('title')).toBeNull(); // not the M1 placeholder
    });
  }
  it('other routes still show the placeholder', () => {
    signIn('rm', 'Andi Wijaya'); render(<Shell at="/customers" />);
    expect(screen.getByTestId('route').textContent).toContain('route=customers');
  });
});
