// Rule guards: page layouts of the detail pages, reports and the mobile layout (ids: docs/design-system/rules-register.md).
import { describe, expect, it } from 'vitest';
import { allCss, rules } from './helpers';

const css = allCss();
const body = (sel: string) => rules(css, sel).join(';');

describe('page layouts', () => {
  it('[CU-01] Customer 360 is a three-panel layout (identity panel, tabs, side panel) that drops to two and one column on narrower windows', () => {
    expect(body('.c3')).toContain('grid-template-columns:272px minmax(0,1fr) 288px'); expect(css).toMatch(/@media\(max-width:1359px\)\{\.c3\{grid-template-columns:272px minmax\(0,1fr\)\}/); expect(css).toMatch(/@media\(max-width:1100px\)\{\.c3\{grid-template-columns:minmax\(0,1fr\)\}/);
  });
  it('[CU-02] the side panels of Customer 360 and Opportunity detail scroll with the page: no sticky, no scroll of their own', () => {
    for (const s of ['.c3l', '.c3r', '.od']) { expect(body(s), s).not.toMatch(/position:sticky/); expect(body(s), s).not.toMatch(/overflow(-y)?:\s*(auto|scroll)/); }
  });
  it('[OP-01] Opportunity detail is two columns: the customer panel on the left (288px) and the main column with the summary above the content tabs', () => { expect(body('.od')).toContain('grid-template-columns:288px minmax(0,1fr)'); });
  it('[OP-02] the Decision bar is a sticky bottom layer (bottom 16px) that sits above the page and, on a phone, above the bottom navigation', () => {
    expect(body('.odbar')).toMatch(/position:sticky;bottom:16px/); expect(body('.odbar')).toMatch(/z-index:40/); expect(css).toMatch(/@media\(max-width:640px\)[^@]*\.odbar\{[^}]*bottom:calc\(/);
  });
  it('[RP-01] Reports is two columns: a narrow left column (340px) with the report, saved configurations and generated files, and the preview on the right', () => { expect(body('.rpg')).toContain('grid-template-columns:340px minmax(0,1fr)'); });
  it('[MB-05] below 640px the bottom navigation replaces the sidebar (touch targets 44px) and the page never scrolls sideways', () => {
    expect(body('.bn a')).toMatch(/min-height:44px/); expect(css).toContain('html,body{max-width:100%}'); expect(css).toContain('body,.shell,.mn{overflow-x:clip}');
  });
  it('[SB-24] on a phone the sidebar is an off-canvas panel (fixed, translated out of view, width 280px) opened from More', () => {
    expect(css).toMatch(/\.shell \.sb\{position:fixed;top:0;left:0;bottom:0;width:280px!important;margin-right:0!important;transform:translateX\(-105%\)/);
  });
});
