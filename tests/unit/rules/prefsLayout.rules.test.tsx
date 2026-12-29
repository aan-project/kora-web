// Rule guards: the layout of My preferences (PP-04, PP-10, PP-11, PT-01). Do not change a test to make it pass: change the register first, with the owner's decision.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { effPrefs } from '../../../src/app/providers/prefsModel';
import { BDEF } from '../../../src/design-system/tokens/palette';
import { prefsKeyOf } from '../../../src/app/providers/PrefsProvider';
import { Shell, setWidth, signIn } from './helpers';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); setWidth(1440); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); setWidth(1024); });
const open = () => { signIn('rm', 'Andi Wijaya'); render(<Shell at="/home" />); fireEvent.click(screen.getByTestId('user')); fireEvent.click(screen.getByTestId('prefs-open')); return screen.getByRole('dialog'); };
const stored = () => JSON.parse(localStorage.getItem('kora.react.' + prefsKeyOf())!);
const sel = (id: string) => document.querySelector(`select#${id}`) as HTMLSelectElement;

describe('My preferences layout', () => {
  it('[PP-04] Language, Font size and Table size are drop-downs; the table sizes are written in full', () => {
    const d = open();
    for (const id of ['pf-lang', 'pf-fs', 'pf-tbl']) expect(sel(id), id).toBeTruthy();
    expect([...sel('pf-tbl').options].map((o) => o.textContent)).toEqual(['Small', 'Medium', 'Large']);
    fireEvent.change(sel('pf-tbl'), { target: { value: 'lg' } }); expect(stored()).toMatchObject({ table: 'lg' });
    fireEvent.change(sel('pf-lang'), { target: { value: 'id' } }); expect(stored()).toMatchObject({ lang: 'id' });
    expect(d.querySelector('.al.i-info')).toBeTruthy();
  });
  it('[PP-10] a setting is a row (PrefRow): a title, the control at the right; a row that opens another screen ends with a chevron; the footer is Reset to default and Save preferences, no Cancel', () => {
    const d = open();
    for (const id of ['prefs-rows-open', 'prefs-panel-open', 'prefs-stat-open', 'prefs-kpi-open']) { const r = screen.getByTestId(id); expect(r.className).toContain('prow'); expect(r.textContent).toContain('chevron_right'); }
    expect(screen.getByTestId('prefs-reset').textContent).toBe('Reset to default'); expect(screen.getByTestId('prefs-done').textContent).toBe('Save preferences');
    expect([...d.querySelectorAll('button')].some((b) => b.textContent === 'Cancel')).toBe(false);
  });
  it('[PT-01] Page tabs is a switch, off by default', () => {
    open(); const s = document.querySelector('input#pf-pt[role="switch"]') as HTMLInputElement;
    expect(s.checked).toBe(false); fireEvent.click(s); expect(stored()).toMatchObject({ pageTabs: 'on' });
  });
  it('[PP-11] Interface theme is Auto, Light or Dark; Auto follows the device, also when it changes', () => {
    let dark = true; const on = new Set<() => void>();
    vi.stubGlobal('matchMedia', (q: string) => ({ get matches() { return q.includes('prefers-color-scheme') && dark; }, media: q, addEventListener: (_: string, f: () => void) => on.add(f), removeEventListener: (_: string, f: () => void) => on.delete(f), addListener: () => {}, removeListener: () => {} }));
    open();
    const r = (n: string) => screen.getByRole('radio', { name: n });
    expect(r('Light').getAttribute('aria-checked') ?? String((r('Light') as HTMLInputElement).checked)).toBe('true');
    fireEvent.click(r('Auto')); expect(stored()).toMatchObject({ mode: 'system' }); expect(document.documentElement.dataset.theme).toBe('dark');
    act(() => { dark = false; on.forEach((f) => f()); }); expect(document.documentElement.dataset.theme).toBe('light');
    expect(effPrefs(BDEF, { mode: 'system' }, true).mode).toBe('dark');
  });
});
