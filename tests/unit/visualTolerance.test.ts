// Rule guard: visual tolerance and snapshot review (VR-01; owner decision 2026-10-24).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RELAXED_FLAKY, RELAXED_WHY, STRICT_TOL, VISUAL_TOL, tol as tolOf } from '../e2e/visual/tolerance';

describe('visual tolerance and review [VR-01]', () => {
  const tol = readFileSync('tests/e2e/visual/tolerance.ts', 'utf8'), spec = readFileSync('tests/e2e/visual/visual.spec.ts', 'utf8');
  it('[VR-01] the tolerance is always called: `...tol` without `(name)` spreads the function and leaves the screenshot with no tolerance at all (VR-05r)', () => {
    expect(spec).not.toMatch(/\.\.\.tol\b(?!\()/);
    const shots = spec.split('\n').filter((l) => /toHaveScreenshot\(/.test(l)); expect(shots.length).toBeGreaterThan(8);
    for (const l of shots) expect(l, l.slice(0, 90)).toMatch(/\.\.\.tol\(/);
  });
  it('[VR-01] the shared tolerance is at most 0.002 of the pixels (0.001 chosen) and every screenshot of the visual spec uses it', () => {
    const ratio = Number(/maxDiffPixelRatio: ([\d.]+)/.exec(tol)![1]); expect(ratio).toBeLessThanOrEqual(0.002); expect(ratio).toBeGreaterThan(0);
    expect(spec).not.toMatch(/maxDiffPixelRatio/);                                       // no literal tolerance in the spec: it all comes from tolerance.ts
    const shots = spec.match(/toHaveScreenshot\(|\bshot\(page/g) ?? []; expect(shots.length).toBeGreaterThan(8);
    expect((spec.match(/\.\.\.tol\(/g) ?? []).length).toBeGreaterThanOrEqual(5); expect(spec).not.toMatch(/threshold/);
  });
  it('[VR-01] docs/visual-baseline-review.md has one row for each snapshot, each marked rapi, meragukan or rusak', () => {
    expect(existsSync('docs/visual-baseline-review.md')).toBe(true); const md = readFileSync('docs/visual-baseline-review.md', 'utf8');
    const files = readdirSync('tests/e2e/__screenshots__/visual.spec.ts').filter((f) => f.endsWith('.png'));
    const missing = files.filter((f) => !new RegExp(`^\\| ${f.replace(/[.]/g, '\\.')} \\| (rapi|meragukan|rusak) \\|`, 'm').test(md)); expect(missing).toEqual([]);
  });
  it('[VR-04] the sign-in snapshots (every variant) use a pixel threshold of 0.1 at most; the others keep 0.2, never more', () => {
    const files = readdirSync('tests/e2e/__screenshots__/visual.spec.ts').filter((f) => f.endsWith('.png')).map((f) => f.replace(/\.png$/, ''));
    const login = files.filter((f) => f.startsWith('login-')); expect(login.length).toBe(4);
    for (const f of login) expect(tolOf(f).threshold, f).toBeLessThanOrEqual(0.1);   // every login variant, none of them relaxed
    expect(RELAXED_FLAKY.test('login-phone-dark')).toBe(false); expect(RELAXED_WHY.length).toBeGreaterThan(40);   // a login snapshot can never be relaxed
    for (const f of files.filter((x) => RELAXED_FLAKY.test(x))) expect(tolOf(f).threshold, f).toBe(0.2);
    const strict = files.filter((f) => tolOf(f).threshold === 0.1); expect(strict.every((f) => /^login-/.test(f))).toBe(true);
    expect(strict.length).toBe(4);   // only the 4 login snapshots hold at 0.1; branding, design-forms and design-selection are relaxed (RELAXED_WHY)
    for (const f of files) expect(tolOf(f).threshold, f).toBeLessThanOrEqual(0.2);
    expect(STRICT_TOL.threshold).toBeLessThanOrEqual(0.1); expect(VISUAL_TOL.threshold).toBe(0.2); expect(tolOf('avatar-menu-desktop-dark').threshold).toBe(0.2);
    expect(tolOf('login-desktop-light').maxDiffPixelRatio).toBeLessThanOrEqual(0.002);
  });
});
