import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginView } from '../../src/features/auth/LoginView';
import { PagePlaceholder } from '../../src/app/pages/PlaceholderPages';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../src/app/providers/VeilProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';

function Shell({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string, name = 'Demo User') => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'e' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
const sidebar = () => document.querySelector('aside.sb nav.nav') as HTMLElement;
const labels = () => Array.from(sidebar().querySelectorAll('a.nvi .lbl')).map((e) => e.textContent);

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => cleanup());

describe('app shell', () => {
  it('rm sees its 8 nav entries (Products & rates is its own item, PD-01; Help Center is in the menu of the user, NV-13), grouped, with the current page marked', () => {
    signIn('rm'); render(<Shell at="/opportunities" />);
    expect(labels()).toEqual(['Home', 'My Tasks', 'Opportunities', 'Customers', 'Products & rates', 'Signal rules', 'Analytics', 'Reports']);   // AS-04 (2026-12-01): the menu Activities is My Tasks; SB-16 (2026-12-02): its order
    expect(sidebar().querySelector('a.on')!.getAttribute('aria-current')).toBe('page');
    expect(Array.from(sidebar().querySelectorAll('.ngt')).map((e) => e.textContent)).toEqual(['Work', 'Insights']);
  });
  it('admin gets collapsible groups (Users & Roles, Rules, Data & Integration); a group holding the current page is open', () => {
    signIn('adm'); render(<Shell at="/catalog" />);
    const toggles = sidebar().querySelectorAll('button.nvt');
    expect(toggles.length).toBe(3);
    const rules = Array.from(toggles).find((b) => b.getAttribute('aria-expanded') === 'true')!;
    expect(rules.className).toContain('has-on');
    const users = Array.from(toggles).find((b) => b !== rules && /Users/.test(b.textContent ?? ''))!;
    expect(users.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(users);
    expect(users.getAttribute('aria-expanded')).toBe('true');
  });
  it('a page the role may not open renders the restricted view inside the shell', () => {
    signIn('adm'); render(<Shell at="/customers" />);   // was the Approver (removed 2026-10-30, RL-01): the Administrator has no Customers page either
    expect(screen.getByTestId('restricted').textContent).toContain('Access restricted');
    expect(screen.queryByTestId('route')).toBeNull();
    expect(labels()).toContain('Home'); expect(labels()).toContain('Signal rules'); expect(labels()).not.toContain('Customers');
  });
  it('role switcher: opens, persists the role, toasts, and goes Home when the new role cannot open the page', () => {
    signIn('rm'); render(<Shell at="/opportunities" />);
    fireEvent.click(screen.getByTestId('user')); // the role switcher is in the user menu (DS 1.58)
    expect(screen.getAllByRole('menuitemradio').length).toBe(3);   // six until 2026-10-30 (RL-01), four until 2026-11-20 (Marketing removed)
    expect(screen.getByTestId('role-rm').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('role-adm'));
    expect(JSON.parse(sessionStorage.getItem('kora.react.role')!)).toBe('adm');
    expect(screen.getByTestId('route').textContent).toBe('route=home arg=- sub=-');
    expect(screen.getByRole('status').textContent).toContain('Demo role switched to');
    expect(labels()).toContain('Home'); expect(labels()).not.toContain('Opportunities');
    expect(screen.queryByRole('menu')).toBeNull();
  });
  it('role switcher: Escape closes; choosing the current role only closes', () => {
    signIn('rm'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByTestId('user'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('role-rm'));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('invalid stored role: reset to rm with a closable warning', () => {
    signIn('zzz'); render(<Shell at="/home" />);
    expect(screen.getByText(/The stored demo role "zzz" is not valid/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));   // the Alert close button (X) replaced the text button; opening step only
    expect(screen.queryByText(/is not valid/)).toBeNull();
  });
  it('the sidebar footer shows the user and the mobile bar has 4 entries + More for rm', () => {
    signIn('rm', 'Andi Wijaya'); render(<Shell at="/home" />);
    expect(screen.getByTestId('user').querySelector('.av.avp img')!.getAttribute('src')).toMatch(/avatar_m_13/);
    const bn = document.querySelector('nav.bn') as HTMLElement;
    expect(bn.querySelectorAll('a').length).toBe(4);
    fireEvent.click(within(bn).getByText('More'));
    expect(document.querySelector('.shell')!.className).toContain('mnav');
  });
});
