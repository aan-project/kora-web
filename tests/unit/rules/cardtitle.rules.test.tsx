// [CD-33] The title of a card in a tab of a detail page is inside the card (its header), not above it (CD-32 is replaced).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const src = (f: string) => readFileSync('src/features/' + f + '.tsx', 'utf8');
describe('[CD-33] the title of a card of a tab is in the header of the card', () => {
  it('the tab bodies of Customer 360, Opportunity detail, rule detail and report detail have no headerless Card under a PlainSection title', () => {
    for (const f of ['customers/Cust360Tabs', 'opportunities/OppDetailParts', 'rules/RuleDetailView', 'products/ProductDetailView', 'analytics/RmDetailPage', 'log/LogList', 'rules/PerfCard']) {
      expect(src(f), f).not.toContain('<Card title=""');
    }
  });
  it('the cards of the panels and of the lists keep their title inside', () => {
    expect(src('customers/Cust360Parts')).not.toContain('PlainSection'); expect(src('rules/RulesListView')).not.toContain('PlainSection title=');
  });
});
