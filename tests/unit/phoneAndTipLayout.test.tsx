// v1.65: the phone field (country button + number input) and the Tooltip trigger keep a sane size.
// jsdom has no layout, so the structure is rendered and the stylesheet rules that decide the width are asserted.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { Accordion } from '../../src/design-system/components/Accordion';
import { Input } from '../../src/design-system/components/Field';
import { InfoTooltip } from '../../src/design-system/components/Hints';
import { PhoneInput } from '../../src/design-system/components/Phone';

afterEach(cleanup);
const css = (f: string) => readFileSync(`src/design-system/styles/${f}`, 'utf8');
const rule = (src: string, sel: string) => { const i = src.indexOf(sel + '{'); return i < 0 ? '' : src.slice(i, src.indexOf('}', i) + 1); };

describe('phone field', () => {
  it('renders the country button and the number input side by side, and the input accepts typing', async () => {
    const { container } = render(<PrefsProvider><PhoneInput id="ph" label="Mobile number" /></PrefsProvider>);
    const box = container.querySelector('.inp.tel')!, btn = box.querySelector('button.ccb')!, input = box.querySelector('input')!;
    expect(btn.parentElement).toBe(box); expect(input.parentElement).toBe(box);
    expect(btn.querySelector('.ccn')!.textContent).toBe('+62'); expect(input.type).toBe('tel');
    await userEvent.setup().type(input, '81234'); expect(input.value.replace(/\D/g, '')).toBe('81234');
  });
  it('the country button is content-sized and the input takes the rest (flex 1, min-width 0)', () => {
    const f = css('45-form-kit.css');
    expect(f).toContain('.inp.tel .ccb{align-self:center;height:calc(100% - 8px);flex:none;width:auto}');
    expect(f).toContain('.inp.tel>input{flex:1 1 0;min-width:0}');
  });
  it('the collapse-card toggle rules are scoped to .acc-h>.acc-b so they cannot stretch the phone country button', () => {
    const l = css('52-login.css');
    expect(l).not.toMatch(/(^|\n)\.ccb[{:\s\[]/); expect(l).toContain('.acc-h>.acc-b{display:flex;');
    expect(l).not.toMatch(/(^|[^>])\.ccb \.ic\{margin-left:auto/);
    // and the collapse card still renders its toggle inside .acc-h
    const { container } = render(<PrefsProvider><Accordion title="T" id="cc1">x</Accordion></PrefsProvider>);
    expect(container.querySelector('.acc-h > button.acc-b')).toBeTruthy();
  });
  it('opening the country list and choosing another country changes the dial code', () => {
    const { container } = render(<PrefsProvider><PhoneInput id="ph" label="Mobile number" /></PrefsProvider>);
    fireEvent.click(container.querySelector('button.ccb')!);
    const opt = Array.from(document.querySelectorAll('.fpop [role="option"], .fpop button')).find((e) => /\+60/.test(e.textContent ?? ''));
    expect(opt).toBeTruthy(); fireEvent.click(opt!);
    expect(container.querySelector('.ccn')!.textContent).toBe('+60');
  });
});

describe('tooltip trigger size', () => {
  it('the info trigger holds one real icon ligature, never a long text', () => {
    render(<PrefsProvider><InfoTooltip text="Why" /></PrefsProvider>);
    const ic = screen.getByRole('button', { name: 'More information' }).querySelector('.ic')!;
    expect(ic.textContent).toMatch(/^[a-z]{1,12}$/); expect(ic.textContent).not.toContain('_outline');
  });
  it('the trigger is a fixed 16px icon box that cannot stretch (width 16, overflow hidden, no flex growth)', () => {
    const t = css('55-tooltip.css');
    const ic = rule(t, '.tt-trigger .ic'); expect(ic).toContain('font-size:16px'); expect(ic).toContain('width:16px'); expect(ic).toContain('height:16px'); expect(ic).toContain('overflow:hidden');
    expect(t).toContain('.tt-trigger{flex:none;max-width:24px}');
  });
  it('inside a Form field label it stays inline next to the label text', () => {
    const { container } = render(<PrefsProvider><Input id="n" label="Customer name" hint="Legal name" /></PrefsProvider>);
    const lab = container.querySelector('label')!;
    expect(lab.textContent).toContain('Customer name'); expect(lab.querySelector('.tt-wrap .tt-trigger')).toBeTruthy();
  });
});
