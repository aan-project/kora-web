// Rule guards DR-12, CD-25 and CD-26 (owner revisions 2026-11-16, DS 2.116.0). Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const rx = readFileSync('src/features/rx/RxPanel.tsx', 'utf8'), tooltip = readFileSync('src/design-system/styles/55-tooltip.css', 'utf8'), drawer = readFileSync('src/design-system/styles/08-drawer.css', 'utf8');
describe('Revisions of 2026-11-16', () => {
  it('[DR-12] the Compare recommendations drawer is the XL drawer', () => {
    expect(rx).toContain("<Drawer title={t('rx.cmp.title')} size=\"xl\"");
    expect(drawer).toContain('.dw-xl{width:960px}');
  });
  it('[CD-25] in dark mode the Tooltip border is the subtle neutral border, not the strong one', () => {
    expect(tooltip).toContain(':root[data-theme=dark] .tt{border-color:var(--color-border-neutral-subtle)}');
    expect(tooltip).not.toContain('--color-border-neutral-strong');
  });
  it('[CD-26] only the glyph of the icon of an Alert rings every 10 seconds (the tile behind it is the ::before, turned back by the same angle, so it stands still), with a transform only, and nothing moves for reduced motion', () => {
    expect(drawer).toContain('.al>.ic{transform-origin:50% 8px;animation:alring 10s ease-in-out infinite}');
    expect(drawer).toContain('.al>.ic::before{transform-origin:inherit;animation:alringback 10s ease-in-out infinite}');
    const kf = (n: string) => new RegExp('@keyframes ' + n + '\\{([^@]*?)\\}\\n').exec(drawer + '\n')![1]!;
    expect(kf('alring')).toMatch(/rotate\(16deg\)/); expect(kf('alring')).toMatch(/rotate\(-14deg\)/); expect(kf('alringback')).toMatch(/rotate\(-16deg\)/); expect(kf('alringback')).toMatch(/rotate\(14deg\)/);
    expect(kf('alring') + kf('alringback')).not.toMatch(/width|height|margin|padding|top|left|display/);
    expect(drawer).toContain('.al>.ic::before{content:\'\';position:absolute;inset:0;z-index:-1;');
    expect(drawer).toContain('@media(prefers-reduced-motion:reduce){.al>.ic,.al>.ic::before{animation:none}}');
  });
  it('[TB-30] a segmented tab is as wide as its label: the drawer tab bar and the Customer 360 left tabs do not stretch (flex none), and no other rule makes a tab grow', () => {
    const dtabs = readFileSync('src/design-system/styles/34-drawer-tab-bar-segmented-sticky-flush-wi.css', 'utf8'), c3 = readFileSync('src/design-system/styles/10-customer-360-three-panels.css', 'utf8');
    expect(dtabs).toContain('.dtabs .tab{flex:none;justify-content:center}'); expect(dtabs).not.toContain('.dtabs .tab{flex:1');
    expect(c3).toContain('.c3lt .tab{flex:none;justify-content:center}'); expect(c3).not.toMatch(/\.tab\{flex:1[ ;}]/);
    expect(dtabs).toContain('.dtabs .tabs{overflow-x:auto');
  });
  it('[CD-27] only the glyph of the icon of an Empty or Error state bounces every 10 seconds; the round tile (the ::before, in --st-tile) stands still; nothing moves for reduced motion', () => {
    const st = readFileSync('src/design-system/styles/05-states.css', 'utf8');
    expect(st).toContain('.state>.ic{animation:stbounce 10s ease-in-out infinite}'); expect(st).toContain('.state>.ic::before{animation:stbounceback 10s ease-in-out infinite}');
    const kf = (n: string) => new RegExp('@keyframes ' + n + '\\{([^@]*?)\\}\\n').exec(st + '\n')![1]!;
    expect(kf('stbounce')).toContain('translateY(-4px)'); expect(kf('stbounceback')).toContain('translateY(4px)'); expect(kf('stbounce') + kf('stbounceback')).not.toMatch(/width|height|margin|padding|top|left|display|rotate/);
    expect(st).toContain('.state>.ic::before{content:\'\';position:absolute;inset:0;z-index:-1;border-radius:50%;background:var(--st-tile)}');
    expect(st).toContain('.state.err>.ic{--st-tile:var(--color-surface-danger-subtle-1);');
    expect(st).toContain('@media(prefers-reduced-motion:reduce){.state>.ic,.state>.ic::before{animation:none}}');
  });
});
