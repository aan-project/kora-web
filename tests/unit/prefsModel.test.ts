import { describe, expect, it } from 'vitest';
import { applyBrandPatch, effPrefs, faviconHref, normalizeBrand, sanitizeOverrides, CARD_DEFAULTS } from '../../src/app/providers/prefsModel';
import { BDEF } from '../../src/design-system/tokens/palette';

const ALL_SIDEBAR = { search: 'sidebar', lang: 'sidebar', theme: 'sidebar', notif: 'sidebar', qa: 'sidebar', profile: 'sidebar' };   // DS 2.71: the items of the panel are in the sidebar by default (PP-01)
describe('effPrefs (prototype section 1)', () => {
  it('defaults come from DEF and the brand defaults', () => {
    expect(effPrefs(BDEF, {})).toEqual({ mode: 'light', fs: 'regular', lang: 'en', sidebar: 'expanded', table: 'md', items: ALL_SIDEBAR, cards: CARD_DEFAULTS, rowSummary: 'off', pageTabs: 'off' });
    expect(effPrefs({ ...BDEF, defaultMode: 'dark', defaultLang: 'id' }, {})).toMatchObject({ mode: 'dark', lang: 'id' });
  });
  it("user overrides win; 'system' follows the device (PP-11); sidebar 'auto' becomes 'expanded'", () => {
    expect(effPrefs(BDEF, { mode: 'dark', lang: 'id', fs: 'large', table: 'lg', sidebar: 'collapsed' })).toEqual({ mode: 'dark', fs: 'large', lang: 'id', sidebar: 'collapsed', table: 'lg', items: ALL_SIDEBAR, cards: CARD_DEFAULTS, rowSummary: 'off', pageTabs: 'off' });   // 2.120: the looks of the number cards (PP-05)
    expect(effPrefs({ ...BDEF, defaultMode: 'dark' }, { mode: 'system' }).mode).toBe('light');   // PP-11: Auto follows the device, not the brand
    expect(effPrefs(BDEF, { mode: 'system' }, true).mode).toBe('dark');
    expect(effPrefs(BDEF, { sidebar: 'auto' }).sidebar).toBe('expanded');
  });
});
describe('stored data hygiene', () => {
  it('drops the retired density key and ignores non-objects', () => {
    expect(sanitizeOverrides({ density: 'x', lang: 'id' })).toEqual({ lang: 'id' });
    expect(sanitizeOverrides(null)).toEqual({});
    expect(sanitizeOverrides([1])).toEqual({});
    expect(sanitizeOverrides('s')).toEqual({});
  });
  it('replaces the three retired fonts by the default font', () => {
    for (const f of ['Source Sans 3', 'Fira Sans', 'Work Sans']) expect(normalizeBrand({ font: f }).font).toBe('Figtree');
    expect(normalizeBrand({ font: 'Inter' }).font).toBe('Inter');
    expect(normalizeBrand(null)).toEqual(BDEF);
  });
});
describe('brand validation (setBrand)', () => {
  it('accepts a valid brand patch', () => { expect(applyBrandPatch(BDEF, { primary: '#e11d48' })).toMatchObject({ ok: true }); });
  it('rejects non-hex colours and primaries with contrast against white below 3', () => {
    expect(applyBrandPatch(BDEF, { primary: 'red' })).toEqual({ ok: false, error: 'invalid-brand-color' });
    expect(applyBrandPatch(BDEF, { primary: '#ffff00' })).toEqual({ ok: false, error: 'invalid-brand-color' });
    expect(applyBrandPatch(BDEF, { secondary: '#12' })).toEqual({ ok: false, error: 'invalid-brand-color' });
  });
  it('builds the initial-letter favicon unless a favicon is set', () => {
    expect(decodeURIComponent(faviconHref({ ...BDEF, appName: 'Kora Bank' }))).toContain('>K</text>'); // a renamed app; the unchanged Kora default shows the Kora symbol (BR-09)
    expect(faviconHref({ ...BDEF, favicon: 'data:x' })).toBe('data:x');
  });
});
