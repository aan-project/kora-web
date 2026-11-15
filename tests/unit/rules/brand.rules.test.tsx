// Rule guards: branding / logo, theme / language / preferences (ids: docs/design-system/rules-register.md).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { PrefsProvider, usePrefs } from '../../../src/app/providers/PrefsProvider';
import { Logo, LogoMark, LogoOnBrand } from '../../../src/design-system/components/Logo';
import { BDEF, type Brand } from '../../../src/design-system/tokens/palette';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { ADMF } from '../../../src/domain/admin/brand';
import { fontHref } from '../../../src/app/providers/prefsModel';
import { allCss, Shell, signIn, setWidth } from './helpers';

const LIGHT = 'data:image/png;base64,LIGHT', DARK = 'data:image/png;base64,DARK', FAV = 'data:image/png;base64,FAV';
const store = (b: Partial<Brand>) => localStorage.setItem('kora.react.brand', JSON.stringify(b));
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); setWidth(1440); });
afterEach(() => { cleanup(); setWidth(1024); });
const w = (n: React.ReactNode) => render(<PrefsProvider>{n}</PrefsProvider>);

describe('branding and logo', () => {
  it('[BR-01] one logo type: with an uploaded logo the sidebar shows only the logo (it already contains the name), never the name text next to it', () => {
    store({ logoLight: LIGHT, appName: 'Acme Bank' }); signIn('rm'); render(<Shell at="/home" />);
    const row = document.querySelector('.sb .brandrow')!; expect(row.classList.contains('full')).toBe(true); expect(row.querySelector('img.logo.full')!.getAttribute('src')).toBe(LIGHT); expect(row.querySelector('.nm')).toBeNull();
  });
  it('[BR-02] without a logo the sidebar shows the initial and the application name', () => {
    store({ appName: 'Acme Bank' }); signIn('rm'); render(<Shell at="/home" />);
    const row = document.querySelector('.sb .brandrow')!; expect(row.querySelector('.mono')!.textContent).toBe('A'); expect(row.querySelector('.nm')!.textContent).toBe('Acme Bank');
  });
  it('[BR-03] the collapsed-sidebar mark is the favicon when a logo and a favicon exist, else the initial', () => {
    store({ logoLight: LIGHT, favicon: FAV, appName: 'Acme' }); w(<LogoMark />); expect(document.querySelector('img.logo.mark')!.getAttribute('src')).toBe(FAV); cleanup();
    store({ logoLight: LIGHT, favicon: '', appName: 'Acme' }); w(<LogoMark />); expect(document.querySelector('.mono')!.textContent).toBe('A');
  });
  it('[BR-04] on a brand-colour surface (sign-in panel, page transition) the dark-mode logo is used (light as fallback), without a tile; no logo gives a light monogram', () => {
    store({ logoLight: LIGHT, logoDark: DARK }); w(<LogoOnBrand />); expect(document.querySelector('img.logo.ob')!.getAttribute('src')).toBe(DARK); cleanup();
    store({ logoLight: LIGHT, logoDark: '' }); w(<LogoOnBrand />); expect(document.querySelector('img.logo.ob')!.getAttribute('src')).toBe(LIGHT); cleanup();
    store({ appName: 'Acme' }); w(<LogoOnBrand />); expect(document.querySelector('.mono.inv')).toBeTruthy();
  });
  it('[BR-05] in dark mode the sidebar logo is the dark logo and falls back to the light one', () => {
    store({ logoLight: LIGHT, logoDark: DARK }); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: 'dark' })); w(<Logo />); expect(document.querySelector('img.logo')!.getAttribute('src')).toBe(DARK); cleanup();
    store({ logoLight: LIGHT, logoDark: '' }); w(<Logo />); expect(document.querySelector('img.logo')!.getAttribute('src')).toBe(LIGHT);
  });
  it('[BR-06] Branding is global and separate: app name, primary and secondary colour, light / dark logo, favicon, font, default mode and language; defaults are Kora, #007bff, Figtree, light, English', () => {
    expect(Object.keys(BDEF).sort()).toEqual(['appName', 'defaultLang', 'defaultMode', 'favicon', 'font', 'logoDark', 'logoLight', 'primary', 'secondary']);
    expect(BDEF).toMatchObject({ appName: 'Kora', primary: '#007bff', font: 'Figtree', defaultMode: 'light', defaultLang: 'en' });
  });
  it('[BR-07] a user preference never changes a brand colour: switching mode, language, font size or table size leaves the brand untouched', () => {
    let seen: Brand | null = null; let set: ReturnType<typeof usePrefs>['setPref'] | null = null;
    const Probe = () => { const p = usePrefs(); seen = p.brand; set = p.setPref; return null; };
    store({ primary: '#ff0000' }); w(<Probe />); const before = JSON.stringify(seen);
    act(() => { set!('mode', 'dark'); set!('lang', 'id'); set!('fs', 'large'); set!('table', 'lg'); set!('sidebar', 'collapsed'); }); expect(JSON.stringify(seen)).toBe(before);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
  it('[BR-08] the default language comes from the brand and the user can override it for themselves (a stored brand default applies, a user choice wins)', () => {
    store({ defaultLang: 'id' }); localStorage.removeItem('kora.react.prefs'); let lang = ''; const P = () => { lang = usePrefs().prefs.lang; return null; }; w(<P />); expect(lang).toBe('id'); cleanup();
    localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: 'en' })); w(<P />); expect(lang).toBe('en');
  });
});
void screen;

describe('brand font and letter-spacing (TH-12)', () => {
  it('[TH-12] Plus Jakarta Sans is a brand font; the 2% letter-spacing of the body belongs to Figtree: any other font is set without it, on the page and in the Branding preview', () => {
    expect(ADMF).toContain('Plus Jakarta Sans'); expect(fontHref('Plus Jakarta Sans')).toContain('family=Plus+Jakarta+Sans:wght@300;400;500;600;700');
    const fig = buildTokens(BDEF), pjs = buildTokens({ ...BDEF, font: 'Plus Jakarta Sans' }), inter = buildTokens({ ...BDEF, font: 'Inter' });
    expect(fig).not.toContain('--ls:'); expect(allCss()).toMatch(/--ls:\.02em/);   // Figtree keeps the 2% of the base stylesheet
    expect(pjs).toContain("--ff:'Plus Jakarta Sans','Figtree',system-ui,sans-serif;"); expect(pjs.endsWith('html:root{--ls:0}')).toBe(true); expect(inter).toContain('html:root{--ls:0}');   // html:root outranks the :root of the stylesheet
    expect(buildTokens({ ...BDEF, font: 'Poppins' }, '.bp')).toMatch(/\.bp\{[^}]*--ls:0;letter-spacing:0\}/); expect(buildTokens(BDEF, '.bp')).not.toMatch(/letter-spacing/);
  });
});
