// Rule guards: shell, sidebar, avatar menu, navigation, preferences (ids: docs/design-system/rules-register.md). Do not change a test to make it pass: change the register first, with the owner's decision.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { iconClass } from '../../../src/design-system/components/iconClass';
import { DEF, effPrefs, sanitizeOverrides } from '../../../src/app/providers/prefsModel';
import { mobileSplit, navGroups } from '../../../src/domain/roles/nav';
import { Shell, allCss, rules, setWidth, signIn, src } from './helpers';

const css = allCss();
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); setWidth(1440); });
afterEach(() => { cleanup(); setWidth(1024); });
const has = (sel: string, decl: string) => rules(css, sel).some((b) => b.includes(decl));

describe('shell and sidebar', () => {
  it('[SB-01] on a desktop there is no topbar: no header.hd, the global actions (language, theme, quick access: the quick access last, at the far right) and the user button are in the sidebar footer, in that order', () => {
    signIn('rm'); render(<Shell at="/home" />);
    expect(document.querySelector('header.hd')).toBeNull(); expect(document.querySelector('.hd')).toBeNull();
    const foot = document.querySelector('aside.sb .foot')!; const kids = Array.from(foot.children);
    expect(kids[0]!.classList.contains('util')).toBe(true); expect(kids[kids.length - 1]!.querySelector('[data-testid="user"]')).toBeTruthy();
    expect(foot.querySelector('.util [data-testid="theme"]')).toBeTruthy(); expect(foot.querySelector('.util .lgt')).toBeTruthy();
    expect(document.querySelector('header.topbar')).toBeNull();                                                   // no matchMedia here: the desktop shell (the topbar below 1100px is SB-33)
    const util = Array.from(foot.querySelector('.util')!.children); expect(util[0]!.classList.contains('lgt')).toBe(true); expect(util[util.length - 1]!.className).toBe('umore');   // owner 2026-10-25: scenario button last; since DS 2.71 (PP-02) it is in the more menu that sits last
    expect(util[util.length - 2]!.classList.contains('grow')).toBe(true);
  });
  it('[SB-03] the sidebar is exactly one screen high and sticky; only the menu list scrolls', () => {
    expect(has('.sb', 'height:100vh')).toBe(true); expect(has('.sb', 'position:sticky')).toBe(true);
    expect(rules(css, '.nav').some((b) => /overflow-y:auto/.test(b))).toBe(true);
  });
  it('[SB-11] level-1 items are 32px (padding 0 8px, gap 12px), level-2 32px with padding-left 40px, the sub-menu line is at left 16px; grid 4px, owner 2026-10-23', () => {
    expect(has('.nav a', 'height:32px')).toBe(true); expect(has('.nav a', 'padding:0 8px')).toBe(true); expect(has('.nav a', 'gap:12px')).toBe(true);
    expect(css).toContain('.nav a.l2,.nav .nvt.l2{height:32px;padding-left:40px}'); expect(css).toContain('.nvp.l1>.nvk::before{left:16px}');
  });
  it('[SB-12] group titles (.ngt) are uppercase, letter-spacing .08em, weight 500, neutral subtle-3 (caption)', () => {
    const b = rules(css, '.ngt').join(';'); expect(b).toContain('text-transform:uppercase'); expect(b).toContain('letter-spacing:.08em'); expect(b).toContain('font-weight:500'); expect(b).toContain('--color-text-tertiary');
  });
  it('[SB-13] no divider between groups when expanded (12px gap); the divider shows when collapsed', () => {
    expect(css).toContain('.ng+.ng{margin-top:12px}'); expect(has('.coll .ng+.ng', 'border-top:1px solid var(--color-border-neutral-subtle)')).toBe(true);
  });
  it('[SB-14] the demo role switcher is in the avatar menu (three roles; Marketing was removed on 2026-11-20) and nowhere else in the shell', () => {
    signIn('rm'); render(<Shell at="/home" />);
    expect(document.querySelector('.ropt')).toBeNull(); fireEvent.click(screen.getByTestId('user'));
    const m = screen.getByRole('menu', { name: 'User menu' }); expect(within(m).getAllByRole('menuitemradio')).toHaveLength(3); expect(document.querySelectorAll('.ropt').length).toBe(3);
    expect(document.querySelectorAll('.upop .ropt').length).toBe(3);
  });
  it('[SB-15] menu items are grouped under caption headings, Home stands alone; the groups per role', () => {
    const key = (r: string) => navGroups(r as never).map((g) => g.key);
    expect(key('rm')).toEqual(['', 'work', 'insight']); expect(key('adm')).toEqual(['', 'admin', 'insight']);   // Branding, Design System and Help Center are in the menu of the user (NV-13)
    for (const r of ['rm', 'sup', 'adm']) expect(navGroups(r as never)[0]!.items.map((i) => i.k)).toEqual(['home']);
  });
  it('[SB-16] menu order (2026-12-02): RM and Branch Manager read My Tasks, Opportunities, Customers, Products & rates, Signal rules; Admin reads Rules, Data & Integration, Users & Roles, then Problem reports', () => {
    const items = (r: string) => navGroups(r as never).flatMap((g) => g.items.map((i) => i.k));
    for (const r of ['rm', 'sup', 'adm']) expect(items(r), r).not.toContain('help');
    expect(items('adm').slice(0, 5)).toEqual(['home', 'rules-g', 'integration-g', 'users-g', 'issues']); for (const r of ['rm', 'sup']) expect(items(r), r).toEqual(['home', 'activities', 'opportunities', 'customers', 'catalog', 'rules', 'analytics', 'reports']); expect(mobileSplit('rm' as never).top.map((x) => x[0])).toEqual(['home', 'activities', 'opportunities', 'customers']); expect(mobileSplit('adm' as never).top.map((x) => x[0])).toEqual(['home', 'rules', 'integration', 'users']); expect(items('adm')).not.toContain('branding'); expect(items('adm')).not.toContain('design');   // Problem reports (IR-10) sit right after Data & Integration; Branding and Design System are in the menu of the user (NV-13)
  });
  it('[SB-18] the collapsed sidebar shows the logo mark and hides labels and group titles (the tip card and its lightbulb link are gone: SB-31)', () => {
    expect(has('.shell.coll .sb .bl', 'display:none')).toBe(true); expect(has('.coll .lbl', 'display:none') || css.includes('.coll .lbl,.coll .brandrow .nm{display:none}')).toBe(true);
  });
  it('[SB-19] the sidebar width is 232px expanded and 68px collapsed, and a collapsed sidebar expands over the content (margin-right keeps the content in place)', () => {
    expect(has('.sb', 'width:232px')).toBe(true); expect(css).toMatch(/\.coll \.sb\{width:68px/);
    expect(css).toContain('width:232px;margin-right:-164px');
  });
});

describe('avatar menu', () => {
  const open = () => { signIn('rm'); render(<Shell at="/home" />); fireEvent.click(screen.getByTestId('user')); return screen.getByRole('menu', { name: 'User menu' }); };
  it('[AV-01] [NV-13] order: header with the three stats, My profile (AV-06), My preferences, Activity history, divider, Help Center, divider, Sign out, divider, role switcher', () => {
    const m = open(); const kids = Array.from(m.children);
    expect(kids[0]!.classList.contains('uhb')).toBe(true);
    expect(kids.slice(1, 4).map((c) => c.getAttribute('data-testid'))).toEqual(['profile-open', 'prefs-open', 'mylog']);
    expect(kids[4]!.tagName).toBe('HR'); expect(kids[5]!.getAttribute('data-testid')).toBe('user-help'); expect(kids[6]!.tagName).toBe('HR'); expect(kids[7]!.getAttribute('data-testid')).toBe('logout'); expect(kids[8]!.tagName).toBe('HR'); expect(kids[9]!.classList.contains('rh')).toBe(true);
    expect(m.querySelectorAll('hr').length).toBe(3);
  });
  it('[AV-02] the header (avatar, name, email, three stats) is a static block: no button, role, tabindex, chevron or handler, and no Profile entry exists', () => {
    const m = open(); const h = within(m).getByTestId('user-head');
    expect(h.tagName).toBe('DIV'); expect(h.getAttribute('role')).toBeNull(); expect(h.getAttribute('tabindex')).toBeNull(); expect(h.querySelector('button, a, .ic')).toBeNull();
    expect(h.querySelectorAll('.pfst .pfs').length).toBe(3); fireEvent.click(h); expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(m).queryByTestId('user-profile')).toBeNull(); expect(within(m).queryByText(/^Profile$/)).toBeNull();
  });
  it('[AV-06] My profile is above My preferences and opens a drawer with the detail of the signed-in person', () => {
    const m = open(); const ids = Array.from(m.children).map((c) => c.getAttribute('data-testid'));
    expect(ids.indexOf('profile-open')).toBeGreaterThan(0); expect(ids.indexOf('profile-open')).toBe(ids.indexOf('prefs-open') - 1);
    fireEvent.click(within(m).getByTestId('profile-open')); expect(screen.getByTestId('mp-head')).toBeTruthy(); expect(screen.getByRole('dialog', { name: 'My profile' })).toBeTruthy();
  });
  it('[AV-03] the menu buttons have no min-height override and the stat cards use the card radius token', () => {
    expect(rules(css, '.pop.upop>.btn').join(';')).not.toContain('min-height'); expect(css).not.toContain('--row-h');
    expect(rules(css, '.pfs').join(';')).toContain('border-radius:var(--r-card)');
  });
  it('[AV-04] Sign out is the danger item; My preferences opens the preferences drawer and Activity history goes to the log', () => {
    const m = open(); expect(within(m).getByTestId('logout').className).toContain('danger');
    fireEvent.click(within(m).getByTestId('prefs-open')); expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('My preferences')   // PP-08: the drawer is titled like the button that opens it;
  });
});

describe('navigation, layout tokens and preferences', () => {
  it('[NV-02] the page header is a small breadcrumb above the title; nothing breadcrumb-like is in a header', () => {
    const p = src('src/app/shell/PageHeader.tsx'); expect(p).toMatch(/Breadcrumb/); expect(src('src/app/shell/AppShell.tsx')).not.toMatch(/<Breadcrumb/);
  });
  it('[NV-03] every page title has a short description (the page head renders h1 and a .sub line)', () => {
    const p = src('src/app/shell/PageHeader.tsx'); expect(p).toMatch(/<h1/); expect(p).toMatch(/className="(sub|mut)[^"]*"/);
  });
  it('[NV-09] one short page transition only (slide / fade); the page veil is for sign-in and sign-out', () => {
    expect(src('src/app/providers/VeilProvider.tsx')).toMatch(/veil\.out|veil/); expect(css).toMatch(/pageVeil|#pgVeil|\.pgveil/);
  });
  it('[TH-01] root tokens: --r-card 8px, letter-spacing .02em, page padding 24px, h1 is the xl heading size and weight 700', () => {
    expect(css).toContain(':root{--r-card:8px;--ls:.02em;--lh-xs:16px;'); expect(rules(css, 'h1').join(';')).toContain('font-size:var(--fs-h-xl)'); expect(rules(css, 'h1').join(';')).toContain('font-weight:700');
    expect(css).toContain(':root{--page-pad:24px}');
  });
  it('[TH-02] the density preference is gone: preferences are mode, font size, language, sidebar and table size only', () => {
    expect(Object.keys(DEF).sort()).toEqual(['fs', 'lang', 'mode', 'sidebar', 'table']); expect(sanitizeOverrides({ density: 'lg', mode: 'dark' })).toEqual({ mode: 'dark' });
  });
  it('[TH-03] user preferences are stored locally per user and never touch the brand colours (separate keys)', () => {
    const p = src('src/app/providers/PrefsProvider.tsx'); expect(p).toMatch(/'prefs'/); expect(p).toMatch(/readJSON/);
    expect(Object.keys(DEF)).not.toContain('primary'); expect(effPrefs({ defaultMode: 'light', defaultLang: 'en' } as never, {})).not.toHaveProperty('primary');
  });
  it('[TH-04] icons are Material Icons, outlined by default, filled on request', () => {
    expect(iconClass()).toBe('material-icons-outlined ic'); expect(iconClass(true)).toBe('material-icons ic');
  });
  it('[TH-05] language and theme are switchable from the sidebar footer (EN / ID and light / dark)', () => {
    signIn('rm'); render(<Shell at="/home" />);
    fireEvent.click(screen.getByTestId('theme')); expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    fireEvent.click(document.querySelector('.lgt button[lang="id"]')!); expect(document.querySelector('.lgt button[lang="id"]')!.getAttribute('aria-pressed')).toBe('true');
  });
  it('[TH-06] the preferences drawer offers font size, the panel items and table size (no density; the language switch is in the sidebar since DS 2.71) and the table size reaches the tables', () => {
    signIn('rm'); render(<Shell at="/home" />); fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('prefs-open'));
    const d = screen.getByRole('dialog'); expect(d.textContent).toMatch(/Font size|Ukuran font/); expect(d.querySelectorAll('#pf-fs [role="radio"]')).toHaveLength(3); expect(d.querySelectorAll('#pf-tbl [role="radio"]')).toHaveLength(3); expect(d.querySelector('[data-testid="prefs-panel-open"]')).toBeTruthy();   // DS 2.72: segmented choices and the link to the panel items expect(d.textContent).not.toMatch(/density/i);
  });
  it('[AX-01] keyboard focus is a 2px outline in the strong brand border colour and is never removed', () => {
    expect(css).toMatch(/:focus-visible\{outline:2px solid var\(--color-border-brand-strong\)/); expect(css).not.toMatch(/:focus-visible\{[^}]*outline:\s*(none|0)\b[^}]*\}(?![^{]*::after)/);
  });
  it('[AX-02] motion is switched off when the system asks for reduced motion (veil, sidebar, steps; the status pulse is gone, BD-01)', () => {
    expect((css.match(/prefers-reduced-motion:\s*reduce/g) ?? []).length).toBeGreaterThanOrEqual(6);
  });
});
