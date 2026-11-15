// Rule guard FM-19 (owner request 2026-11-15, DS 2.112.0): the color picker that opens under the swatch of the color field. Do not weaken a test to make it pass.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Input } from '../../../src/design-system/components/Field';
import { hexToHsv, hsvToHex, toHex } from '../../../src/domain/forms/color';

afterEach(() => { cleanup(); localStorage.clear(); });
const field = (props: Partial<React.ComponentProps<typeof Input>> = {}) => render(<PrefsProvider><Input id="c" format="color" label="Primary color" req val="#007bff" {...props} /></PrefsProvider>);
const open = (r: ReturnType<typeof field>) => { fireEvent.click(r.container.querySelector('button.csw')!); return document.querySelector('.cpk') ?? r.container.querySelector('.cpk'); };

describe('Color picker (FM-19)', () => {
  it('[FM-19] the maths: hex to hue, saturation and brightness and back; the browser color forms give a hex', () => {
    expect(hexToHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 }); expect(hexToHsv('#00ff00')!.h).toBe(120); expect(hexToHsv('#000000')).toEqual({ h: 0, s: 0, v: 0 }); expect(hexToHsv('#12')).toBeNull();
    for (const h of ['#007bff', '#7e57c2', '#ffffff', '#123456']) expect(hsvToHex(hexToHsv(h)!)).toBe(h);
    expect(toHex('rgb(0, 123, 255)')).toBe('#007bff'); expect(toHex('#ABC')).toBe('#aabbcc'); expect(toHex('nope')).toBe('');
  });
  it('[FM-19] the swatch is a button that opens the picker with a square, a hue slider, the hex field and nothing else (no saved colors, no Add); the swatch of a disabled field does not open it', () => {
    const r = field(), pop = open(r)!; expect(pop).toBeTruthy(); expect(pop.getAttribute('role')).toBe('dialog');
    expect(pop.querySelector('.cpk-sv[role="slider"]')).toBeTruthy(); expect(pop.querySelector('.cpk-hue[role="slider"]')).toBeTruthy(); expect((pop.querySelector('input') as HTMLInputElement).value).toBe('#007bff');
    expect(pop.querySelector('.cpk-c, .cpk-s, .cpk-l')).toBeNull(); expect(pop.textContent).not.toMatch(/Saved|Add/); expect(r.container.querySelector('button.csw')!.getAttribute('aria-expanded')).toBe('true');
    cleanup(); const d = field({ dis: true }); expect((d.container.querySelector('button.csw') as HTMLButtonElement).disabled).toBe(true);
  });
  it('[FM-19] the arrow keys move the handles: the hue by 1 degree (10 with Shift), saturation and brightness by 1% (10 with Shift); the value of the field follows', () => {
    const on = vi.fn(), r = field({ val: '#ff0000', onChange: on }), pop = open(r)!, hue = pop.querySelector('.cpk-hue')!, sv = pop.querySelector('.cpk-sv')!;
    fireEvent.keyDown(hue, { key: 'ArrowRight', shiftKey: true }); expect(hexToHsv(on.mock.lastCall![0] as string)!.h).toBeCloseTo(10, 0);
    fireEvent.keyDown(sv, { key: 'ArrowLeft', shiftKey: true }); expect(hexToHsv(on.mock.lastCall![0] as string)!.s).toBeCloseTo(0.9, 1);
    fireEvent.keyDown(sv, { key: 'ArrowDown' }); expect(hexToHsv(on.mock.lastCall![0] as string)!.v).toBeCloseTo(0.99, 1);
  });
  it('[FM-19] the hex field of the picker takes the color with or without the pound sign and has no picker of its own', () => {
    const on = vi.fn(), r = field({ val: '#007bff', onChange: on }), pop = open(r)!, inp = pop.querySelector('input') as HTMLInputElement;
    expect(pop.querySelector('button.csw')).toBeNull(); fireEvent.change(inp, { target: { value: '7e57c2' } }); expect(on).toHaveBeenLastCalledWith('#7e57c2');
  });
  it('[FM-20] the picker has no alpha slider, no tabs (Gradient, Image), no format select and no saved colors; any tabs added later follow TB-29', () => {
    const pop = open(field())!;
    expect(pop.querySelector('[role="tab"], [role="tablist"], select, [role="combobox"], [aria-label*="lpha" i]')).toBeNull();
    expect(pop.querySelectorAll('[role="slider"]').length).toBe(2); expect(pop.textContent).not.toMatch(/Alpha|Gradient|Image|Saved|Add/);
  });
});
