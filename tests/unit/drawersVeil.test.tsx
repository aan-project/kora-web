import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prefsKeyOf } from '../../src/app/providers/PrefsProvider';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginView } from '../../src/features/auth/LoginView';
import { PagePlaceholder } from '../../src/app/pages/PlaceholderPages';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VEIL, VeilProvider, useVeil } from '../../src/app/providers/VeilProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';
import { profStats } from '../../src/features/profile/profStats';

function Shell({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string, name: string, email = 'x@kora-demo.id') => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('profile stats and preferences drawer', () => {
  it('profile stat keys per role equal the prototype (3 each); without data only adm has values (the data comes in through the context)', () => {
    expect(profStats({ role: 'rm', sessName: null }).map((x) => x[0])).toEqual(['cust', 'opp', 'due']);
    expect(profStats({ role: 'adm', sessName: null }).map((x) => x[0])).toEqual(['users', 'roles', 'rules']);   // was the Auditor (removed 2026-10-30, RL-01)
    expect(profStats({ role: 'rm', sessName: null }).every((x) => x[1] === null)).toBe(true);
  });
  it('preferences: opened from profile with Back; the table size and the panel items are stored under kora.react.prefs; reset clears them (the language switch is in the sidebar since DS 2.71, PP-01)', () => {
    signIn('rm', 'Andi Wijaya'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('prefs-open')); // from the user menu, so there is no Back button
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('My preferences')   // PP-08: the drawer is titled like the button that opens it;
    const tbl = () => document.querySelector('#pf-tbl')!, big = () => [...tbl().querySelectorAll('button')].find((b) => b.textContent === 'Large')!;   // DS 2.72: the table size is a segmented choice (SegToggle)
    fireEvent.click(big());
    expect(JSON.parse(localStorage.getItem('kora.react.' + prefsKeyOf())!)).toMatchObject({ table: 'lg' });
    expect(big().getAttribute('aria-checked')).toBe('true'); expect(screen.queryByTestId('seg-id')).toBeNull();
    fireEvent.click(screen.getByTestId('prefs-reset'));
    expect(JSON.parse(localStorage.getItem('kora.react.' + prefsKeyOf())!)).toEqual({});
    expect([...tbl().querySelectorAll('button')].find((b) => b.textContent === 'Medium')!.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByTestId('dback')).toBeNull();
    expect(localStorage.getItem('kora.prefs')).toBeNull();
  });
  it('activity history goes to #/mylog for every role and closes the drawer', () => {
    signIn('adm', 'Fikri Ramadhan'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('mylog'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('route').textContent).toBe('route=mylog arg=- sub=-');
  });
  it('sign out clears sess and role and returns to the login view (no motion path here)', () => {
    signIn('rm', 'Andi Wijaya'); render(<Shell at="/opportunities" />);
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('logout'));
    expect(sessionStorage.getItem('kora.react.sess')).toBeNull();
    expect(sessionStorage.getItem('kora.react.role')).toBeNull();
    expect(screen.getByTestId('login-title')).toBeTruthy();
  });
  it('role change closes an open drawer', () => {
    signIn('rm', 'Andi Wijaya'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('prefs-open'));   // an open drawer (preferences)
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('role-sup'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

function Probe({ log }: { log: string[] }) {
  const v = useVeil();
  return <button onClick={() => v.run('veil.out', () => log.push('swap'), () => log.push('after'))}>go</button>;
}
describe('page veil', () => {
  beforeEach(() => { localStorage.setItem('kora.react.brand', JSON.stringify({ appName: 'Acme Bank' })); }); // a renamed brand without a logo: the veil shows the monogram and the name (the Kora default logo would mark it full)
  const cls = () => document.getElementById('pgVeil')!.className;
  it('with motion: cover -> swap at 460 ms -> hold -> reveal -> done; clicks during the run are ignored', () => {
    vi.useFakeTimers(); vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); // jsdom does not implement it
    const log: string[] = [];
    render(<PrefsProvider><VeilProvider><Probe log={log} /></VeilProvider></PrefsProvider>);
    expect(cls()).toBe('pgveil');
    fireEvent.click(screen.getByText('go'));
    expect(cls()).toBe('pgveil on');
    act(() => { vi.advanceTimersByTime(20); });
    expect(cls()).toBe('pgveil on in');
    fireEvent.click(screen.getByText('go')); // ignored while busy
    act(() => { vi.advanceTimersByTime(VEIL.in + 40 - 20 - 1); });
    expect(log).toEqual([]);
    act(() => { vi.advanceTimersByTime(1); });
    expect(log).toEqual(['swap']);
    act(() => { vi.advanceTimersByTime(VEIL.hold); });
    expect(cls()).toBe('pgveil on out');
    act(() => { vi.advanceTimersByTime(VEIL.out + 40); });
    expect(cls()).toBe('pgveil');
    expect(log).toEqual(['swap', 'after']);
    expect(document.getElementById('pgVeilLive')!.textContent).toBe('Signing you out securely…');
  });
  it('reduced motion: swap and after run at once, no veil', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const log: string[] = [];
    render(<PrefsProvider><VeilProvider><Probe log={log} /></VeilProvider></PrefsProvider>);
    fireEvent.click(screen.getByText('go'));
    expect(log).toEqual(['swap', 'after']);
    expect(cls()).toBe('pgveil');
  });
});
