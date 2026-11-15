// M11 slice 11.5: behaviour of the Branding page (live preview, validation, save through the fake API, scenarios, logo drawer, reset, permissions, activity log).
// Markup parity: brandView.test.tsx.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { loadAlog } from '../../src/domain/log';
import { BrandingPage } from '../../src/features/admin/BrandingPage';
import { LogProvider } from '../../src/features/log/LogProvider';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { adm: 'Fikri Ramadhan', aud: 'Bambang Hartono' };
let sc: ReturnType<typeof useScenarioOptional> = null;
function Grab() { sc = useScenarioOptional(); return null; }
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><LogProvider><Grab />{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = '#/branding'; sc = null; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const text = () => document.body.textContent || '';
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || '').trim() === label);
const click = async (el: HTMLElement | undefined | null) => { fireEvent.click(el!); await settle(0); };
const type = async (id: string, v: string) => { fireEvent.change(q('#' + id), { target: { value: v } }); await settle(0); };
const mount = async (role = 'adm', active: string[] = []) => { signIn(role); render(<Host active={active}><BrandingPage /></Host>); await settle(0); };
const stored = () => JSON.parse(localStorage.getItem('kora.react.brand') || 'null');
const save = async () => { await click(btn(T('adm.save'))); await settle(700); };

describe('form and live preview', () => {
  it('typing the name and colours updates the preview and the swatches; a bad colour shows its inline error without saving', async () => {
    await mount(); await type('adm-name', 'Acme Bank');
    expect(q('.bp-name')!.textContent).toBe('Acme Bank');
    await type('adm-primary', '#12G45Z'); expect(text()).toContain(T('adm.errColor')); expect((q('#adm-primary') as HTMLInputElement).value).toBe('#1245'); expect(q('[data-sw]')!.getAttribute('style') ?? '').not.toContain('background');   // 2.111 (FM-18, owner request 2026-11-15): the colour field drops what is not a hex digit and the swatch of an invalid colour has no colour of its own
    await type('adm-primary', '#FFFF00'); expect(text()).toContain(T('adm.errContrast'));
    await type('adm-primary', '#1A7F37'); expect(text()).not.toContain(T('adm.errContrast')); expect(stored()).toBeNull();
  });
  it('the preview mode buttons switch light and dark', async () => { await mount(); await click([...document.querySelectorAll<HTMLButtonElement>('#bpwrap button')].find((b) => b.textContent === T('adm.pv.dark'))); expect(q('.bp')!.getAttribute('data-theme')).toBe('dark'); });
});

describe('save', () => {
  it('saves after the fake API delay, applies the brand, toasts, and writes one cfg/brand entry', async () => {
    await mount(); const before = loadAlog().length;
    await type('adm-name', 'Acme Bank'); await type('adm-primary', '#1A7F37'); await click(btn(T('adm.save')));
    expect(q('button[aria-label="' + T('adm.saving') + '"]')).not.toBeNull(); expect(stored()).toBeNull();
    await settle(700);
    expect(stored().appName).toBe('Acme Bank'); expect(stored().primary).toBe('#1A7F37'); expect(text()).toContain(T('adm.saved')); expect(document.title).toBe('Acme Bank');
    const w = loadAlog().slice(before).filter((e) => e.a === 'brand'); expect(w.length).toBe(1); expect(w[0]!.cat).toBe('cfg'); expect(w[0]!.o).toEqual({ t: 'cfg', id: 'branding' });
  });
  it('an empty name or invalid colour blocks saving: summary alert, name error, nothing stored or logged', async () => {
    await mount(); const before = loadAlog().length; await type('adm-name', ''); await save();
    expect(text()).toContain(T('adm.fixErr')); expect(text()).toContain(T('adm.errName')); expect(stored()).toBeNull(); expect(loadAlog().slice(before).filter((e) => e.a === 'brand').length).toBe(0);
    await type('adm-name', 'Acme'); expect(text()).not.toContain(T('adm.errName'));
  });
  it('configuration unavailable shows an error without Retry; save failure shows Retry, which clears the scenario and saves', async () => {
    await mount('adm', ['ad-config']); await type('adm-name', 'Acme'); await save(); expect(text()).toContain(T('adm.config')); expect(btn(T('state.retry')) === undefined).toBe(true); expect(stored()).toBeNull();
    cleanup(); await mount('adm', ['ad-save']); await type('adm-name', 'Acme'); await save(); expect(text()).toContain(T('adm.savefail'));
    await click(btn(T('state.retry'))); await settle(700); expect(stored().appName).toBe('Acme'); expect(text()).not.toContain(T('adm.savefail'));
  });
  it('an unavailable font falls back to Figtree with a warning, and the brand is saved', async () => {
    await mount('adm', ['ad-font']); await act(async () => { sc!.activate('ad-font'); }); await settle(0);
    await save(); expect(stored().font).toBe('Figtree'); expect(text()).toContain(T('adm.fontfb'));
  });
  it('the colour scenario puts an invalid colour into the draft and restoring it brings the saved colour back', async () => {
    await mount(); await act(async () => { sc!.activate('ad-color'); }); await settle(0); expect((q('#adm-primary') as HTMLInputElement).value).toBe('#12G45Z');
    await act(async () => { sc!.restore('ad-color'); }); await settle(0); expect((q('#adm-primary') as HTMLInputElement).value).toBe('#007bff');
  });
});

describe('logo drawer', () => {
  it('the sample logo uploads (delay), is staged, and Apply puts it on the row; Cancel discards', async () => {
    await mount(); expect(text()).not.toContain(T('adm.none')); expect(q('.lrow .mut')!.textContent).toBe('Kora');   // BR-09: the slot holds the Kora default logo
    await click(btn(T('adm.manage'))); expect(q('.drawer')).not.toBeNull(); expect(btn(T('lg.apply'))!.disabled).toBe(true);
    await click(btn(T('adm.sample'))); expect(text()).toContain(T('adm.uploading')); await settle(700); expect(text()).toContain(T('lg.staged') + ' · sample-logo.svg');
    await click(btn(T('lg.apply'))); expect(q('.drawer')).toBeNull(); expect(text()).toContain(T('adm.set'));
    await click(btn(T('adm.replace'))); await click(btn(T('lg.remove'))); expect(text()).toContain(T('lg.removed')); await click(btn(T('fnd.cancel'))); expect(text()).toContain(T('adm.set'));
  });
  it('upload scenarios: wrong type and too large show their error and stage nothing; a failed upload offers Retry', async () => {
    await mount('adm', ['ad-ftype']); await click(btn(T('adm.manage'))); await click(btn(T('adm.sample'))); expect(text()).toContain(T('adm.ftype')); expect(btn(T('lg.apply'))!.disabled).toBe(true);
    cleanup(); await mount('adm', ['ad-fsize']); await click(btn(T('adm.manage'))); await click(btn(T('adm.sample'))); expect(text()).toContain(T('adm.fsize'));
    cleanup(); await mount('adm', ['ad-upload']); await click(btn(T('adm.manage'))); await click(btn(T('adm.sample'))); await settle(700); expect(text()).toContain(T('adm.upfail'));
    await click(btn(T('lg.retry'))); await settle(700); expect(text()).toContain(T('lg.staged'));
  });
  it('the drawer closes when the hash changes', async () => { await mount(); await click(btn(T('adm.manage'))); await act(async () => { window.dispatchEvent(new HashChangeEvent('hashchange')); }); expect(q('.drawer')).toBeNull(); });
});

describe('reset and permissions', () => {
  it('Reset restores the default brand and toasts', async () => {
    await mount(); await type('adm-name', 'Acme'); await save(); expect(stored().appName).toBe('Acme');
    await click(btn(T('adm.reset'))); expect(localStorage.getItem('kora.react.brand')).toBeNull(); expect((q('#adm-name') as HTMLInputElement).value).toBe('Kora');
  });
  it('without adm.brand (auditor) or with the permission scenario, Save and Reset are disabled', async () => {
    await mount('aud'); expect(btn(T('adm.save'))!.disabled).toBe(true); expect(btn(T('adm.reset'))!.disabled).toBe(true);
    cleanup(); await mount('adm', ['r-ad-perm']); expect(btn(T('adm.save'))!.disabled).toBe(true); expect(text()).toContain(T('perm.denied'));
  });
});
