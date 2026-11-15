// Rule guards: safe CSS (PR-01, PR-02; owner decision 2026-10-24). Same checker as `npm run check:css` (tools/check_css.mjs, postcss).
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import postcss from 'postcss';
// @ts-expect-error plain ES module shared with the CLI
import { checkCss, lintCssText } from '../../tools/check_css.mjs';

type Issue = { file: string; line: number; rule: string; msg: string };
const R = checkCss() as { errors: Issue[]; warnings: Issue[]; regressions: Issue[]; files: number };
const fmt = (l: Issue[]) => l.map((x) => `${x.file}:${x.line} (${x.rule}) ${x.msg}`);

describe('css safety [PR-01]', () => {
  it('[PR-01] no comment sits inside a selector or between a selector and its block (the 1.76 `.rdc.on /* ... */ .sgc{` case)', () => {
    expect(fmt(R.errors.filter((e) => e.rule === 'a'))).toEqual([]);
  });
  it('[PR-01] no empty style rule, no rule without a selector, braces and comment markers are balanced, every file parses', () => {
    expect(R.files).toBeGreaterThan(50); expect(fmt(R.errors.filter((e) => e.rule === 'b' || e.rule === 'd'))).toEqual([]);
  });
  it('[PR-01] the checker detects the bugs it exists for (comment in a selector, empty rule, unbalanced brace)', () => {
    expect(lintCssText('t.css', '.rdc.on /* c */\n.sgc{position:relative}').errors.map((e: Issue) => e.rule)).toContain('a');
    expect(lintCssText('t.css', '.a /* x */ .b{color:red}').errors.map((e: Issue) => e.rule)).toContain('a');
    expect(lintCssText('t.css', '.a{}').errors.map((e: Issue) => e.rule)).toContain('b');
    expect(lintCssText('t.css', '.a{color:red').errors.map((e: Issue) => e.rule)).toContain('d');
    expect(lintCssText('t.css', '/* x */ .a{color:red}').errors).toEqual([]);   // a comment before a rule is fine
  });
  it('[PR-01] no empty @media block either (PR-01b, the empty block of 51-qa-button.css, was removed in 1.83)', () => {
    expect(fmt(R.regressions)).toEqual([]);
  });
});

describe('base selectors of the key components [PR-02]', () => {
  const dir = 'src/design-system/styles/', top: Record<string, string[]> = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.css'))) postcss.parse(readFileSync(dir + f, 'utf8')).walkRules((r) => { if (r.parent?.type !== 'root') return; (top[r.selector] ||= []).push(r.nodes.filter((n) => n.type === 'decl').map((n) => `${(n as postcss.Declaration).prop}:${(n as postcss.Declaration).value}`).join(';')); });
  const NEED: Record<string, string[]> = {
    '.sgc': ['position:relative', 'display:inline-grid', 'isolation:isolate'], '.sgc-th': ['position:absolute'], '.btn': ['display:inline-flex', 'border-radius:8px'], '.inp': ['display:flex', 'border-radius'], '.sel': ['appearance:none', 'border-radius'],
    '.swi': ['position:relative', 'display:inline-flex'], '.swt': ['position:relative', 'width:40px', 'height:24px'], '.bdg': ['display:inline-flex', 'border-radius'], '.chp': ['display:inline-flex', 'border-radius'], '.card': ['border-radius:var(--r-card)', 'background'],
    '.pop': ['position:absolute', 'border-radius'], '.li': ['display:flex', 'padding:12px 0'], '.tt': ['position:fixed', 'z-index'], '.drawer': ['position:fixed', 'display:flex'], '.scrim': ['position:fixed', 'background'],
    '.tab': ['display:inline-flex', 'padding'], '.al': ['display:flex', 'border-radius'],
  };
  for (const [sel, props] of Object.entries(NEED)) it(`[PR-02] ${sel} is a single unprefixed selector with its base properties`, () => {
    const all = (top[sel] ?? []).join(';'); expect(top[sel], `${sel} has no top-level rule of its own (a prefix may have turned it into a descendant selector)`).toBeTruthy();
    for (const p of props) expect(all, `${sel} lacks ${p}`).toContain(p);
  });
});
