// [CD-32] The title of a card in a tab of a detail page is outside the card: a PlainSection (`.sect > .secth`) with a headerless card under it.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync('src/features/' + f + '.tsx', 'utf8');
describe('[CD-32] the title of a card of a tab is above the card', () => {
  it('the tab bodies of Customer 360, Opportunity detail, rule detail, product detail, RM detail and report detail use PlainSection with a headerless Card', () => {
    for (const f of ['customers/Cust360Tabs', 'opportunities/OppDetailParts', 'rules/RuleDetailView', 'products/ProductDetailView', 'analytics/RmDetailPage', 'log/LogList']) {
      const s = src(f); expect(s, f).toMatch(/<PlainSection[^>]*title=/); expect(s, f).toContain('<Card title=""');
    }
  });
  it('the cards of the panels and of the lists keep their title inside', () => {
    expect(src('customers/Cust360Parts')).not.toContain('PlainSection'); expect(src('rules/RulesListView')).not.toContain('PlainSection title=');
  });
});
