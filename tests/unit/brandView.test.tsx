// M11 slice 11.5: Branding (page head, form, live preview, logo drawer) and the draft rules (colour errors, upload checks, save patch) equal the prototype's
// (baseline/golden/brand.json, tools/m11_capture_brand.py).
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/brand.json';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { Alert } from '../../src/design-system/components/Alert';
import { BDEF, type Brand } from '../../src/design-system/tokens/palette';
import { admHexErr, draftInvalid, draftOf, draftPatch, logoCheck, type BrandDraft, type LogoSlot } from '../../src/domain/admin/brand.ts';
import { can } from '../../src/domain/roles/access.ts';
import type { RoleKey } from '../../src/domain/roles/roles.ts';
import { BrandingHead, BrandingView, LogoDrawer } from '../../src/features/admin/BrandingView';
import { translate } from '../../src/i18n';
import { canon } from './helpers/canon';

interface Case { k: 'view' | 'drawer' | 'upload' | 'save' | 'reset'; lang: 'en' | 'id'; role: RoleKey; sc: string[]; A: Partial<BrandDraft> & { busy?: boolean; alert?: { i: string; m: string; retry?: boolean } | null }; brand: Partial<Brand>;
  slot: LogoSlot; staged: string | null; name: string; cur: string; err: string; up: boolean; pending: boolean; nm: string; size: number; res: any }
const g = golden as unknown as { meta: { pageErrors: string[]; counts: number[] }; cases: Case[] };
const noop = () => undefined;
beforeEach(async () => { await new Promise<void>((r) => setTimeout(r, 0)); });
beforeEach(() => { localStorage.clear(); });
const prefs = (lang: string) => localStorage.setItem('kora.react.prefs', JSON.stringify({ lang, table: 'md' }));
const same = (a: string, b: string) => { const got = canon(a), want = canon(b); if (got !== want) { let k = 0; while (k < got.length && got[k] === want[k]) k++; throw new Error('differs at ' + k + '\n got: ' + got.slice(Math.max(0, k - 80), k + 160) + '\nwant: ' + want.slice(Math.max(0, k - 80), k + 160)); } };

/** DS 2.71 (owner request 2026-11-12): the field "Default font weight" under the font family is new; the oracle of the prototype does not have it, so it is taken out of the markup before comparing (its own guard: tests/unit/rules/revision271.rules.test.tsx). */
const withoutFw = (html: string): string => { const d = document.createElement('div'); d.innerHTML = html; d.querySelectorAll('.fld.frs').forEach((e) => e.remove()); d.querySelectorAll('.fld').forEach((f) => { if (f.querySelector(':scope > .seg') || f.querySelector('select[aria-label="Default mode"], select[aria-label="Mode bawaan"]')) f.remove(); }); return d.innerHTML; };   // DS 2.73: Default mode is a Select like Default language (the oracle has two buttons)
function renderView(c: Case): string {
  prefs(c.lang);
  const brand: Brand = { ...BDEF, ...c.brand }, { busy, alert, ...rest } = c.A, A: BrandDraft = { ...draftOf(brand), ...rest };
  const t = (k: string) => translate(c.lang, k), actdeny = c.sc.includes('r-ad-perm');
  return withoutFw(renderToStaticMarkup(<PrefsProvider><BrandingHead />{actdeny ? <Alert intent="warning" text={t('perm.denied')} /> : null}
    <BrandingView A={A} brand={brand} alert={alert ?? null} busy={!!busy} canEdit={can(c.role, 'adm.brand', { actdeny })} onText={noop} onFont={noop} onFw={noop} onDmode={noop} onDlang={noop} onPmode={noop} onLogo={noop} onReset={noop} onSave={noop} onRetry={noop} /></PrefsProvider>));
}
function renderDrawer(c: Case): string {
  prefs(c.lang);
  return renderToStaticMarkup(<PrefsProvider><LogoDrawer slot={c.slot} cur={c.cur} staged={c.staged === null ? undefined : c.staged} name={c.name} err={c.err} up={c.up} hasPending={c.pending} onChoose={noop} onFile={noop} onSample={noop} onRemove={noop} onRetry={noop} onApply={noop} onClose={noop} /></PrefsProvider>);
}

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.cases.length).toBe(g.meta.counts.reduce((a, b) => a + b, 0)); expect(g.cases.filter((c) => c.res.err).length).toBe(0); }); });
describe('branding page equals the oracle', () => {
  g.cases.filter((c) => c.k === 'view').forEach((c, i) => it(`${i} ${c.role} ${c.lang} ${c.sc.join('+')} ${JSON.stringify(c.A).slice(0, 80)} ${Object.keys(c.brand).length ? 'brand' : ''}`, () => { same(renderView(c), withoutFw(c.res.html)); }));
});
describe('logo drawer equals the oracle', () => {
  g.cases.filter((c) => c.k === 'drawer').forEach((c, i) => it(`${i} ${c.lang} ${c.slot} staged=${String(c.staged).slice(0, 8)} err=${c.err} up=${c.up}`, () => { same(renderDrawer(c), c.res.html); }));
});
describe('upload checks equal the oracle', () => {
  g.cases.filter((c) => c.k === 'upload').forEach((c, i) => it(`${i} ${c.slot} ${c.nm} ${c.size} ${c.sc.join('+')}`, () => {
    const bad = logoCheck(c.slot, c.nm, c.size, { ftype: c.sc.includes('ad-ftype'), fsize: c.sc.includes('ad-fsize') });
    expect(bad).toBe(c.res.sync.err === 'adm.upfail' ? '' : c.res.sync.err);
    expect(!bad).toBe(c.res.sync.up);
  }));
});
describe('save rules equal the oracle (validation and the patch handed to setBrand)', () => {
  g.cases.filter((c) => c.k === 'save').forEach((c, i) => it(`${i} ${c.role} ${JSON.stringify(c.A).slice(0, 80)} ${c.sc.join('+')}`, () => {
    const A: BrandDraft = { ...draftOf(BDEF), ...c.A } as BrandDraft;
    if (!can(c.role, 'adm.brand', { actdeny: c.sc.includes('r-ad-perm') })) { expect(c.res.after.stored).toBe(null); expect(c.res.after.log).toEqual([]); expect(c.res.after.toast).toEqual([translate('en', 'perm.action')]); return; }
    const bad = draftInvalid(A);
    expect(c.res.sync.alert?.m === 'adm.fixErr').toBe(bad);
    if (bad) { expect(c.res.sync.nameErr).toBe(!A.name.trim()); expect(c.res.after.stored).toBe(null); return; }
    if (c.sc.includes('ad-config') || c.sc.includes('ad-save')) { expect(c.res.after.alert?.m).toBe(c.sc.includes('ad-config') ? 'adm.config' : 'adm.savefail'); expect(c.res.after.stored).toBe(null); return; }
    const fb = c.sc.includes('ad-font') && A.font !== 'Figtree', patch = draftPatch(fb ? { ...A, font: 'Figtree' } : A);
    const { fontWeight, ...p0 } = patch; void fontWeight;   // DS 2.71: the patch also carries the default font weight (the oracle has none)
    expect(c.res.after.brand).toEqual({ ...BDEF, ...p0 });
    expect(c.res.after.alert?.m ?? null).toBe(fb ? 'adm.fontfb' : null);
    expect(c.res.after.log).toEqual([{ cat: 'cfg', a: 'brand', o: { t: 'cfg', id: 'branding' }, m: null, d: null, ok: true }]);
  }));
});
describe('draft rules', () => {
  it('the primary colour needs a valid hex and a contrast of 3 against white; the secondary only a valid hex', () => {
    const A = draftOf(BDEF);
    expect(admHexErr({ ...A, primary: '#12G45Z' }, 'primary')).toBe('adm.errColor'); expect(admHexErr({ ...A, primary: '#FFFF00' }, 'primary')).toBe('adm.errContrast');
    expect(admHexErr({ ...A, secondary: '#FFFF00' }, 'secondary')).toBe(''); expect(admHexErr({ ...A, secondary: 'x' }, 'secondary')).toBe('adm.errColor');
  });
});
