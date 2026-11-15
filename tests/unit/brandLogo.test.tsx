// The uploaded logos (Branding) must show where the brand shows: sidebar (full logo replaces the monogram and the name; favicon in the collapsed sidebar), login aura, page veil.
// Cause of the original bug: AppShell / LoginView / VeilProvider drew only a monogram tile with the first letter of brand.appName; logoLight, logoDark and favicon were never rendered.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PrefsProvider, usePrefs } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../src/app/providers/VeilProvider';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';
import { PagePlaceholder } from '../../src/app/pages/PlaceholderPages';
import { LoginView } from '../../src/features/auth/LoginView';
import { Logo, LogoMark, LogoOnBrand, logoUrl, onBrandUrl } from '../../src/design-system/components/Logo';
import { faviconHref } from '../../src/app/providers/prefsModel';
import { BDEF } from '../../src/design-system/tokens/palette';
import { KORA_LOGO_DARK, KORA_LOGO_LIGHT, KORA_MARK } from '../../src/design-system/tokens/koraLogo';
import { act } from '@testing-library/react';

const L = 'data:image/png;base64,LIGHT', D = 'data:image/png;base64,DARK', F = 'data:image/png;base64,FAV';
const setup = (brand: Record<string, string>, prefs: Record<string, string> = {}) => {
  localStorage.setItem('kora.react.brand', JSON.stringify({ ...BDEF, ...brand })); localStorage.setItem('kora.react.prefs', JSON.stringify(prefs));
};
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => cleanup());

describe('logo model', () => {
  it('current theme: dark uses the dark logo and falls back to the light one; light always the light one', () => {
    expect(logoUrl({ logoLight: L, logoDark: D }, false)).toBe(L); expect(logoUrl({ logoLight: L, logoDark: D }, true)).toBe(D);
    expect(logoUrl({ logoLight: L, logoDark: '' }, true)).toBe(L); expect(logoUrl({ logoLight: '', logoDark: D }, false)).toBe('');
    expect(logoUrl({ logoLight: '', logoDark: '' }, true)).toBe('');
  });
  it('brand surfaces: always the dark logo, falling back to the light one', () => {
    expect(onBrandUrl({ logoLight: L, logoDark: D })).toBe(D); expect(onBrandUrl({ logoLight: L, logoDark: '' })).toBe(L); expect(onBrandUrl({ logoLight: '', logoDark: '' })).toBe('');
  });
  it('the favicon is the uploaded image, else the generated monogram icon', () => {
    expect(faviconHref({ ...BDEF, favicon: F })).toBe(F); expect(faviconHref({ ...BDEF, appName: 'Zeta Bank' })).toMatch(/^data:image\/svg\+xml,/); expect(faviconHref(BDEF)).toBe(KORA_MARK);
  });
});

const Probe = () => <><Logo h={32} /><LogoMark h={32} /><LogoOnBrand h={40} /></>;
const view = () => render(<PrefsProvider><Probe /></PrefsProvider>).container;

describe('Logo, LogoMark, LogoOnBrand', () => {
  it('no logo: monogram tiles with the first letter of the name (default behaviour unchanged)', () => {
    setup({ appName: 'Zeta Bank' }); const c = view();
    expect(c.querySelectorAll('img').length).toBe(0); expect(Array.from(c.querySelectorAll('.mono')).map((e) => e.textContent)).toEqual(['Z', 'Z', 'Z']);
    expect(c.querySelector('.mono.inv')).toBeTruthy();
  });
  it('light logo only: shown in light and dark theme and on brand surfaces', () => {
    setup({ logoLight: L }); let c = view();
    expect(c.querySelector('img.logo.full')!.getAttribute('src')).toBe(L); expect(c.querySelector('img.logo.full.ob')!.getAttribute('src')).toBe(L);
    cleanup(); setup({ logoLight: L }, { mode: 'dark' }); c = view(); expect(c.querySelector('img.logo.full')!.getAttribute('src')).toBe(L);
  });
  it('dark logo: used in the dark theme and on brand surfaces, the light logo in the light theme', () => {
    setup({ logoLight: L, logoDark: D }); let c = view();
    expect(c.querySelector('img.logo.full:not(.ob)')!.getAttribute('src')).toBe(L); expect(c.querySelector('img.logo.ob')!.getAttribute('src')).toBe(D);
    cleanup(); setup({ logoLight: L, logoDark: D }, { mode: 'dark' }); c = view();
    expect(c.querySelector('img.logo.full:not(.ob)')!.getAttribute('src')).toBe(D);
  });
  it('the collapsed-sidebar mark is the favicon when there is a logo and a favicon, else the monogram', () => {
    setup({ logoLight: L, favicon: F }); let c = view();
    expect(c.querySelector('img.logo.mark')!.getAttribute('src')).toBe(F);
    cleanup(); setup({ logoLight: L }); c = view(); expect(c.querySelector('img.logo.mark')).toBeNull();
    cleanup(); setup({ favicon: F }); c = view(); expect(c.querySelector('img.logo.mark')).toBeNull(); // a favicon alone does not replace the monogram
  });
  it('the alt text is the brand name', () => {
    setup({ appName: 'Zeta Bank', logoLight: L }); expect(view().querySelector('img.logo')!.getAttribute('alt')).toBe('Zeta Bank');
  });
});

function Shell({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={[at]}><Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes></MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = () => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); };

describe('where the logo is drawn', () => {
  it('sidebar: the full logo replaces the monogram and the name; without a logo the monogram and the name stay', () => {
    setup({ appName: 'Zeta Bank', logoLight: L, favicon: F }); signIn(); const { container } = render(<Shell at="/home" />);
    const row = container.querySelector('.brandrow')!;
    expect(row.className).toContain('full'); expect(row.querySelector('.bl img.logo.full')!.getAttribute('src')).toBe(L); expect(row.querySelector('.bm img.logo.mark')!.getAttribute('src')).toBe(F);
    expect(row.querySelector('.nm')).toBeNull(); expect(row.querySelector('.mono')).toBeNull();
    cleanup(); localStorage.clear(); setup({ appName: 'Zeta Bank' }); signIn(); const r2 = render(<Shell at="/home" />).container.querySelector('.brandrow')!;
    expect(r2.className).not.toContain('full'); expect(r2.querySelector('.nm')!.textContent).toBe('Zeta Bank'); expect(r2.querySelectorAll('.mono').length).toBe(2);
  });
  it('sidebar in the dark theme uses the dark logo', () => {
    setup({ logoLight: L, logoDark: D }, { mode: 'dark' }); signIn(); const { container } = render(<Shell at="/home" />);
    expect(container.querySelector('.brandrow .bl img.logo')!.getAttribute('src')).toBe(D);
  });
  it('login aura: the dark/light logo on the brand surface and no repeated name', () => {
    setup({ appName: 'Zeta Bank', logoLight: L, logoDark: D }); const { container } = render(<Shell at="/login" />);
    const top = container.querySelector('.lga-logo')!;
    expect(top.querySelector('img.logo.ob')!.getAttribute('src')).toBe(D); expect(top.textContent).toBe('');
    cleanup(); localStorage.clear(); setup({ appName: 'Zeta Bank' }); const t2 = render(<Shell at="/login" />).container.querySelector('.lga-logo')!;
    expect(t2.querySelector('.mono.inv')!.textContent).toBe('Z'); expect(t2.textContent).toContain('Zeta Bank');
  });
  it('page veil: the logo with no name; the veil is marked full', () => {
    setup({ appName: 'Zeta Bank', logoLight: L }); const { container } = render(<Shell at="/login" />);
    const v = container.querySelector('#pgVeil')!;
    expect(v.className).toContain('full'); expect(v.querySelector('.pgveil-lg img.logo.ob')!.getAttribute('src')).toBe(L); expect(v.querySelector('.pgveil-n')!.textContent).toBe('');
  });
});

describe('save, reload, reset', () => {
  it('a saved brand with logos survives a reload (storage) and Reset puts the Kora logos back', () => {
    let api: ReturnType<typeof usePrefs> | null = null;
    const Grab = () => { api = usePrefs(); return <Probe />; };
    const r = render(<PrefsProvider><Grab /></PrefsProvider>);
    act(() => { api!.setBrand({ logoLight: L, logoDark: D, favicon: F }); });
    expect(JSON.parse(localStorage.getItem('kora.react.brand')!)).toMatchObject({ logoLight: L, logoDark: D, favicon: F });
    expect(r.container.querySelector('img.logo.ob')!.getAttribute('src')).toBe(D);
    cleanup(); const again = render(<PrefsProvider><Probe /></PrefsProvider>).container;               // "reload"
    expect(again.querySelector('img.logo.full:not(.ob)')!.getAttribute('src')).toBe(L);
    cleanup(); const r3 = render(<PrefsProvider><Grab /></PrefsProvider>);
    act(() => { api!.resetBrand(); });
    expect(r3.container.querySelector('img.logo.full:not(.ob)')!.getAttribute('src')).toBe(KORA_LOGO_LIGHT); expect(r3.container.querySelector('img.logo.ob')!.getAttribute('src')).toBe(KORA_LOGO_DARK); expect(localStorage.getItem('kora.react.brand')).toBeNull();
  });
  it('the default brand (Kora, nothing uploaded) shows the Kora logos; a renamed brand without a logo keeps the monogram (static render, BR-09)', () => {
    const html = renderToStaticMarkup(<PrefsProvider><Probe /></PrefsProvider>);
    expect(html).toContain('class="logo full ob"'); expect(html).not.toContain('class="mono');
    localStorage.setItem('kora.react.brand', JSON.stringify({ appName: 'Zeta Bank' }));
    expect(renderToStaticMarkup(<PrefsProvider><Probe /></PrefsProvider>)).toContain('class="mono inv"');
  });
});
