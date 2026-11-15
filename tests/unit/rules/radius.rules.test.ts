// Rule guards: radius of buttons and card-like containers (ids: docs/design-system/rules-register.md).
import { describe, expect, it } from 'vitest';
import { allCss, rules } from './helpers';

const css = allCss();
const body = (sel: string) => rules(css, sel).join(';');

describe('radius', () => {
  it('[BT-06] buttons have the 8px control radius, not a pill', () => {
    expect(body('.btn')).toMatch(/border-radius:8px/); expect(body('.btn')).not.toMatch(/border-radius:(999|99)/);
  });
  it('[CD-12] card-like containers use the card radius token, not a 12px literal', () => {
    for (const s of ['.bp', '.bp-card', '.fdz', '.drh', '.drs', '.cn', '.lgs']) { const b = body(s); expect(b, s).toMatch(/border-radius:var\(--r-card\)/); expect(b, s).not.toMatch(/border-radius:12px/); }
  });
});
