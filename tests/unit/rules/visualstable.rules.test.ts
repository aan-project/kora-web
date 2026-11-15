// Rule guard: the visual spec waits for a stable page before every snapshot (VR-05; owner decision 2026-10-26).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('visual spec stability', () => {
  it('[VR-05] every page and Design section snapshot waits for the fonts, two frames and two equal heights, and the tolerance is not loosened', () => {
    const spec = readFileSync('tests/e2e/visual/visual.spec.ts', 'utf8'), tol = readFileSync('tests/e2e/visual/tolerance.ts', 'utf8');
    expect(spec).toContain('document.fonts.ready'); expect(spec).toContain('requestAnimationFrame'); expect(spec).toMatch(/async function stable\(/);
    expect(spec).toMatch(/const shot = async \(page: Page, name: string, opts: \{ full\?: boolean \} = \{\}\) => \{ await stable\(page\);/); expect(spec).toContain("await stable(page, '#ds-' + sec);");
    expect(tol).toContain('maxDiffPixelRatio: 0.001');
  });
});
