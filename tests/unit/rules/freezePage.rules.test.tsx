// Rule guards (owner 2026-12-14, FZ-10 to FZ-14): the page Rest period: units per row, the two cards on the side, Save changes and Reset in the action bar, the mark on a changed row. Do not weaken a test to make it pass.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FreezeProvider } from '../../../src/app/providers/FreezeProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { cleanFreeze, emptyFreeze, freezeAmount, freezeSetDefaults, loadFreeze, saveFreeze, unitDays } from '../../../src/domain/freeze/freeze.ts';
import { QuietView } from '../../../src/features/admin/QuietView';

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
});
afterEach(() => { cleanup(); });

const mount = () => render(<PrefsProvider><SessionProvider><ToastProvider><FreezeProvider><QuietView /></FreezeProvider></ToastProvider></SessionProvider></PrefsProvider>).container;
const input = (c: HTMLElement, k: string) => c.querySelector<HTMLInputElement>(`[data-fzdef="${k}"]`)!;
const row = (c: HTMLElement, k: string) => input(c, k).closest('tr')!;
const inDays = (c: HTMLElement, k: string) => row(c, k).querySelector('[data-fzdays]')!.textContent;
const type = (c: HTMLElement, k: string, v: string) => act(() => { fireEvent.change(input(c, k), { target: { value: v } }); });
const unit = (c: HTMLElement, k: string, name: string) => act(() => { fireEvent.click([...row(c, k).querySelectorAll('[role="radio"]')].find((b) => b.textContent === name)!); });
const bar = (c: HTMLElement) => c.querySelector<HTMLElement>('.odbar');
const press = (c: HTMLElement, name: string) => act(() => { fireEvent.click([...c.querySelectorAll('button')].find((b) => b.textContent === name)!); });

describe('the units of the rest period [FZ-10]', () => {
  it('[FZ-10] a month is 30 days and a year 365; the unit is kept with the days, also when they equal the start value', () => {
    expect([unitDays(1, 'd'), unitDays(1, 'm'), unitDays(2, 'y')]).toEqual([1, 30, 730]);
    const c = freezeSetDefaults(emptyFreeze(), 'adm', { interested: 30 }, { interested: 'm' });
    expect(c.kind).toBe('saved'); expect(c.state.def).toEqual({}); expect(freezeAmount(c.state, 'interested')).toEqual({ n: 1, unit: 'm' });
    saveFreeze(c.state); expect(freezeAmount(loadFreeze(), 'interested')).toEqual({ n: 1, unit: 'm' });
    expect(freezeSetDefaults(c.state, 'adm', { interested: 30 }, { interested: 'm' }).kind).toBe('nothing');
    expect(freezeAmount(freezeSetDefaults(c.state, 'adm', { interested: 30 }, { interested: 'd' }).state, 'interested')).toEqual({ n: 30, unit: 'd' });
    expect(freezeAmount(cleanFreeze({ v: 1, def: { interested: 31 }, unit: { interested: 'm' } }), 'interested')).toEqual({ n: 31, unit: 'd' });   // a unit that does not fit the days is dropped
  });
  it('[FZ-10] each row has Days, Months and Years; changing the unit keeps the number and changes the days', async () => {
    const c = mount();
    expect([...row(c, 'interested').querySelectorAll('[role="radio"]')].map((b) => b.textContent)).toEqual(['Days', 'Months', 'Years']);
    await type(c, 'interested', '2'); await unit(c, 'interested', 'Months');
    expect(input(c, 'interested').value).toBe('2'); expect(inDays(c, 'interested')).toBe('60 days');
    await unit(c, 'interested', 'Years'); expect(inDays(c, 'interested')).toBe('730 days');
    await press(c, 'Save changes'); expect(loadFreeze().def.interested).toBe(730); expect(freezeAmount(loadFreeze(), 'interested')).toEqual({ n: 2, unit: 'y' });
  });
  it('[FZ-10] more than 730 days is refused', async () => {
    const c = mount(); await type(c, 'interested', '3'); await unit(c, 'interested', 'Years'); await press(c, 'Save changes');
    expect(c.querySelector('[role="alert"]')).not.toBeNull(); expect(loadFreeze().def).toEqual({});
  });
});

describe('the page Rest period [FZ-11] to [FZ-14]', () => {
  it('[FZ-11] the card Conversion and the card How it works are beside the table', () => {
    const c = mount(), heads = [...c.querySelectorAll('.odside .card h2')].map((h) => h.textContent);
    expect(heads).toEqual(['Conversion', 'How it works']); expect(c.querySelector('.od-sl')).not.toBeNull();
  });
  it('[FZ-12] there is no save button until something changes; then the action bar has Reset and Save changes; Reset gives back the saved values', async () => {
    const c = mount(); expect(bar(c)).toBeNull();
    await type(c, 'follow_up', '60'); expect([...bar(c)!.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Reset', 'Save changes']);
    await type(c, 'follow_up', '30'); expect(bar(c)).toBeNull();
    await type(c, 'follow_up', '60'); await press(c, 'Reset'); expect(input(c, 'follow_up').value).toBe('30'); expect(bar(c)).toBeNull(); expect(loadFreeze().def).toEqual({});
  });
  it('[FZ-12] a change of the unit alone is a change', async () => {
    const c = mount(); await type(c, 'interested', '30'); await unit(c, 'interested', 'Months'); expect(bar(c)).not.toBeNull();
  });
  it('[FZ-13] the changed row is marked Changed; the bar gives the number of changed rows and not their values', async () => {
    const c = mount(); await type(c, 'follow_up', '60');
    expect(row(c, 'follow_up').querySelector('.bdg')!.textContent).toBe('Changed'); expect(c.querySelectorAll('tbody .bdg')).toHaveLength(1);
    expect(bar(c)!.textContent).toContain('1 row changed'); expect(bar(c)!.textContent).not.toContain('60');
    await type(c, 'interested', '10'); expect(bar(c)!.textContent).toContain('2 rows changed');
  });
  it('[FZ-14] the start value has its unit', () => {
    const c = mount(); expect(row(c, 'interested').textContent).toContain('Start value: 30 days');
  });
});
