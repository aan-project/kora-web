// M7 slice 7.1: the `opportunities` route (no id) is the real list inside the shell; with an id it is the detail (7.2a).
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RoutedPage } from '../../src/app/RoutedPage.eager';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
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
    <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><RoutedPage page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string, name: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); window.scrollTo = vi.fn() as unknown as typeof window.scrollTo; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe('opportunities route', () => {
  it('rm: page head with the role subtitle, route marker, and the list is loading', async () => {
    signIn('rm', 'Andi Wijaya'); const { container } = render(<Shell at="/opportunities" />);
    expect(screen.getByTestId('route').textContent).toBe('route=opportunities arg=- sub=-');
    expect(container.querySelector('h1')?.textContent).toBe('Opportunities');
    expect(container.querySelector('.ph .mut')?.textContent).toBe('Opportunities assigned to you, ranked by priority and score.');
    expect(container.querySelector('.state')).toBeTruthy(); // loading; the table appears after the 600 ms request
    await act(async () => { vi.advanceTimersByTime(0); });
  });
  it('with an id the detail page replaces the placeholder', () => {
    signIn('rm', 'Andi Wijaya'); render(<Shell at="/opportunities/OPP-0001" />);
    expect(screen.getByTestId('route').textContent).toBe('route=opportunities arg=OPP-0001 sub=-');
    expect(screen.queryByTestId('title')).toBeNull(); // no M1 placeholder
    expect(document.querySelector('.state')).toBeTruthy(); // detail loading state; the content arrives after the 600 ms request
  });
});
