// Rule guards of DS 2.74 (owner request 2026-11-12): the Select with a list of its own (SL-01..SL-04).
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Select } from '../../../src/design-system/components/Controls';
import { allCss } from './helpers';

const fine = (on: boolean) => { (window as unknown as { matchMedia: unknown }).matchMedia = on ? (q: string) => ({ matches: true, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) : undefined; };
const few = [['a', 'Alpha'], ['b', 'Beta'], ['c', 'Gamma']] as const, many = [['jk', 'Jakarta'], ['sb', 'Surabaya'], ['bd', 'Bandung'], ['md', 'Medan'], ['sm', 'Semarang'], ['mk', 'Makassar']] as const;
function Host({ opts, size, on }: { opts: readonly (readonly [string, string])[]; size?: string; on?: (v: string) => void }) { const [v, setV] = useState(opts[0]![0]); return <PrefsProvider><Select id="t-sel" aria="Test" opts={opts} val={v} size={size} onChange={(x) => { setV(x); on?.(x); }} /></PrefsProvider>; }
beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); fine(false); vi.restoreAllMocks(); });

describe('Select with a list of its own', () => {
  it('[SL-01] with a mouse the field is a button that opens the list; without matchMedia or on a touch device it is the native select; a hidden select keeps the value', () => {
    fine(false); const a = render(<Host opts={few} />); expect(a.container.querySelector('select.sel')).toBeTruthy(); expect(a.container.querySelector('.sl-t')).toBeNull(); a.unmount();
    fine(true); const b = render(<Host opts={few} />), t = b.container.querySelector('button.sl-t')!;
    expect(t.getAttribute('role')).toBe('combobox'); expect(t.getAttribute('aria-haspopup')).toBe('listbox'); expect(t.textContent).toContain('Alpha');
    const h = b.container.querySelector('select.sl-n') as HTMLSelectElement; expect(h.getAttribute('aria-hidden')).toBe('true'); expect(h.value).toBe('a'); expect(h.getAttribute('aria-label')).toBe('Test');
    fireEvent.change(h, { target: { value: 'b' } }); expect(b.container.querySelector('.sl-t')!.textContent).toContain('Beta');   // a script or a test that sets the select moves the field
  });
  it('[SL-02] the list: a row per option, the chosen one in the brand colour with a check, a click chooses and closes, an outside press and Escape close, the rows are 40px (32px small)', () => {
    fine(true); const got: string[] = [], r = render(<Host opts={few} on={(v) => got.push(v)} />);
    fireEvent.click(r.container.querySelector('.sl-t')!); const rows = () => [...document.querySelectorAll<HTMLButtonElement>('.slp .slo')];
    expect(rows().map((x) => x.querySelector('span')!.textContent)).toEqual(['Alpha', 'Beta', 'Gamma']); expect(rows()[0]!.getAttribute('aria-selected')).toBe('true'); expect(rows()[0]!.querySelector('.ic')).toBeTruthy(); expect(document.querySelector('.slp-q')).toBeNull();
    fireEvent.click(rows()[2]!); expect(got).toEqual(['c']); expect(document.querySelector('.slp')).toBeNull(); expect(r.container.querySelector('.sl-t')!.textContent).toContain('Gamma');
    fireEvent.click(r.container.querySelector('.sl-t')!); expect(document.querySelector('.slp')).toBeTruthy(); fireEvent.pointerDown(document.body); expect(document.querySelector('.slp')).toBeNull();
    fireEvent.click(r.container.querySelector('.sl-t')!); act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); expect(document.querySelector('.slp')).toBeNull();
    const css = allCss(); expect(css).toMatch(/\.slo\{[^}]*height:40px/); expect(css).toMatch(/\.slp\.s-sm \.slo\{height:32px/); expect(css).toMatch(/\.slo\[aria-selected=true\]\{color:var\(--color-foreground-brand-strong\)\}/);
  });
  it('[SL-03] more than five options: a search field filters the list; five or fewer have none; no match says so', () => {
    fine(true); const r = render(<Host opts={many} />); fireEvent.click(r.container.querySelector('.sl-t')!);
    const q = document.querySelector('.slp-q input') as HTMLInputElement; expect(q).toBeTruthy(); expect(document.querySelectorAll('.slp .slo')).toHaveLength(6);
    fireEvent.change(q, { target: { value: 'se' } }); expect([...document.querySelectorAll('.slp .slo')].map((x) => x.textContent)).toEqual(['Semarang']);
    fireEvent.change(q, { target: { value: 'zzz' } }); expect(document.querySelectorAll('.slp .slo')).toHaveLength(0); expect(document.querySelector('.slp-e')).toBeTruthy();
    cleanup(); const five = render(<Host opts={[...many].slice(0, 5)} />); fireEvent.click(five.container.querySelector('.sl-t')!); expect(document.querySelector('.slp-q')).toBeNull();
  });
  it('[SL-04] keys: Down opens the list from the field, Down and Up move, Home and End jump, Enter chooses, the first letter jumps; the small size has rows of its own', () => {
    fine(true); const got: string[] = [], r = render(<Host opts={few} on={(v) => got.push(v)} size="sm" />), t = r.container.querySelector('.sl-t')!;
    fireEvent.keyDown(t, { key: 'ArrowDown' }); const rows = () => [...document.querySelectorAll<HTMLButtonElement>('.slp .slo')]; expect(rows()).toHaveLength(3); expect(document.querySelector('.slp.s-sm')).toBeTruthy();
    const list = document.querySelector('.slp') as HTMLElement; rows()[0]!.focus(); fireEvent.keyDown(list, { key: 'ArrowDown' }); expect(document.activeElement).toBe(rows()[1]); fireEvent.keyDown(list, { key: 'End' }); expect(document.activeElement).toBe(rows()[2]);
    fireEvent.keyDown(list, { key: 'Home' }); expect(document.activeElement).toBe(rows()[0]); fireEvent.keyDown(list, { key: 'g' }); expect(document.activeElement).toBe(rows()[2]);
    fireEvent.click(document.activeElement!); expect(got).toEqual(['c']);
  });
  it('[SL-05] only one list is open: opening another Select closes the first (a press on another field closes it, only its own field toggles it), and the focus stays on what was pressed', () => {
    fine(true); const r = render(<PrefsProvider><Select id="s1" aria="One" opts={[...few]} val="a" onChange={() => undefined} /><Select id="s2" aria="Two" opts={[...few]} val="a" onChange={() => undefined} /></PrefsProvider>);
    const [a, b] = [...r.container.querySelectorAll<HTMLElement>('button.sl-t')] as [HTMLElement, HTMLElement];
    fireEvent.click(a); expect(document.querySelectorAll('.slp')).toHaveLength(1);
    fireEvent.pointerDown(b); fireEvent.click(b); expect(document.querySelectorAll('.slp')).toHaveLength(1);   // the first closed, the second opened: never two lists
    expect(document.querySelectorAll('.slp')).toHaveLength(1);
    fireEvent.pointerDown(document.body); expect(document.querySelector('.slp')).toBeNull(); expect(document.activeElement).not.toBe(b);   // a press elsewhere does not pull the focus back to the field
  });
  it('[SL-05] the list follows its field when the page scrolls and goes away when the field leaves the screen', () => {
    fine(true); let top = 300; vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) { const t = this.classList.contains('sl-t') ? top : 0; return { x: 100, y: t, left: 100, top: t, right: 400, bottom: t + 44, width: 300, height: 44, toJSON: () => ({}) } as DOMRect; });
    const r = render(<Host opts={few} />); fireEvent.click(r.container.querySelector('.sl-t')!); const list = () => document.querySelector<HTMLElement>('.slp');
    expect(list()!.style.top).toBe('348px');   // under the field: its bottom (344) and 4px
    top = 200; act(() => { window.dispatchEvent(new Event('scroll')); }); expect(list()!.style.top).toBe('248px');
    top = -500; act(() => { window.dispatchEvent(new Event('scroll')); }); expect(list()).toBeNull();
  });
});

