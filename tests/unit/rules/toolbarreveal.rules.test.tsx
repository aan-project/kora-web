// Rule guard PP-09 (owner 2026-11-18): the toolbar of a desktop comes back on a small scroll up. Browser check: tests/e2e/rules/toolbarreveal.spec.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allCss } from './helpers';

describe('Toolbar reveal (PP-09)', () => {
  it('[PP-09] the toolbar is sticky and slides out and back by data-pin, hides after 8px down and shows after 12px up, and has no pin at the top of the page', () => {
    const css = allCss(); expect(css).toContain('.topbar.tool{position:sticky;top:0;z-index:45}'); expect(css).toContain('.topbar.tool[data-pin="hide"]{transform:translateY(-100%)}'); expect(css).toContain('.topbar.tool[data-pin="show"]{transform:none}');
    expect(css).toContain(':root:not([data-motion="off"]) .topbar.tool{transition:transform var(--dur-base) var(--ease-out)}');
    const s = readFileSync('src/app/shell/AppShell.tsx', 'utf8'); expect(s).toContain('acc > 8'); expect(s).toContain('acc < -12'); expect(s).toContain("el.dataset.pin = 'hide'"); expect(s).toContain("el.dataset.pin = 'show'"); expect(s).toContain('if (y <= el.offsetHeight) { acc = 0; delete el.dataset.pin; return; }');
  });
});
