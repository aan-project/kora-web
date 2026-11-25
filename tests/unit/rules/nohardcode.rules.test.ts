// [TK-01] No colour or shadow is written in a style: the stylesheets and the components use the tokens. [DK-33] The template of a detail page by what it shows.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';

const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
describe('[TK-01] no hardcoded colour or shadow in the styles', () => {
  it('no hex, rgb(), rgba() or hsl() in a stylesheet of the design system (comments are ignored)', () => {
    const bad: string[] = [];
    for (const f of readdirSync('src/design-system/styles').filter((x) => x.endsWith('.css'))) {
      const m = strip(readFileSync('src/design-system/styles/' + f, 'utf8')).match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/g);
      if (m) bad.push(f + ': ' + m.join(' '));
    }
    expect(bad).toEqual([]);
  });
  it('a shadow is a size and a mix of the shadow token', () => {
    const all = readdirSync('src/design-system/styles').filter((x) => x.endsWith('.css')).map((f) => strip(readFileSync('src/design-system/styles/' + f, 'utf8'))).join('\n');
    for (const m of all.matchAll(/box-shadow:([^;}]*)/g)) { const v = m[1]!; if (!/^(none|0 0 0 \d+px|inset)/.test(v.trim()) && /\d+px/.test(v)) expect(v, v).toMatch(/var\(--/); }
  });
  it('the components write no hex colour in a style, and the text on a chart segment comes from the tokens', () => {
    expect(readFileSync('src/features/products/charts.ts', 'utf8')).not.toMatch(/'#[0-9a-fA-F]{6}'/);
  });
});
describe('[DK-33] the template of a detail page by what it shows', () => {
  const src = (f: string) => readFileSync('src/features/' + f, 'utf8');
  it('a person or a profile uses the layout of Customer 360 (three panels with an entity panel)', () => {
    expect(src('customers/Cust360View.tsx')).toContain('className="c3"'); expect(src('analytics/RmDetailPage.tsx')).toContain('<DetailLayout panel={panel} third={third}>');
  });
  it('a complex product with very detailed information uses the layout of the product detail (Key information left, tabs, cards right)', () => {
    expect(src('products/ProductDetailView.tsx')).toMatch(/<DetailLayout panel=\{<aside className="c3l"[^]*third=/);
  });
  it('any other record uses the layout of the Signal rule detail (the wide column and a narrow column on the right)', () => {
    expect(src('rules/RuleDetailView.tsx')).toContain('<DetailLayout side="right"');
  });
});
