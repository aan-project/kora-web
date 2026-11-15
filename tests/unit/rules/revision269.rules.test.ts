// Rule guards of DS 2.69 (owner revision 2026-11-11): padding 16px in cards (CD-22), no bare `.pct` (CD-23), the monitoring table of Signal rules is the table of the List pattern (TB-24).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allCss } from './helpers';

const css = allCss();
describe('DS 2.69', () => {
  it('[CD-22] the content of a card has 16px padding: the panels of the detail pages and the large stat and KPI cards', () => {
    for (const re of [/\.c3id\{[^}]*padding:28px 16px 16px/, /\.c3qa\{[^}]*padding:0 16px 16px/, /\.cpanel>\.dl-grid\{padding:16px\}/, /\.c3s\{[^}]*padding:16px;/, /\.c3src\{[^}]*padding:16px;/, /\.odh\{[^}]*padding:16px\}/, /\.odf\{[^}]*padding:16px;/, /\.odnx\{[^}]*padding:12px 16px;/, /\.rxp\{[^}]*padding:16px;/, /\.dss \.cb\{padding:16px/, /\.kpi\.s-lg\{padding:16px\}/])
      expect(css, String(re)).toMatch(re);
    expect(css).not.toMatch(/\.c3(id|qa|fl|s|src)\{(?:[^}]*;)?padding:[^;}]*20px/);
  });
  it('[CD-23] no stylesheet defines a bare `.pct`; the progress ring of the Marketing Home keeps its grid', () => {
    expect(css).not.toMatch(/(^|[},\s])\.pct\s*\{/);
    expect(css).toMatch(/\.hp-sc\{[^}]*display:grid/);
  });
  it('[TB-24] the monitoring table of Signal rules is a ListTable (toolbar, frozen first and action column, Pagination)', () => {
    const s = readFileSync('src/features/rules/RulesListView.tsx', 'utf8');
    expect(s).toContain('<ListTable id="srmon"'); expect(s).not.toMatch(/function RulesMonitor[\s\S]*<Table/);
  });
});
