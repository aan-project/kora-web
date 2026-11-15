// Rule guards: list rows and the chevron icon of a row (ids: docs/design-system/rules-register.md).
import { describe, expect, it } from 'vitest';
import { allCss, rules } from './helpers';

const css = allCss();
const body = (sel: string) => rules(css, sel).join(';');

describe('list rows', () => {
  it('[CD-15] a list row has no side padding (12px top and bottom); a flush card body that holds rows gives the 16px inset', () => {
    expect(body('.li')).toMatch(/padding:12px 0(;|$)/); expect(body('.li')).not.toMatch(/padding:12px 16px/);
    expect(css).toContain('.cb.flush:has(>.li){padding:0 16px}');
    expect(css).toContain('.pv:has(>.li){padding:0 12px}');
  });
  it('[IC-01] the trailing chevron of a list row is neutral subtle-3 from one shared rule (.li, .rem, .alog-chev)', () => {
    const sel = '.li>.ic', color = 'color:var(--color-text-tertiary)';
    for (const s of ['.li>.ic', '.rem>.ic', '.alog-chev>.ic']) expect(body(s), s).toContain(color);
    expect(css).toContain('.li>.ic,.rem>.ic,.alog-chev>.ic{' + color + '}'); expect(sel).toBe('.li>.ic');
    expect(body('.alog-chev')).toContain(color); expect(body('.rxd-b')).not.toMatch(/padding-top/);
  });
});
