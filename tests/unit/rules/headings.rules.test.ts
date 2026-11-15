// Rule guards: headings (TH-14; owner decision 2026-11-11). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = 'src/design-system/styles/', css = readdirSync(DIR).filter((f) => f.endsWith('.css')).map((f) => readFileSync(DIR + f, 'utf8')).join('\n').replace(/calc\((\d+) \+ var\(--fw-shift,0\)\)/g, '$1');
describe('headings [TH-14]', () => {
  it('[TH-14] every rule for an h2 that sets a weight sets at least 600, and the base h2 is 600', () => {
    const rules = [...css.matchAll(/([^{}@]+)\{([^{}]*)\}/g)].map((m) => [m[1]!.trim(), m[2]!] as const).filter(([sel, body]) => /(^|[\s>,+~])h2\b/.test(sel) && /font-weight:\d+/.test(body));
    expect(rules.length).toBeGreaterThan(3);
    for (const [sel, body] of rules) expect(Number(/font-weight:(\d+)/.exec(body)![1]), sel).toBeGreaterThanOrEqual(600);
    expect(css).toMatch(/h2\{font-size:var\(--fs-h-sm\);font-weight:600\}/);
  });
  it('[TH-14] the title of the hero is 600 and its note is the small size; the headings of the Help Center front page are 600', () => {
    expect(css).toMatch(/\.dshero-t\{[^}]*font-weight:600/); expect(css).toMatch(/\.dshero \.dsnote\{[^}]*font-size:var\(--fs-sm\)/);
    expect(css).toMatch(/\.hcbh h3\{[^}]*font-weight:600/); expect(css).toMatch(/\.hcsec h2\{[^}]*font-weight:600/);
  });
});
