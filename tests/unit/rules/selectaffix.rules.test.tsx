// Rule guard FM-16 (owner request 2026-11-14, DS 2.93): the Select has the variant with `pre` and `suf`, a short text inside the field before and after the value, like the text field; the Pagination uses it for the rows per page.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Select } from '../../../src/design-system/components/Controls';
import { Pagination } from '../../../src/design-system/components/Pagination';

const fine = (on: boolean) => { (window as unknown as { matchMedia: unknown }).matchMedia = on ? (q: string) => ({ matches: true, media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) : undefined; };
afterEach(() => { cleanup(); fine(false); });
const opts = [[5, '5'], [10, '10'], [25, '25']] as const;

describe('Select with pre and suf (FM-16)', () => {
  it('[FM-16] the field shows the pre and the suf (aria-hidden) around the value; the native select and the touch select read each option with them, the list under the field shows only the value (FM-16, owner decision 2026-11-15)', () => {
    fine(true);
    const { container } = render(<PrefsProvider><Select aria="Rows" opts={opts} val={10} pre="Show" suf="/page" /></PrefsProvider>);
    const t = container.querySelector('.sl-t')!;
    expect([...t.children].map((c) => c.className)).toEqual(['pre', 'sl-v', 'suf']); expect(t.querySelector('.sl-v')!.textContent).toBe('10');
    expect(t.querySelector('.pre')!.textContent).toBe('Show'); expect(t.querySelector('.suf')!.textContent).toBe('/page'); expect(t.querySelectorAll('[aria-hidden="true"]').length).toBe(2);
    expect([...container.querySelectorAll('select.sl-n option')].map((o) => o.textContent)).toEqual(['Show 5 /page', 'Show 10 /page', 'Show 25 /page']);
    fireEvent.click(t); expect([...document.querySelectorAll('.slp .slo > span:first-child')].map((o) => o.textContent)).toEqual(['5', '10', '25']);
    cleanup(); fine(false);
    const n = render(<PrefsProvider><Select aria="Rows" opts={opts} val={10} suf="/page" /></PrefsProvider>).container;
    expect([...n.querySelectorAll('select option')].map((o) => o.textContent)).toEqual(['5 /page', '10 /page', '25 /page']);
  });
  it('[FM-16] without pre and suf the Select is the same as before; the CSS draws them like the text field (a divider on the inner side)', () => {
    fine(true);
    const { container } = render(<PrefsProvider><Select aria="Rows" opts={opts} val={10} /></PrefsProvider>);
    expect([...container.querySelector('.sl-t')!.children].map((c) => c.className)).toEqual(['sl-v']);
    const css = readFileSync('src/design-system/styles/45-form-kit.css', 'utf8');
    expect(css).toMatch(/\.sl-t \.pre\{[^}]*border-right:1px solid/); expect(css).toMatch(/\.sl-t \.suf\{[^}]*border-left:1px solid/);
  });
  it('[FM-16] the rows per page of the Pagination is that Select with the suffix /page', () => {
    fine(true);
    const { container } = render(<PrefsProvider><Pagination total={100} start={10} shown={10} pages={10} page={2} rpp={10} size="md" /></PrefsProvider>);
    const t = container.querySelector('.pgn .sl-t')!; expect(t.querySelector('.sl-v')!.textContent).toBe('10'); expect(t.querySelector('.suf')!.textContent).toBe('/page');
  });
});
