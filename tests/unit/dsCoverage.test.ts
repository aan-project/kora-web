// v1.66 process rule (principles.md "Design system changes"): every component in src/design-system/components has a live example on the Design page, and the page builds its
// examples from the real components (no hand-written copy of markup a component owns).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const COMP = 'src/design-system/components/', DSN = 'src/features/design/';
const files = readdirSync(COMP).filter((f) => /^[A-Z].*\.tsx$/.test(f));
const exportsOf = (f: string) => [...readFileSync(COMP + f, 'utf8').matchAll(/^export (?:function|const) ([A-Z][A-Za-z0-9]*)/gm)].map((m) => m[1]!);
const designSrc = readdirSync(DSN).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(DSN + f, 'utf8')).join('\n');
// Exported helpers that are not standalone components or are shown through a parent component.
const EXEMPT = new Set(['DashBox', 'Flag', 'CcPop', 'IconTile', 'Av', 'LogoMark', 'Logo', 'ShortcutChips', 'FieldLabel']);
// Known gaps (no live example yet; described in the API rows or reached through a parent): listed so that a NEW component without an example fails, and shrinking this list is easy.
const KNOWN_GAPS = new Set(['AnchorNav', 'JumpHead', 'LogoOnBrand', 'DonutSegs', 'MoneyInput', 'AStBadge', 'BStBadge', 'CStBadge', 'OutBadge', 'SegBadge']);   // AnchorNav needs a whole page; MoneyInput is the deprecated alias of Input format="money"; the domain badges (owner 2026-11-18: the Badge page shows the intents only, a wrapper is the Badge with the colour of its domain, not a variant) are named in the API rows

describe('design system coverage', () => {
  it('every exported component is named on the Design page (example or API row)', () => {
    const missing = files.flatMap((f) => exportsOf(f).filter((n) => !EXEMPT.has(n) && !new RegExp('\\b' + n + '\\b').test(designSrc)).map((n) => `${n} (${f})`));
    expect(missing).toEqual([]);
  });
  it('every exported component is used by an example (imported into a Design page file), not only mentioned in a text', () => {
    const imported = new Set([...designSrc.matchAll(/import \{([^}]*)\} from '\.\.\/\.\.\/design-system\/components\/[A-Za-z]+'/g)].flatMap((m) => m[1]!.split(',').map((x) => x.trim().replace(/^type /, ''))));
    const notShown = files.flatMap((f) => exportsOf(f).filter((n) => !EXEMPT.has(n) && !KNOWN_GAPS.has(n) && !imported.has(n)).map((n) => `${n} (${f})`));
    // helpers that are only reached through another component's example
    const THROUGH = new Set(['DialogCard', 'Dialog', 'Modal', 'Drawer', 'DrawerTabs', 'EmptyState']);
    expect(notShown.filter((x) => !THROUGH.has(x.split(' ')[0]!))).toEqual([]);
  });
  it('examples use the component, not a copy of its markup: classes owned by a component are not written by hand', () => {
    const OWNED: [string, string][] = [['kbk', 'KanbanCard'], ['kbt-b', 'KanbanCard'], ['sbtc', 'RadioCard'], ['tt-trigger', 'Tooltip / InfoTooltip'], ['tt-wrap', 'Tooltip'], ['edge', 'SidebarToggle'], ['cch', 'Accordion'], ['sgt', 'SegmentedControl'], ['stp', 'Wizard']];
    const bad = OWNED.filter(([c]) => new RegExp(`className=["'{\`][^"'\`}]*\\b${c}\\b`).test(designSrc)).map(([c, k]) => `class "${c}" is owned by ${k}`);
    expect(bad).toEqual([]);
  });
});
