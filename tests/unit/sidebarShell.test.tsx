// DS 1.58: no topbar; the global actions are in the sidebar footer; the user menu holds Profile / My preferences / Activity history, the demo role switcher and Sign out;
// the edge button collapses the sidebar; separators between groups only when collapsed. Mockup: docs/design-system/sidebar-mockup.html.
import { prefsKeyOf } from '../../src/app/providers/PrefsProvider';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { ROLE_KEYS } from '../../src/domain/roles/roles';

function Shell({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = (role: string, name = 'Andi Wijaya') => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'andi.wijaya@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
const labels = () => Array.from(document.querySelectorAll('aside.sb nav.nav a.nvi .lbl')).map((e) => e.textContent);
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => cleanup());

describe('no topbar; the footer of the sidebar holds the global actions', () => {
  it('there is no header.hd and the content starts at the top (main only inside .mn)', () => {
    signIn('rm'); render(<Shell at="/home" />);
    expect(document.querySelector('header.hd')).toBeNull(); expect(document.querySelector('.hd, .hl, .hr')).toBeNull();
    expect(document.querySelector('.mn')!.firstElementChild!.tagName).toBe('MAIN');
  });
  it('the sidebar footer is the util row, then the user button', () => {
    signIn('rm'); render(<Shell at="/home" />);
    const foot = document.querySelector('.sb .foot') as HTMLElement, util = foot.querySelector('.util') as HTMLElement;
    expect(foot.firstElementChild).toBe(util); expect(util.nextElementSibling!.querySelector('[data-testid="user"]')).toBeTruthy();
    expect(within(util).getByTestId('util-more')).toBeTruthy();   // PP-02: the scenario button is in the more menu (four items in the row)
    expect(Array.from(util.querySelectorAll('.lgt button')).map((b) => b.textContent)).toEqual(['EN', 'ID']);
    expect(within(util).getByTestId('theme')).toBeTruthy();
    const user = screen.getByTestId('user');
    expect(user.querySelector('.av.avp img')!.getAttribute('src')).toMatch(/avatar_m_13/); expect(user.querySelector('.uname .fw6')!.textContent).toBe('Andi Wijaya');
    expect(user.querySelector('.uname .sub')!.textContent).toBe('Relationship Manager'); expect(user.querySelector('.ic')!.textContent).toBe('chevron_right');
  });
  it('language and theme buttons work from the footer; the single language button (collapsed) flips the language', () => {
    signIn('rm'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByText('ID')); expect(JSON.parse(localStorage.getItem('kora.react.' + prefsKeyOf())!)).toMatchObject({ lang: 'id' });
    fireEvent.click(screen.getByTestId('lang-flip')); expect(JSON.parse(localStorage.getItem('kora.react.' + prefsKeyOf())!)).toMatchObject({ lang: 'en' });
    fireEvent.click(screen.getByTestId('theme')); expect(JSON.parse(localStorage.getItem('kora.react.' + prefsKeyOf())!)).toMatchObject({ mode: 'dark' });
  });
});

describe('user menu', () => {
  it('opens to the right of the sidebar and lists header with the 3 stats, My profile (AV-06), My preferences, Activity history, the 4 roles and Sign out', () => {
    signIn('rm'); render(<Shell at="/home" />);
    expect(screen.queryByRole('menu', { name: 'User menu' })).toBeNull();
    fireEvent.click(screen.getByTestId('user'));
    const m = screen.getByRole('menu', { name: 'User menu' });
    expect(m.className).toContain('upop'); expect(screen.getByTestId('user').getAttribute('aria-expanded')).toBe('true');
    expect(m.querySelector('.uh')!.textContent).toContain('Andi Wijaya'); expect(m.querySelector('.uh')!.textContent).toContain('andi.wijaya@kora-demo.id');
    expect(m.querySelectorAll('hr').length).toBe(3);   // Activity history | Help Center | Sign out | role switcher (NV-13)
    for (const id of ['profile-open', 'prefs-open', 'mylog', 'logout']) expect(within(m).getByTestId(id)).toBeTruthy();
    expect(within(m).queryByText(/^Profile$/)).toBeNull();   // the entry is called My profile (AV-06, owner 2026-11-26), and the header is not a button
    expect(Array.from(m.children).map((c) => c.className || c.tagName).slice(0, 8)).toEqual(['uhb', 'btn b-transparent i-neutral s-md', 'btn b-transparent i-neutral s-md', 'btn b-transparent i-neutral s-md', 'HR', 'btn b-transparent i-neutral s-md', 'HR', 'btn b-transparent i-neutral s-md danger']);   // NV-13: the divider, Help Center, the divider, Sign out come after the history   // header+stats, My preferences (directly, no divider), Activity history, divider, Sign out
    const head = within(m).getByTestId('user-head');
    expect(head.tagName).toBe('DIV'); expect(head.getAttribute('role')).toBeNull(); expect(head.getAttribute('tabindex')).toBeNull(); expect(head.querySelector('.uh .ic')).toBeNull(); expect(head.querySelectorAll('.pfst .pfs').length).toBe(3);
    expect(within(m).queryByTestId('user-profile')).toBeNull(); expect(within(m).queryByRole('button', { name: 'Profile' })).toBeNull(); expect(within(m).queryByRole('menuitem', { name: 'Profile' })).toBeNull();
    const kids = Array.from(m.children); const iLog = kids.indexOf(within(m).getByTestId('logout')); expect(kids[iLog - 1].tagName).toBe('HR'); expect(kids[iLog + 1].tagName).toBe('HR'); expect(kids[iLog + 2].classList.contains('rh')).toBe(true);   // Sign out sits between two dividers, then the role switcher
    expect(m.querySelectorAll('.pfst .pfs').length).toBe(3);
    const text = (id: string) => within(m).getByTestId(id).textContent!.replace(/^[a-z_]+(?=[A-Z])/, ''); // the icon name comes first
    expect(text('prefs-open')).toBe('My preferences');
    expect(text('mylog')).toBe('Activity history'); expect(text('logout')).toBe('Sign out');
    expect(ROLE_KEYS.every((k) => within(m).getByTestId('role-' + k))).toBe(true); expect(within(m).getAllByRole('menuitemradio')).toHaveLength(3);   // six until 2026-10-30 (RL-01), four until 2026-11-20 (Marketing removed)
    expect(m.querySelector('.rh')!.textContent).toContain('Switch demo role');
    expect(within(m).getByTestId('logout').className).toContain('danger');
  });
  it('Escape and a click outside close it', () => {
    signIn('rm'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByTestId('user')); fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'User menu' })).toBeNull();
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(document.querySelector('.upop-scrim')!);
    expect(screen.queryByRole('menu', { name: 'User menu' })).toBeNull();
  });
  it('My preferences opens the preferences drawer and the menu closes; Activity history goes to the log', () => {
    signIn('rm'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('prefs-open'));
    expect(screen.queryByRole('menu', { name: 'User menu' })).toBeNull(); expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('My preferences')   // PP-08: the drawer is titled like the button that opens it;
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('mylog'));
    expect(screen.queryByRole('menu', { name: 'User menu' })).toBeNull(); expect(screen.getByTestId('route').textContent).toBe('route=mylog arg=- sub=-');
  });
  it('the header is a static block: clicking it (or its stats) does nothing, the menu stays open and no drawer opens', async () => {
    signIn('rm'); render(<Shell at="/home" />);
    const u = userEvent.setup();
    await u.click(screen.getByTestId('user'));
    const head = screen.getByTestId('user-head');
    await u.click(head); await u.click(head.querySelector('.pfs')!);
    expect(screen.getByRole('menu', { name: 'User menu' })).toBeTruthy(); expect(screen.queryByRole('dialog')).toBeNull();
    expect(head.closest('button, a, [role="button"]')).toBeNull(); expect(head.querySelector('button, a, [role="button"], [tabindex]')).toBeNull();
    await u.keyboard('{Enter}'); expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('Escape and the scrim still close the menu without opening the drawer', () => {
    signIn('rm'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByTestId('user')); fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'User menu' })).toBeNull(); expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(document.querySelector('.upop-scrim')!);
    expect(screen.queryByRole('menu', { name: 'User menu' })).toBeNull(); expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('the menu header has three stats for every role (the profile drawer they were compared with was removed in 1.83)', () => {
    for (const role of ROLE_KEYS) {
      cleanup(); sessionStorage.clear(); signIn(role, 'Andi Wijaya');
      render(<Shell at="/home" />); fireEvent.click(screen.getByTestId('user'));
      const fromMenu = Array.from(screen.getByRole('menu', { name: 'User menu' }).querySelectorAll('.pfs')).map((e) => e.textContent);
      expect(fromMenu, role).toHaveLength(3); expect(fromMenu.every((x) => !!x && x.length > 1), role).toBe(true);
    }
  });
  it('choosing a role closes the menu and changes the navigation', () => {
    signIn('rm'); render(<Shell at="/home" />);
    expect(labels()).toContain('Opportunities');
    fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('role-adm'));   // was the Approver (removed 2026-10-30, RL-01)
    expect(screen.queryByRole('menu', { name: 'User menu' })).toBeNull();
    expect(labels()).toContain('Home'); expect(labels()).not.toContain('Opportunities');
    expect(screen.getByTestId('user').querySelector('.uname .sub')!.textContent).toBe('Admin');
  });
});

describe('mobile bottom bar', () => {
  it('every role has the More button that opens the off-canvas sidebar (it holds the footer and the user menu), also roles with only two menu entries', () => {
    for (const role of ROLE_KEYS) {
      cleanup(); sessionStorage.clear(); signIn(role); render(<Shell at="/home" />);
      const bn = document.querySelector('nav.bn') as HTMLElement;
      expect(within(bn).getByText('More'), role).toBeTruthy();
      fireEvent.click(within(bn).getByText('More')); expect(document.querySelector('.shell')!.className, role).toContain('mnav');
      expect(document.querySelector('.sb .foot [data-testid="user"]'), role).toBeTruthy();
    }
  });
});

describe('collapse', () => {
  it('the edge button collapses and expands the sidebar (aria-expanded, label hdr.sidebar)', () => {
    signIn('rm'); render(<Shell at="/home" />);
    const edge = screen.getByTestId('sb-edge');
    expect(edge.getAttribute('aria-label')).toBe('Toggle sidebar');
    const auto = document.querySelector('.shell')!.classList.contains('coll');           // automatic: narrow window (jsdom is 1024) => collapsed
    expect(edge.getAttribute('aria-expanded')).toBe(String(!auto));
    fireEvent.click(edge); expect(document.querySelector('.shell')!.classList.contains('coll')).toBe(!auto);
    expect(screen.getByTestId('sb-edge').getAttribute('aria-expanded')).toBe(String(auto));
    fireEvent.click(screen.getByTestId('sb-edge')); expect(document.querySelector('.shell')!.classList.contains('coll')).toBe(auto);
  });
  it('a detail page collapses the sidebar automatically', () => {
    signIn('rm'); render(<Shell at="/opportunities/OPP-0001" />);
    expect(document.querySelector('.shell')!.classList.contains('coll')).toBe(true);
  });
});

describe('style rules (stylesheet source)', () => {
  const css = readFileSync('src/design-system/styles/index.css', 'utf8').match(/@import '\.\/([^']+)'/g)!.map((m) => readFileSync('src/design-system/styles/' + m.slice(10, -1), 'utf8')).join('\n');
  const rule = (sel: string) => { const i = css.indexOf(sel + '{'); return i < 0 ? '' : css.slice(i, css.indexOf('}', i) + 1); };
  it('expanded: no divider between groups, only a 12px gap; collapsed: the divider and no group titles', () => {
    expect(rule('.ng+.ng')).toBe('.ng+.ng{margin-top:12px}'); expect(rule('.ng+.ng')).not.toContain('border');
    expect(rule('.coll .ng+.ng')).toContain('border-top:1px solid var(--color-border-neutral-subtle)');
    expect(css).toContain('.coll .ngt,.coll .nvk,.coll .nvc{display:none}');
  });
  it('compact sizes: sidebar 232 / 68, level-1 item 32, level-2 item 32 with padding-left 40, sub-menu line at 16 (grid 4px, owner 2026-10-23)', () => {
    expect(rule('.sb')).toContain('width:232px'); expect(rule('.coll .sb')).toContain('width:68px');
    expect(rule('.nav a')).toContain('height:32px'); expect(rule('.nav a')).toContain('padding:0 8px'); expect(rule('.nav a')).toContain('gap:12px');
    expect(css).toContain('.nav a.l2,.nav .nvt.l2{height:32px;padding-left:40px}'); expect(css).toContain('.nvp.l1>.nvk::before{left:16px}');
    expect(rule('.ngt')).toContain('padding:4px 8px'); expect(rule('.sb')).toContain('height:100vh');
  });
  it('user menu: rows never shrink (the menu scrolls), action buttons are as high as a role option, stats are smaller than in the drawer', () => {
    expect(css).toContain('.pop.upop>*{flex:none}');
    expect(rule('.pop.upop>.btn')).not.toContain('min-height'); expect(rule('.pop.upop>.btn')).toContain('padding:8px');   // .pop.upop> (0,3,0) beats the phone rule .btn.s-md{min-height:36px}
    expect(css).not.toContain('--row-h');
    expect(css).toContain('.upop .pfs .fw6{font-size:var(--fs-md);line-height:16px}'); expect(rule('.upop .pfs')).toBe('.upop .pfs{padding:8px 8px;gap:0}');
    expect(css).toContain('.pfs .fw6{font-size:24px;');                                  // the stat numbers keep their size
    expect(css).toContain('.pfs{display:flex;flex-direction:column;gap:4px;padding:12px;border-radius:var(--r-card);');   // 4c: 8px through the token, in the menu and the drawer
  });
  it('the old header and role-switcher trigger styles are gone', () => {
    expect(css).not.toMatch(/(^|[\s,}{])\.(hd|hl|hr|rsw)\b/m);
  });
});
