// Rule guard FM-18 (owner request 2026-11-15, DS 2.111.0): the colour field, the variant `Input format="color"`: the pound sign is optional and added by itself, the swatch shows a valid colour. Do not weaken a test to make it pass.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Input } from '../../../src/design-system/components/Field';
import { colorInput } from '../../../src/domain/forms/formatters';

afterEach(cleanup);
const field = (props: Partial<React.ComponentProps<typeof Input>> = {}) => render(<PrefsProvider><Input id="c" format="color" label="Primary colour" req {...props} /></PrefsProvider>).container;
const type = (c: HTMLElement, v: string) => fireEvent.change(c.querySelector('input')!, { target: { value: v } });

describe('Colour field (FM-18)', () => {
  it('[FM-18] with or without the pound sign the value starts with it; what is not a hex digit is dropped; six digits at most', () => {
    expect(colorInput('007bff')).toBe('#007bff'); expect(colorInput('#007bff')).toBe('#007bff'); expect(colorInput(' 007BFF ')).toBe('#007BFF');
    expect(colorInput('#')).toBe(''); expect(colorInput('')).toBe(''); expect(colorInput('zz12')).toBe('#12'); expect(colorInput('#12g45z')).toBe('#1245'); expect(colorInput('0123456789')).toBe('#012345');
  });
  it('[FM-18] typing without the pound sign shows it and calls onChange with it; the swatch takes the colour of a valid value only', () => {
    const on = vi.fn(), c = field({ val: '', onChange: on }), sw = () => c.querySelector('.csw') as HTMLElement;
    type(c, '12'); expect((c.querySelector('input') as HTMLInputElement).value).toBe('#12'); expect(on).toHaveBeenLastCalledWith('#12'); expect(sw().style.background).toBe('');
    type(c, '007bff'); expect((c.querySelector('input') as HTMLInputElement).value).toBe('#007bff'); expect(on).toHaveBeenLastCalledWith('#007bff'); expect(sw().style.background).toMatch(/rgb\(0, 123, 255\)|#007bff/i);
    type(c, '#7e57c2'); expect((c.querySelector('input') as HTMLInputElement).value).toBe('#7e57c2');
  });
  it('[FM-18] a value from outside is shown as it comes, also an invalid one; the swatch is a labelled button (FM-19) and, without the picker, hidden from assistive technology', () => {
    const c = field({ val: '#12G45Z' }); expect((c.querySelector('input') as HTMLInputElement).value).toBe('#12G45Z');
    const sw = c.querySelector('.csw') as HTMLElement; expect(sw.tagName).toBe('BUTTON'); expect(sw.getAttribute('aria-label')).toBeTruthy(); expect(sw.hasAttribute('data-sw')).toBe(true); expect(sw.style.background).toBe('');
    const p = field({ val: '#12G45Z', picker: false }), ps = p.querySelector('.csw') as HTMLElement; expect(ps.tagName).toBe('SPAN'); expect(ps.getAttribute('aria-hidden')).toBe('true');
  });
  it('[FM-18] the swatch is a class of the design system (20px, radius 4px, subtle border) and the Branding page uses the variant for both colours', () => {
    expect(readFileSync('src/design-system/styles/45-form-kit.css', 'utf8')).toContain('.csw{flex:none;box-sizing:border-box;width:20px;height:20px;padding:0;border-radius:4px;border:1px solid var(--color-border-neutral-default);background:transparent}');
    const b = readFileSync('src/features/admin/BrandingView.tsx', 'utf8'); expect(b.match(/format="color"/g)?.length).toBe(2); expect(b).not.toContain('const Sw =');
  });
});
