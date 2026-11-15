// Rule LY-01 (grid 4px, owner decision 2026-10-23): every px size, gap, padding, margin, offset and line-height in the CSS, the inline styles and the markup strings is a multiple of 4.
// Same scanner as tools/audit_grid4.mjs. Exceptions: hairlines (under 2px, a 2px line on width/height) and the explicit allowlist tools/grid4_allowlist.json ({file, selector, prop, reason}).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain ES module shared with the audit script
import { scanAll, roundValue, round4, lineHeightFor, LH_TOKENS } from '../../tools/grid4_lib.mjs';

type Row = { file: string; line: number; selector: string; prop: string; old: string; neu: string; kind: 'changed' | 'excluded'; reason?: string; unitless?: boolean };
type Allow = { file: string; selector: string; prop: string; reason: string };
const allow = JSON.parse(readFileSync('tools/grid4_allowlist.json', 'utf8')) as Allow[];
const { rows } = scanAll() as { rows: Row[] };
const allowed = (r: Row) => allow.some((a) => a.file === r.file && a.selector === r.selector && a.prop === r.prop);

describe('grid 4px [LY-01]', () => {
  it('[LY-01] no px size, spacing, offset or line-height in the CSS, inline styles or markup strings is off the 4px grid', () => {
    const bad = rows.filter((r) => r.kind === 'changed' && !allowed(r)).map((r) => `${r.file}:${r.line} ${r.selector} { ${r.prop}: ${r.old} } -> ${r.neu}`);
    expect(bad).toEqual([]);
  });
  it('[LY-01] every allowlist entry names a file, selector, property and a reason, and still matches a declaration', () => {
    for (const a of allow) { expect(a.reason.length, JSON.stringify(a)).toBeGreaterThan(10); expect(rows.some((r) => allowed(r) && r.file === a.file), JSON.stringify(a)).toBe(true); }
  });
  it('[LY-02] the only exclusions are hairlines (under 2px) and 2px lines on width / height / animation keyframes / illustration / third-party sizes', () => {
    const ok = /hairline|2px line|keyframes|illustration|third-party/;
    for (const r of rows.filter((x) => x.kind === 'excluded')) expect(r.reason, `${r.file}:${r.line} ${r.selector}`).toMatch(ok);
  });
  it('[LY-01] rounding: nearest multiple of 4, a tie goes UP', () => {
    for (const [n, e] of [[11, 12], [10, 12], [14, 16], [6, 8], [2, 4], [33, 32], [34, 36], [30, 32], [26, 28], [18, 20], [42, 44], [54, 56], [5, 4], [7, 8], [9, 8], [13, 12], [15, 16], [-6, -8]] as const) expect(round4(n), String(n)).toBe(e);
    expect(roundValue('padding', '6px 10px 14px').value).toBe('8px 12px 16px'); expect(roundValue('width', 'calc(100% - 22px)').value).toBe('calc(100% - 24px)'); expect(roundValue('height', '1px').value).toBe('1px');
  });
  it('[LY-03] line-height tokens are px multiples of 4 and no unitless line-height is left in the stylesheet', () => {
    for (const v of Object.values(LH_TOKENS) as number[]) expect(v % 4).toBe(0);
    expect(lineHeightFor(1.4, 'var(--fs-md)').value).toBe('var(--lh-md)');
    const css = readFileSync('src/design-system/styles/01-base.css', 'utf8');
    for (const [k, v] of Object.entries(LH_TOKENS)) expect(css).toContain(`--${k.replace('fs-', 'lh-')}:${v}px`);
    expect(rows.filter((r) => r.unitless)).toEqual([]);
  });
});
