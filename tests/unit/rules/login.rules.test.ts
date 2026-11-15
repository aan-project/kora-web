// Rule guard: the dark sign-in gradient keeps white text readable, computed from the tokens (LG-04; F2 of the baseline review). The pixel measurement is tests/e2e/rules/login.spec.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';

const css = buildTokens(), dark = css.slice(css.indexOf('[data-theme="dark"]')), light = css.slice(0, css.indexOf('[data-theme="dark"]'));
let scope = dark;
const tok = (n: string) => new RegExp(`--${n}:(#[0-9a-fA-F]{6});`).exec(scope)![1]!;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c: number[]) => { const f = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0]! + 0.7152 * f[1]! + 0.0722 * f[2]!; };
const ratio = (a: number[], b: number[]) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mix = (a: string, pa: number, b: string) => rgb(tok(a)).map((v, i) => Math.round((v * pa) / 100 + rgb(tok(b))[i]! * (1 - pa / 100)));

describe('sign-in story panel, dark mode [LG-04]', () => {
  const rule = /\[data-theme="dark"\] \.lga\{background:([^}]*)\}/.exec(readFileSync('src/design-system/styles/21-sign-in-framed-two-panels-glass-aura.css', 'utf8'))![1]!;
  it('[LG-04] every stop of the dark gradient is a mix of tokens that keeps white text at 4.5:1 or more (the aura is softer on top of it)', () => {
    const stops = [...rule.matchAll(/color-mix\(in srgb,var\(--([\w-]+)\) (\d+)%,var\(--([\w-]+)\)\)/g)];
    expect(stops.length).toBe(3);
    for (const [, a, pct, b] of stops) expect(ratio(mix(a!, Number(pct), b!), [255, 255, 255]), `${a} ${pct}% over ${b}`).toBeGreaterThanOrEqual(4.5);
  });
  it('[LG-04] the old dark start (brand-strong-2) is the regression this rule closes: it is almost white', () => {
    expect(ratio(rgb(tok('color-surface-brand-strong-2')), [255, 255, 255])).toBeLessThan(1.2); expect(rule).not.toContain('brand-strong-2');
  });
});

describe('sign-in story panel, light mode [LG-04]', () => {
  const file = readFileSync('src/design-system/styles/21-sign-in-framed-two-panels-glass-aura.css', 'utf8');
  it('[LG-04] every stop of the light gradient keeps white text at 4.5:1 or more before the aura (LG-04b closed: the stops were navy, brand, info, then cyan at 2.3:1)', () => {
    scope = light;
    const g = /\.lga\{[^}]*background:linear-gradient\(155deg,([^}]*)\)\}/.exec(file)![1]!;
    const first = /^var\(--([\w-]+)\) 0%/.exec(g)![1]!; expect(ratio(rgb(tok(first)), [255, 255, 255]), first).toBeGreaterThanOrEqual(4.5);
    const stops = [...g.matchAll(/color-mix\(in srgb,var\(--([\w-]+)\) (\d+)%,var\(--([\w-]+)\)\)/g)]; expect(stops.length).toBe(2);
    for (const [, a, pct, b] of stops) expect(ratio(mix(a!, Number(pct), b!), [255, 255, 255]), `${a} ${pct}% over ${b}`).toBeGreaterThanOrEqual(4.5);
    expect(g).not.toContain('cyan-default');
  });
  it('[LG-04] in light mode the glass surfaces are thinner (6%) so they do not lighten the pixels behind the white text, and the aura is softer', () => {
    expect(file).toContain(':root:not([data-theme="dark"]) .lga{--sign-glow:6%}'); expect(file).toContain('var(--sign-glow,16%)'); expect(file).toMatch(/\.lga \.au\{[^}]*opacity:\.4;/);
  });
});
