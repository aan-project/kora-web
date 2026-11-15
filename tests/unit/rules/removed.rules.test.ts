// [PR-03] Code that the owner had removed as unused (2026-10-25) stays removed: the profile drawer, its demo entry and its styles.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('removed code stays removed (PR-03)', () => {
  it('[PR-03] the profile drawer component, its demo page and its e2e spec do not exist', () => {
    expect(existsSync('profile-demo.html')).toBe(false);
    expect(existsSync('src/demo/profile')).toBe(false);
    expect(existsSync('tests/e2e/rules/profile.spec.ts')).toBe(false);
    expect(readFileSync('src/features/profile/ProfileDrawers.tsx', 'utf8')).not.toMatch(/export function ProfileDrawer\b/);
    expect(readFileSync('vite.config.ts', 'utf8')).not.toMatch(/profile-demo|profileDemo/);
  });
  it('[PR-03] no stylesheet styles the profile drawer header (.pfb) any more', () => {
    const dir = 'src/design-system/styles/';
    const css = readdirSync(dir).filter((f) => f.endsWith('.css')).map((f) => readFileSync(dir + f, 'utf8')).join('\n');
    expect(css).not.toMatch(/\.pfb\b/);
  });
});
