// Rule guards DT-17, DT-18 and CD-29 (owner 2026-11-18): the detail page of a person or an organisation has the layout of Customer 360, the detail page of a product has the layout of the Product detail,
// and a finding or a filter note that sits on a page outside a card is an Alert, not a plain grey line.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(p, 'utf8');
describe('Detail pages of an entity and of a product (DT-17, DT-18)', () => {
  it('[DT-17] Customer 360 is the layout of a person or an organisation: the entity panel on the left, the tabs in the centre, the summary card on the right', () => {
    const v = src('src/features/customers/Cust360View.tsx');
    expect(v).toContain('<div className="c3">'); expect(v.indexOf('<CustPanel')).toBeLessThan(v.indexOf('<section className="c3m">')); expect(v.indexOf('<section className="c3m">')).toBeLessThan(v.indexOf('<C3Right'));
    expect(src('src/features/design/PatternSections.tsx')).toContain('(rule DT-17)');
  });
  it('[DT-18] the Product detail is the layout of a product: DetailLayout in three columns (PD-16, owner 2026-11-23): Key information on the left, the head and the tabs in the middle, Availability, Documents and Disclaimers on the right', () => {
    const v = src('src/features/products/ProductDetailView.tsx');
    expect(v).toContain('<DetailLayout wide panel={<aside className="c3l" aria-label={t(\'pd.ki.t\')}>{key}</aside>} third={<div className="odside">{avc}{docs}<Disclaimers'); expect(src('src/features/design/PatternSections.tsx')).toContain('(rule DT-18)');
  });
  it('[CD-29] the insight under the tabs of the Customer 360 Overview and the note of the quick filter of the Opportunities list are Alerts, not plain lines', () => {
    const o = src('src/features/customers/Cust360Tabs.tsx'); expect(o).toContain("<Alert intent={intent === 'danger' ? 'danger' : 'info'} text={txt + (rel ? ' ' + rel : '')}"); expect(o).not.toContain('<p className="mut">{txt}</p>');
    const l = src('src/features/opportunities/OppListView.tsx'); expect(l).toContain("<Alert intent=\"info\" text={t('pm.sf.' + O.sf)} extra={<Button label={t('tbl.clearF')}"); expect(l).not.toMatch(/<p className="mut">\{t\('pm\.sf\./);
  });
});
