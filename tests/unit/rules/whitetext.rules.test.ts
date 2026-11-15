// Rule guards: white text on a background that is too light for it (DS-12, PF-01, RB-01; owner decision 2026-10-24). The scanner (tools/scan_white_text.mjs) reads every rule of the stylesheets
// that has white text and a background token, a color-mix or a gradient made of them, and evaluates it in light and in dark (a `[data-theme="dark"]` rule replaces the base rule's background in dark).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
// @ts-expect-error plain ES module shared with the CLI
import { scanWhiteText } from '../../../tools/scan_white_text.mjs';

type Row = { file: string; selector: string; mode: string; bg: string; contrast: number };
const rows = scanWhiteText() as Row[];
// Known and written (register LG-04c): white on `--color-surface-brand-default` in light is 3.98:1, the fill of every brand button / badge / selected state of the app.
const LG04C = (r: Row) => r.mode === 'light' && r.bg === 'color-surface-brand-default' && r.contrast === 3.98;
// The 1.82 report (the scenario button count, white on danger 3.68:1) is closed: the count is a static Chip since 1.92 (CH-05), so nothing is reported any more.
const REPORTED = (_r: Row) => false;
// Owner decision 2026-10-25 (RB-01): the "Top pick" ribbon has white text on success-default, 2.78:1, known and accepted. Excluded by name and by the exact value (a different ratio fails), never by lowering the threshold.
const RIBBON = (r: Row) => /\.rxp-rib/.test(r.selector) && r.bg === 'color-surface-success-default' && r.contrast === 2.78;

describe('white text on light backgrounds [DS-12]', () => {
  it('[DS-12] the scanner finds no white text below 4.5:1 in light or in dark, except the written exceptions (LG-04c: white on brand-default 3.98:1; RB-01: Top pick ribbon 2.78:1, owner decision)', () => {
    const fresh = rows.filter((r) => !LG04C(r) && !REPORTED(r) && !RIBBON(r)).map((r) => `${r.file} ${r.selector} [${r.mode}] ${r.bg} ${r.contrast}:1`);
    expect(fresh).toEqual([]);
  });
  it('[DS-12] the scanner does see the old bugs (the finished chevron step and the sign-in gradient had white on near-white in dark)', () => {
    const css = buildTokens(), dark = css.slice(css.indexOf('[data-theme="dark"]')), strong2 = /--color-surface-brand-strong-2:(#[0-9a-f]{6});/.exec(dark)![1]!;
    expect(strong2).toBe('#f2f8ff');   // the dark value that made `brand-strong-2` a white box under white text
    expect(rows.some((r) => /sn-chevron/.test(r.selector) && r.mode === 'dark')).toBe(false); expect(rows.some((r) => /^\.lga$/.test(r.selector))).toBe(false);
  });
  it('[RB-01] the "Top pick" ribbon has WHITE text (inverse-white) on the success fill, known contrast 2.78:1 in light and in dark (owner decision 2026-10-25: do not change)', () => {
    const rule = /\.rxp-rib\{[^}]*\}/.exec(readFileSync('src/design-system/styles/27-recommendation-plan-cards.css', 'utf8'))![0];
    expect(rule).toContain('background:var(--color-surface-success-default)'); expect(rule).toContain('color:var(--color-text-white)'); expect(rule).not.toContain('inverse-black');
    const mine = rows.filter((r) => /\.rxp-rib/.test(r.selector)); expect(mine.map((r) => r.mode).sort()).toEqual(['dark', 'light']);
    for (const r of mine) expect(RIBBON(r), `${r.mode} ${r.contrast}`).toBe(true);
  });
});
