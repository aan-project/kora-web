// Rule guard WG-03 (owner request 2026-11-14; named HighlightText and a category of its own by the owner 2026-11-15, DS 2.102): the HighlightText, a small text and a highlighted text, left or right, either above the other, three sizes. Do not weaken a test to make it pass.
import { cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { HighlightText } from '../../../src/design-system/components/HighlightText';

afterEach(cleanup);
const css = readFileSync('src/design-system/styles/70-highlight-text.css', 'utf8');
describe('HighlightText (WG-03, HT-01)', () => {
  it('[WG-03] label then value in the DOM; align right, value first and the size are classes', () => {
    const { container } = render(<><HighlightText label="Amount" value="Rp 1" /><HighlightText label="A" value="B" align="right" valueFirst size="lg" /></>);
    const [a, b] = Array.from(container.querySelectorAll('.hlt')) as HTMLElement[];
    expect(a!.className).toBe('hlt hlt-md'); expect(Array.from(a!.children).map((e) => e.className)).toEqual(['hlt-l', 'hlt-v']);
    expect(b!.className).toBe('hlt hlt-lg hlt-r hlt-vf');
  });
  it('[WG-03] the look is the one of a widget: small text secondary, highlight bold and primary; sm and lg change the sizes; the value-first order is a reverse column', () => {
    expect(css).toMatch(/\.hlt-l\{font-size:var\(--fs-sm\);line-height:var\(--lh-sm\);color:var\(--color-text-secondary\)\}/);
    expect(css).toMatch(/\.hlt-v\{font-size:var\(--fs-h-md\);font-weight:calc\(700 \+ var\(--fw-shift,0\)\);line-height:var\(--lh-h-md\);color:var\(--color-text-primary\)\}/);
    expect(css).toMatch(/\.hlt-sm \.hlt-v\{font-size:var\(--fs-lg\)/); expect(css).toMatch(/\.hlt-lg \.hlt-v\{font-size:var\(--fs-h-lg\)/);
    expect(css).toMatch(/\.hlt-r\{align-items:flex-end;text-align:right\}\.hlt-vf\{flex-direction:column-reverse\}/);
  });
  it('[WG-03] the old xrk and xrv classes are gone', () => { expect(readFileSync('src/design-system/styles/66-execution-request.css', 'utf8')).not.toMatch(/\.xrk|\.xrv/); });
});
describe('HighlightText page (HT-01)', () => {
  it('[HT-01] the Design page has a page of its own for it and the widgets file no longer holds its code', async () => {
    const { dsPage } = await import('../../../src/features/design/dsPages');
    expect(dsPage('highlight-text')?.grp).toBe('comp');
    expect(readFileSync('src/design-system/components/Widgets.tsx', 'utf8')).not.toMatch(/HighlightText|Statistic/);
    expect(readFileSync('src/design-system/styles/42-widgets.css', 'utf8')).not.toMatch(/\.hlt|\.stt/);
  });
});
