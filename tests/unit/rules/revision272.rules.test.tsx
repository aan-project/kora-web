// Rule guards of DS 2.72 (owner revision 2026-11-12): the default weight moves every weight of the app (FW-02), the more menu has labels, the search is larger, the profile divider (PP-01, PP-02, SQ-02), Preferences (PP-04), the sidebar label on one line (SB-34).
import { readdirSync, readFileSync } from 'node:fs';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';
import { allCss } from './helpers';

const DIR = 'src/design-system/styles/';
describe('DS 2.72', () => {
  it('[FW-02] every font-weight of the style files is calc(N + var(--fw-shift,0)), so the default weight of Branding moves the whole app by the same distance; no inline weight in the pages is a bare number', () => {
    const bad: string[] = [];
    for (const f of readdirSync(DIR).filter((x) => x.endsWith('.css'))) postcss.parse(readFileSync(DIR + f, 'utf8')).walkDecls('font-weight', (d) => { if (!/^calc\(\d{3} \+ var\(--fw-shift,0\)\)$/.test(d.value) && d.value !== 'inherit') bad.push(f + ' ' + d.parent!.type + ' ' + d.value); });
    expect(bad).toEqual([]);
    const tsx = readdirSync('src/features', { recursive: true }).filter((f) => String(f).endsWith('.tsx')).map((f) => readFileSync('src/features/' + f, 'utf8')).join('\n');
    expect(tsx).not.toMatch(/fontWeight: \d{3}\b/);
  });
  it('[FW-02] --fw-shift has a default of 0, so it is never undefined; the default has no specificity, so the weight of Branding always wins', () => {
    expect(readFileSync(DIR + '01-base.css', 'utf8')).toMatch(/:where\(:root\)\{--fw-shift:0\}/);
  });
  it('[PP-02] an item of the more menu is a row with its icon and its name, like the other actions of a menu', () => {
    const s = readFileSync('src/app/shell/AppShell.tsx', 'utf8');
    expect(s).toMatch(/const qaItem = sc \? <button type="button" role="menuitem"[^>]*data-testid="qa-open-hd"[\s\S]*<Icon name="bug_report" \/>\{t\('qa\.btn'\)\}/); expect(s).toContain("k === 'qa' ? qaItem : n");
    expect(allCss()).toMatch(/\.umpop \.btn\{width:100%;justify-content:flex-start\}/);
  });
  it('[PP-01] with the profile in the toolbar there is no divider above where the user button was', () => {
    expect(readFileSync('src/app/shell/AppShell.tsx', 'utf8')).toMatch(/util\$\{inTb\('profile'\) \? ' nobd' : ''\}/); expect(allCss()).toMatch(/\.util\.nobd\{border-bottom:0/);
  });
  it('[SQ-02] the results popover is large: 520px wide, titles and sentences in the body sizes', () => {
    const css = allCss(); expect(css).toMatch(/\.pop\.upop\.gs-p\{[^}]*width:520px/); expect(css).toMatch(/\.gs-i \.t\{font-size:var\(--fs-md\)\}/); expect(css).toMatch(/\.gs-i \.mut\{[^}]*font-size:var\(--fs-sm\)/);
  });
  it('[PP-04] My Preferences: font size and table size are segmented choices (SegmentedControl), there is no sidebar setting and no language, and the panel items are a link to a second drawer', () => {
    const s = readFileSync('src/features/profile/ProfileDrawers.tsx', 'utf8');
    expect(s).toContain('id="pf-fs"'); expect(s).toContain('id="pf-tbl"'); expect(s).not.toContain("t('prefs.sidebar')"); expect(s).not.toContain("t('prefs.lang')"); expect(s).toContain('data-testid="prefs-panel-open"'); expect(s).toContain('<PanelItemsDrawer');
    expect(s).not.toContain('function Seg<');
  });
  it('[SB-35] the sidebar example of the Design page matches the real sidebar: labels through midText, a count chip, a long label', () => {
    const d = readFileSync('src/features/design/PatternSections.tsx', 'utf8');
    expect(d).toContain('<span className="lbl">{midText(it.label)}</span>'); expect(d).toContain('<Chip label={it.cnt} selected hidden'); expect(d).toContain("L('long', '')");
  });
  it('[SB-34] a label of the sidebar is on one line: cut in the middle with an ellipsis and the last word kept', () => {
    expect(readFileSync('src/app/shell/AppShell.tsx', 'utf8')).toContain('<span className="lbl">{midText(t(it.labelKey))}</span>'); expect(allCss()).toMatch(/\.nav \.nvi \.lbl,\.nav \.nvt \.lbl\{flex:1;min-width:0\}/);
  });
});
