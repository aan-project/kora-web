// Rule guard CD-24 (owner decision 2026-11-14, DS 2.101): the label of the action of a Tooltip is white on the dark bubble, also inside a table. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/design-system/styles/55-tooltip.css', 'utf8');
describe('Tooltip action label (CD-24)', () => {
  it('[CD-24] .tt a.tt-link (and its hover) is white, with a specificity that beats `.tw a:not(.btn)`', () => {
    expect(css).toMatch(/\.tt a\.tt-link,\.tt a\.tt-link:hover\{color:var\(--color-text-white\)\}/);
    expect(css).toMatch(/\.tt-link\{[^}]*color:var\(--color-text-white\)/);
  });
});
