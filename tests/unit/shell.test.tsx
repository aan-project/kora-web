import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPlaceholder, PagePlaceholder } from '../../src/app/pages/PlaceholderPages';
import { OverlayProvider, useOverlay } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { TOAST_MS, ToastProvider, useToast } from '../../src/app/providers/ToastProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';

function Shell({ at, canAccess }: { at: string; canAccess?: (r: string) => boolean }) {
  return (
    <PrefsProvider><SessionProvider><ToastProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="*" element={<RouteGate login={<LoginPlaceholder />} page={(p) => <PagePlaceholder page={p} />}
            canAccess={canAccess} restricted={(p) => <p data-testid="restricted">{p.route}</p>} />} />
        </Routes>
      </MemoryRouter>
    </OverlayProvider></ToastProvider></SessionProvider></PrefsProvider>
  );
}

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('route gate in the shell', () => {
  it('signed out: any route shows the login placeholder', () => {
    render(<Shell at="/rules/SRL-001/edit" />);
    expect(screen.getByTestId('login-title')).toBeTruthy();
  });
  it('sign in lands on home (the prototype drops the deep link: signed-out -> #/login, login() -> #/home); the session is stored under kora.react.sess only', () => {
    sessionStorage.setItem('kora.sess', 'SENTINEL');
    render(<Shell at="/rules/SRL-001/edit" />);
    fireEvent.click(screen.getByTestId('sign-in'));
    expect(screen.getByTestId('route').textContent).toBe('route=home arg=- sub=-');
    expect(sessionStorage.getItem('kora.sess')).toBe('SENTINEL');
    expect(sessionStorage.getItem('kora.react.sess')).not.toBeNull();
  });
  it('signed in: #/login and unknown routes go home, #/administration goes to branding', () => {
    sessionStorage.setItem('kora.react.sess', '{"placeholder":true}');
    for (const [at, route] of [['/login', 'home'], ['/', 'home'], ['/nope', 'home'], ['/administration', 'branding']] as const) {
      const { unmount } = render(<Shell at={at} />);
      expect(screen.getByTestId('route').textContent).toContain(`route=${route} `);
      unmount();
    }
  });
  it('canAccess false renders the restricted view', () => {
    sessionStorage.setItem('kora.react.sess', '{"placeholder":true}');
    render(<Shell at="/users" canAccess={(r) => r === 'home'} />);
    expect(screen.getByTestId('restricted').textContent).toBe('users');
  });
});

function ToastProbe() { const { toast } = useToast(); return <button onClick={() => toast('hello', 'danger')}>t</button>; }
describe('toast (prototype toast())', () => {
  it('shows role=alert for danger, then disappears after 2400 ms; a new toast restarts the timer', () => {
    vi.useFakeTimers();
    render(<ToastProvider><ToastProbe /></ToastProvider>);
    fireEvent.click(screen.getByText('t'));
    const el = screen.getByRole('alert');
    expect(el.className).toBe('toast t-danger');
    act(() => { vi.advanceTimersByTime(TOAST_MS - 100); });
    fireEvent.click(screen.getByText('t'));
    act(() => { vi.advanceTimersByTime(TOAST_MS - 100); });
    expect(screen.queryByRole('alert')).not.toBeNull();
    act(() => { vi.advanceTimersByTime(200); });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

function OverlayProbe() { const o = useOverlay(); return <><button onClick={() => o.open('a', <i data-testid="ov">x</i>)}>open</button><button onClick={() => o.close('a')}>close</button><span data-testid="ids">{o.ids.join(',')}</span></>; }
describe('overlay stack (structure only)', () => {
  it('open adds, re-open does not duplicate, close removes', () => {
    render(<OverlayProvider><OverlayProbe /></OverlayProvider>);
    fireEvent.click(screen.getByText('open')); fireEvent.click(screen.getByText('open'));
    expect(screen.getAllByTestId('ov').length).toBe(1);
    expect(screen.getByTestId('ids').textContent).toBe('a');
    fireEvent.click(screen.getByText('close'));
    expect(screen.queryByTestId('ov')).toBeNull();
  });
});
