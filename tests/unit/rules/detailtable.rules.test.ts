// Rule guards DT-20, DT-21, DT-22 (owner decisions 2026-11-26): the table of a detail page is three blocks, the stat cards scroll, and the activities are the timeline of the Engagement tab.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (f: string) => readFileSync(f, 'utf8');
describe('tables, stat cards and activity lists on a detail page', () => {
  it('[DT-20] the ListTable of the RM page and the holders of a product have no Card around the search row, the table and the pagination', () => {
    const rm = src('src/features/analytics/RmDetailPage.tsx');
    expect(rm).toMatch(/const list = \(title: string, table: ReactNode\) => <PlainSection title=\{title\} body=\{table\} \/>/);
    expect(rm).not.toMatch(/<Card[^>]*body=\{<ListTable/);
    const pd = src('src/features/products/ProductDetailView.tsx'), at = pd.indexOf('key="holders"');
    expect(at).toBeGreaterThan(0); expect(pd.slice(at, at + 160)).not.toContain('<Card');
  });
  it('[DT-21] the stat cards in the wide column of a detail page scroll sideways and are exactly 220px wide, at least 80px high', () => {
    const css = src('src/design-system/styles/10-customer-360-three-panels.css');
    expect(css).toContain('.c3m .stats{display:flex;gap:16px;overflow-x:auto;');
    expect(css).toContain('.c3m .stats>*{flex:0 0 220px;width:220px;min-height:80px}');
    expect(css).toContain('html[data-sg=one] .c3m .stats{gap:0}');
  });
  it('[DT-22] the activities of the RM page are the timeline of the Engagement tab: .tl, .ti, the dot with the channel icon, 10 at a time', () => {
    const rm = src('src/features/analytics/RmDetailPage.tsx'), en = src('src/features/customers/Cust360Tabs.tsx');
    for (const c of ['className="tl"', 'className="ti"', 'className="tdot"', 'className="tc"']) { expect(rm, c).toContain(c); expect(en, c).toContain(c); }
    expect(rm).toContain('useLoadMore(acts)'); expect(rm).toContain('actList.tail');
  });
  it('[DT-23] the toolbar of a table is one row in the wide column and folds into one More actions button when it is narrow', () => {
    const css = src('src/design-system/styles/10-customer-360-three-panels.css');
    expect(css).toContain('.c3m .tb{flex-wrap:nowrap}'); expect(css).toContain('.c3m .tb>.combo{min-width:0}');
    expect(src('src/features/shared/useToolbarMore.tsx')).toContain('export const TB_MORE_LIMIT = 760;');
    for (const f of ['src/features/shared/ListTable.tsx', 'src/features/customers/Cust360Tx.tsx']) { const s = src(f); expect(s, f).toContain('useToolbarMore()'); expect(s, f).toContain("label={mo.narrow ? '' : t('tbl.adv')}"); expect(s, f).toContain('mo.narrow'); }
    expect(src('src/features/customers/Cust360Tx.tsx')).toContain("aria={t('tbl.more')}");   // Advanced filter stays (icon only); Export and Show / hide columns are in the menu
  });
  it('[DT-24] a detail page starts at 5 rows a page and loads 5 more at a time', () => {
    expect(src('src/domain/cust360Tabs.ts')).toMatch(/initialTx = .*page: 1, rpp: 5,/);
    expect(src('src/features/shared/useLoadMore.tsx')).toContain('export const LOAD_STEP = 5;');
    expect((src('src/features/analytics/RmDetailPage.tsx').match(/rpp=\{5\}/g) ?? []).length).toBe(2);
    expect(src('src/features/products/ProductDetailPage.tsx')).toContain('rpp: 5');
  });
  it('[DT-25] the Opportunity detail uses the stat cards and ListTable of Customer 360 and its EngagementTab', () => {
    const s = src('src/features/opportunities/OppDetailView.tsx');
    expect(s).toContain('<StatCards slot="statDetail"'); expect((s.match(/<ListTable /g) ?? []).length).toBe(2);
    expect(s).toContain('<EngagementTab x={enX}'); expect(s).not.toMatch(/<Card title="" flush body=\{tab === 'tx'/);
  });
  it('[AN-02] the Analytics Advanced filter drawer: Fld period, the box of the compared periods, the group Filters, the filters as Fld', () => {
    const s = src('src/features/analytics/AnFilterDrawer.tsx');
    expect(s).toContain('size="sm"'); expect(s).toContain('<div className="pv box">'); expect(s).toContain("t('an.cmp')"); expect(s).toContain("<GroupTitle text={t('an.filters')} />");
    expect((s.match(/<Fld /g) ?? []).length).toBe(2);   // the period and the fs() helper for the six filters
  });
  it('[DT-14] the View result drawer is size xl', () => {
    expect(src('src/features/rules/RulesDrawers.tsx')).toContain('size="xl" layer="l2" id="srresdrawer"');
  });
});
