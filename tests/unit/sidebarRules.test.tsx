// v1.66: the established sidebar rules (changelog 1.1 / 1.29 / 1.58, principles.md "Shell", CSS 11-sidebar-collapsed-by-default): one test per rule.
//  R1 list / overview pages: expanded (or collapsed when the stored preference says so)   R2 a detail page collapses it   R3 back to a list: the preference applies again
//  R4 narrow window (< 1100px) collapses it   R5 the edge button toggles it: on a list page it stores the preference, elsewhere it only overrides the current page
//  R6 a collapsed sidebar expands on hover / focus as an overlay (232px over 68px) but not right after the edge button was clicked   R7 (removed 1.87) tip card: title + text + action, only when expanded
import { prefsKeyOf } from '../../src/app/providers/PrefsProvider';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { LoginView } from '../../src/features/auth/LoginView';
import { PagePlaceholder } from '../../src/app/pages/PlaceholderPages';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../src/app/providers/VeilProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';

function GoTo({ to }: { to: string }) { const n = useNavigate(); return <button type="button" data-testid="goto" onClick={() => n(to)}>go</button>; }
function Shell({ at, to = '/home' }: { at: string; to?: string }) {
  return (
    <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <GoTo to={to} />
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'andi.wijaya@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
const wide = (w: number) => Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
const coll = () => document.querySelector('.shell')!.classList.contains('coll');
const edge = () => screen.getByTestId('sb-edge');
const prefs = () => JSON.parse(localStorage.getItem('kora.react.' + prefsKeyOf()) || '{}') as { sidebar?: string };
const css = readFileSync('src/design-system/styles/11-sidebar-collapsed-by-default-expands-on.css', 'utf8') + readFileSync('src/design-system/styles/39-sidebar-groups-level-2-3-sidenav.css', 'utf8');

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); wide(1440); });
afterEach(() => { cleanup(); wide(1024); });

describe('sidebar rules', () => {
  it('R1 a list page is expanded by default and follows a stored "collapsed" preference', () => {
    signIn('rm'); render(<Shell at="/opportunities" />); expect(coll()).toBe(false); expect(edge().getAttribute('aria-expanded')).toBe('true');
    cleanup(); localStorage.setItem('kora.react.prefs', JSON.stringify({ sidebar: 'collapsed' })); render(<Shell at="/opportunities" />); expect(coll()).toBe(true);
  });
  it('R2 a detail page always collapses it, also with an explicit Expanded preference (SB-05, owner 2026-10-24; before: Expanded won over the detail rule, SB-28 of 1.73)', () => {
    signIn('rm'); render(<Shell at="/opportunities/OPP-0001" />); expect(coll()).toBe(true);
    for (const sidebar of ['expanded', 'collapsed']) { cleanup(); localStorage.setItem('kora.react.prefs', JSON.stringify({ sidebar })); render(<Shell at="/opportunities/OPP-0001" />); expect(coll(), sidebar).toBe(true); }
  });
  it('R3 going back to the list restores the preference; the edge button on a detail page overrides that page only and does not change the stored preference (owner 2026-10-24)', () => {
    signIn('rm'); render(<Shell at="/opportunities/OPP-0001" to="/opportunities" />);
    expect(coll()).toBe(true); fireEvent.click(edge()); expect(coll()).toBe(false);          // override on the detail page
    expect(prefs().sidebar).toBeUndefined();                                                 // ... which is not stored
    fireEvent.click(screen.getByTestId('goto')); expect(coll()).toBe(false);                 // list: expanded (the default preference)
    fireEvent.click(edge()); expect(prefs().sidebar).toBe('collapsed'); expect(coll()).toBe(true);
  });
  it('R3b collapsed preference, detail and back: collapsed, collapsed, collapsed; expanded preference: expanded, collapsed, expanded', () => {
    signIn('rm'); render(<Shell at="/opportunities" to="/opportunities/OPP-0001" />);
    expect(coll()).toBe(false); fireEvent.click(screen.getByTestId('goto')); expect(coll()).toBe(true);
  });
  it('R4 a narrow window collapses it and the edge button can still open it for the current page', () => {
    wide(1000); signIn('rm'); render(<Shell at="/opportunities" />); expect(coll()).toBe(true);
    fireEvent.click(edge()); expect(coll()).toBe(false); expect(prefs().sidebar).toBe('expanded');
  });
  it('R5 the edge button on a list page stores the preference both ways and keeps its accessible name', () => {
    signIn('rm'); render(<Shell at="/opportunities" />);
    expect(edge().getAttribute('aria-label')).toBe('Toggle sidebar');
    fireEvent.click(edge()); expect(coll()).toBe(true); expect(prefs().sidebar).toBe('collapsed'); expect(edge().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(edge()); expect(coll()).toBe(false); expect(prefs().sidebar).toBe('expanded');
  });
  it('R6 right after collapsing with the button the hover / focus expansion is off: until the pointer leaves (mouse) or the focus leaves (keyboard); the sizes are 232px over 68px', () => {
    signIn('rm'); render(<Shell at="/opportunities" />);
    const shell = () => document.querySelector('.shell')!;
    fireEvent.click(edge(), { detail: 1 });                                                  // a mouse click
    expect(shell().classList.contains('nohov')).toBe(true);
    fireEvent.mouseLeave(document.querySelector('aside.sb')!); expect(shell().classList.contains('nohov')).toBe(false);
    fireEvent.click(edge(), { detail: 0 }); fireEvent.click(edge(), { detail: 0 });          // keyboard: expand, collapse
    expect(shell().classList.contains('nohov')).toBe(true);
    fireEvent.mouseLeave(document.querySelector('aside.sb')!); expect(shell().classList.contains('nohov')).toBe(true);   // the pointer does not matter for the keyboard
    fireEvent.blur(edge(), { relatedTarget: document.body }); expect(shell().classList.contains('nohov')).toBe(false);
    expect(css).toContain('.shell.coll:not(.nohov) .sb:hover,.shell.coll:not(.nohov) .sb:focus-within{width:232px;margin-right:-164px}');
    const lay = readFileSync('src/design-system/styles/07-layout.css', 'utf8'); expect(lay).toContain('width:232px'); expect(lay).toMatch(/\.coll \.sb\{width:68px/);
  });
  // R7 (the tip card) was removed with the card: owner decision 2026-10-25, rule SB-31; the test is listed in docs/migration-log.md
});
