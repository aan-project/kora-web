// Rule guard DT-16 (owner 2026-11-18): the icon in the round avatar of an entity panel is 32px, not the 16px of the base icon.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('Icon in the avatar of an entity panel (DT-16)', () => {
  it('[DT-16] the icon of .c3av is 32px with a 32px line height, and the circle stays 80px', () => {
    const css = readFileSync('src/design-system/styles/10-customer-360-three-panels.css', 'utf8');
    expect(css).toContain('.c3av .ic{font-size:32px;line-height:32px}'); expect(css).toMatch(/\.c3av\{position:relative;width:80px;height:80px;/);
  });
});
