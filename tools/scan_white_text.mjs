// Scan: white text (text-white) on a background token or on the stops of a gradient that is too light for it, in light or in dark mode (rules DS-12, PF-01; owner decision 2026-10-24).
// Reads src/design-system/styles/*.css with postcss and the tokens of buildTokens. A background is a token (`var(--color-surface-*)`), a `color-mix(in srgb, var(a) p%, var(b|transparent))` or a
// linear / radial gradient made of these. Translucent colours (alpha) are mixed over the page tone of the mode. Returns rows { file, selector, mode, bg, contrast } below 4.5:1.
// Usage: node --experimental-strip-types tools/scan_white_text.mjs     Exported: scanWhiteText() for tests/unit/rules/whitetext.rules.test.ts
import { readFileSync, readdirSync } from 'node:fs';
import postcss from 'postcss';
import { buildTokens } from '../src/design-system/tokens/buildTokens.ts';

const css = buildTokens(), di = css.indexOf('[data-theme="dark"]'), SCOPE = { light: css.slice(0, di), dark: css.slice(di) };
const hex = (s, k, mode) => (s.match(new RegExp('--' + k + ':(#[0-9a-fA-F]{6});')) || SCOPE.light.match(new RegExp('--' + k + ':(#[0-9a-fA-F]{6});')) || [])[1];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => { const f = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mixc = (a, p, b) => a.map((v, i) => Math.round(v * p / 100 + b[i] * (1 - p / 100)));
/** Colours of a value: every token and color-mix found, evaluated in a mode. */
function colours(value, mode) {
  const s = SCOPE[mode], page = rgb(hex(s, 'color-background-neutral-page', mode) ?? '#ffffff'), out = [];
  const re = /color-mix\(in srgb,\s*var\(--(color-surface-[\w-]+)\)\s*(\d+)%\s*,\s*(var\(--([\w-]+)\)|transparent)\)|var\(--(color-surface-[\w-]+)\)/g; let m;
  while ((m = re.exec(value))) {
    if (m[5]) { const h = hex(s, m[5], mode); if (h) out.push({ name: m[5], c: rgb(h) }); continue; }
    const a = hex(s, m[1], mode); if (!a) continue; const base = m[4] ? rgb(hex(s, m[4], mode) ?? '#000000') : page;
    out.push({ name: `${m[1]} ${m[2]}% over ${m[4] ?? 'page'}`, c: mixc(rgb(a), Number(m[2]), base) });
  }
  return out;
}
export function scanWhiteText({ dir = 'src/design-system/styles/' } = {}) {
  const rules = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.css'))) postcss.parse(readFileSync(dir + f, 'utf8')).walkRules((r) => {
    let white = false, bg = null; const sel = r.selector.slice(0, 70);
    r.each((d) => { if (d.type !== 'decl') return; if (d.prop === 'color' && /text-white/.test(d.value) && !/color-mix/.test(d.value)) white = true; if (/^background(-color|-image)?$/.test(d.prop) && /var\(--color-surface|color-mix/.test(d.value)) bg = d.value; });
    const dark = /\[data-theme="dark"\]/.test(r.selector), key = r.selector.replace(/\[data-theme="dark"\]\s*/g, '').trim();
    rules.push({ f, sel, key, dark, white, bg });
  });
  // a dark override of the same selector replaces the background of the base rule in dark mode
  const dkBg = new Map(rules.filter((r) => r.dark && r.bg).map((r) => [r.key, r.bg]));
  const rows = [];
  for (const r of rules) {
    if (r.dark || !r.white) continue; const bgs = { light: r.bg, dark: dkBg.get(r.key) ?? r.bg };
    for (const mode of ['light', 'dark']) if (bgs[mode]) for (const x of colours(bgs[mode], mode)) { const c = cr(x.c, [255, 255, 255]); if (c < 4.5) rows.push({ file: r.f, selector: r.sel, mode, bg: x.name, contrast: Math.round(c * 100) / 100 }); }
  }
  // the white text of a dark-only rule is white text too
  for (const r of rules) if (r.dark && r.white && r.bg) for (const x of colours(r.bg, 'dark')) { const c = cr(x.c, [255, 255, 255]); if (c < 4.5) rows.push({ file: r.f, selector: r.sel, mode: 'dark', bg: x.name, contrast: Math.round(c * 100) / 100 }); }
  return rows;
}
if (import.meta.url === `file://${process.argv[1]}`) for (const r of scanWhiteText()) console.log(`${r.file}  ${r.selector}  [${r.mode}] ${r.bg}  white ${r.contrast}:1`);
