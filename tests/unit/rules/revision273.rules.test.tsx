// Rule guards of DS 2.73 (owner revision 2026-11-12): component fixes (CP-01..CP-07) and the pages (DK-23, IR-13).
import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SegmentedControl } from '../../../src/design-system/components/SegmentedControl';
import { createSeed } from '../../../src/domain/data';
import { DetectionView } from '../../../src/features/admin/RulesCfgView';
import { allCss } from './helpers';

afterEach(cleanup);
const css = allCss(), rd = (p: string) => readFileSync(p, 'utf8');

describe('DS 2.73', () => {
  it('[CP-01] SegmentedControl has the size sm for the header of a card, the thumb is as wide as one option, and the chart switches of the product detail are sm', () => {
    const a = render(<PrefsProvider><SegmentedControl id="t1" size="sm" items={[['a', 'A'], ['b', 'B']]} val="a" /></PrefsProvider>); expect(a.container.querySelector('.sgc.s-sm')).toBeTruthy(); a.unmount();
    const b = render(<PrefsProvider><SegmentedControl id="t2" items={[['a', 'A'], ['b', 'B']]} val="a" /></PrefsProvider>); expect(b.container.querySelector('.sgc.s-sm')).toBeNull();
    expect(css).toMatch(/\.sgc-th\{top:4px;bottom:4px;left:4px;width:calc\(\(100% - 8px\)\/var\(--seg-n\)\)/); expect(css).toMatch(/\.sgc\.s-sm \.sgc-o\{padding:4px 12px;font-size:var\(--fs-xs\)\}/);
    const v = rd('src/features/products/ProductDetailView.tsx'); expect(v).toContain('<SegmentedControl size="sm" id="pd-ptype"'); expect(v).toContain('<SegmentedControl size="sm" id="pd-rtype"');
  });
  it('[CP-02] Wizard fills its container and keeps one line per label; the variant icon has a gap above its bar and a soft error tile', () => {
    expect(css).toMatch(/\.wz\{width:100%;/); expect(css).toMatch(/\.wz-icon \.wz-l,[^{]*\{[^}]*white-space:nowrap/); expect(css).toMatch(/\.wz-icon \.wz-b\{align-items:flex-start;text-align:left;gap:8px\}/);
    expect(css).toMatch(/\.wz-icon \.wz-s\.err \.wz-ico\{background:var\(--color-surface-danger-subtle-1\)/); expect(css).toMatch(/\.wz-icon \.wz-bar\{width:100%;height:8px;border-radius:4px\}/);
  });
  it('[CP-03] the icon of an Alert is centred: its line height is its height', () => {
    expect(css).toMatch(/\.al>\.ic\{[^}]*width:20px;height:20px;line-height:20px/); expect(css).toMatch(/\.al\.al-sm>\.ic,\.drawer \.al>\.ic\{[^}]*line-height:16px/);
  });
  it('[CP-04] the colour of a state icon is for the icon of the state only, in a round tile; a badge in a collapse header keeps its icon colour', () => {
    expect(css).toMatch(/\.state>\.ic\{width:56px;height:56px;border-radius:50%/); expect(css).toMatch(/\.state\.err>\.ic\{--st-tile:var\(--color-surface-danger-subtle-1\)/);   // the tile colour is --st-tile since 2.116.0 (CD-27: only the glyph bounces, the round tile is the ::before) expect(css).not.toMatch(/\.state \.ic\{/);
    expect(css).toMatch(/\.ccb>\.ic\{font-size:16px/); expect(css).not.toMatch(/\.ccb \.ic\{/);
  });
  it('[CP-05] a chart is redrawn when its container changes width after it was drawn', () => {
    const s = rd('src/design-system/adapters/ApexChart.tsx'); expect(s).toMatch(/Math\.abs\(w - lastW\) > 1/); expect(s).toContain("window.dispatchEvent(new Event('resize'))");
  });
  it('[CP-06] Default mode of Branding is a Select', () => {
    const s = rd('src/features/admin/BrandingView.tsx'); expect(s).toMatch(/<Select opts=\{\[\['light', t\('prefs\.light'\)\], \['dark', t\('prefs\.dark'\)\]\]\} val=\{A\.dmode\}/); expect(s).not.toContain('<div className="seg">{([\'light\', \'dark\']');
  });
  it('[CP-07] the Design page shows the four states side by side and the long name demo has a neutral link', () => {
    expect(rd('src/features/design/PatternSections.tsx')).toContain('className="dsstates"'); expect(css).toMatch(/\.dsstates\{display:grid;grid-template-columns:repeat\(2,/);
    expect(rd('src/features/design/ListSections.tsx')).toContain('<a href="#/design" className="btn b-link i-neutral s-md"');
  });
  it('[DK-23] the Opportunity detection page is the List pattern and three long pages have a jump rail', () => {
    const { container } = render(<PrefsProvider><DetectionView opps={createSeed().OPPS} /></PrefsProvider>);
    expect(container.querySelectorAll('.stats .stat')).toHaveLength(4); expect(container.querySelector('.card-bare table#ktbl-detection')).toBeTruthy(); expect(container.querySelector('.tb .combo')).toBeTruthy();
    for (const [f, k] of [['src/features/admin/RulesCfgView.tsx', 'k="lgp"'], ['src/features/integration/IntegrationView.tsx', 'k="di"'], ['src/features/integration/ExternalView.tsx', 'k="xs"']] as const) expect(rd(f), f).toContain('<AnchorNav ' + k);
  });
  it('[IR-13] the Re-export button of the exported problem reports is in the toolbar, not under the table', () => {
    const s = rd('src/features/issues/IssuesPage.tsx'); expect(s).toMatch(/tools=\{tab === 'exported' \? <Button label=\{t\('ir\.a\.again'\)\}/); expect(s).not.toMatch(/<div><Button label=\{t\('ir\.a\.again'\)\}/);
    expect(rd('src/features/shared/ListTable.tsx')).toMatch(/<span className="sp"><\/span>\s*\{tools\}/);
  });
});
