// The `design` route shows the Design System page inside the shell; other routes keep the placeholder. Role access is the shell's existing rule (only adm has the page).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginView } from '../../src/features/auth/LoginView';
import { RoutedPage } from '../../src/app/RoutedPage.eager';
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
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><RoutedPage page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string, name: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.scrollTo = vi.fn() as unknown as typeof window.scrollTo; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('design route', () => {
  it('adm sees the Design System page in the shell: the 63 pages one under the other and the menu', () => {
    signIn('adm', 'Fikri Ramadhan'); const { container } = render(<Shell at="/design" />);
    expect(container.querySelector('.ds')).not.toBeNull();
    expect(container.querySelectorAll('.ds section.dss').length).toBe(63);
    expect(container.querySelector('.dstoc')).not.toBeNull();
    expect(screen.queryByTestId('title')).toBeNull(); // not the M1 placeholder
  });
  it('the sample toast button reaches the shell toast', () => {
    signIn('adm', 'Fikri Ramadhan'); const { container } = render(<Shell at="/design/toast" />);
    fireEvent.click(within(container.querySelector('#ds-toast') as HTMLElement).getByRole('button', { name: 'Show toast' }));
    expect(document.querySelector('.toast')?.textContent).toBe('Sample toast: 3 opportunities assigned to Rizky Pratama.');
  });
  it('the address names the page: #/design/<id>; an old section id and an unknown id open the page that took its place (DS-21)', () => {
    signIn('adm', 'Fikri Ramadhan');
    const on = (c: HTMLElement) => c.querySelector('.dstoc button.on')!.getAttribute('data-id');   // the entry of the page the address names is the marked one
    const a = render(<Shell at="/design/chips" />); expect(on(a.container)).toBe('chip'); a.unmount();
    const b = render(<Shell at="/design/forms" />); expect(on(b.container)).toBe('text-field'); b.unmount();
    const c = render(<Shell at="/design/nope" />); expect(on(c.container)).toBe('start');
  });
  it('other routes still show the placeholder', () => {
    signIn('adm', 'Fikri Ramadhan'); const { container } = render(<Shell at="/users" />);
    expect(container.querySelector('.ds')).toBeNull();
    expect(screen.getByTestId('route').textContent).toContain('route=users');
  });
  it('a role without the page does not get it (rm → Home)', () => {
    signIn('rm', 'Andi Wijaya'); const { container } = render(<Shell at="/design" />);
    expect(container.querySelector('.ds')).toBeNull();
  });
});
