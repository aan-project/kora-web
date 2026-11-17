// Rule guard TB-29 (owner decision 2026-11-15, DS 2.110.0), the CSS part: the variant of the tabs follows where they sit: outside a card underline, inside a card (and in a drawer) segmented. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/design-system/styles/10-customer-360-three-panels.css', 'utf8');
describe('Tab variant by place (TB-29)', () => {
  it('[TB-29] the segmented look is for a tab strip inside a card (not the documentation card .dss), the variant seg and a drawer; the tab bar of a detail page (.c3tabs) is not in the list', () => {
    const track = css.split('\n').find((l) => l.startsWith('.card:not(.dss) .tabs,'))!;
    expect(track).toBeTruthy(); expect(track).toContain('.tabs.t-seg'); expect(track).toContain('.drawer .tabs'); expect(track).not.toContain('.c3tabs');
    expect(css).toContain('.card:not(.dss) .tabs .tab[aria-selected=true],.tabs.t-seg .tab[aria-selected=true],.drawer .tabs .tab[aria-selected=true]{');
    expect(css.split('\n').some((l) => /^\.c3tabs \.tabs,/.test(l))).toBe(false);
  });
  it('[TB-29] the segmented tabs of the entity panel keep 16px of margin at the sides: they do not reach the lines of the card (owner request 2026-11-15)', () => {
    expect(css).toContain('.c3lt .tabs{margin:0 16px;padding:0 12px;overflow:visible}');
  });
  it('[TB-29] the tab bar of a detail page (Customer 360, Opportunity detail, Signal rule detail) is the segmented variant, outside a card (owner decision 2026-11-17)', () => {
    for (const f of ['src/features/customers/Cust360View.tsx', 'src/features/opportunities/OppDetailView.tsx', 'src/features/rules/RuleDetailView.tsx']) expect(readFileSync(f, 'utf8')).toMatch(/<div className="c3tabs[^"]*"><Tabs [^>]*variant="seg"/);
  });
  it('[TB-29] My log has no segmented variant on its tabs (they sit above the card)', () => {
    expect(readFileSync('src/features/log/LogViews.tsx', 'utf8')).not.toMatch(/variant="seg"/);
  });
});
