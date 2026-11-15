// [CL-03] DK_INTENT: a dark intent value written in palette.ts is used verbatim, the other tokens of that intent stay derived.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/design-system/tokens/palette', async (orig) => ({ ...(await orig<typeof import('../../../src/design-system/tokens/palette')>()), DK_INTENT: { danger: { 'surface-default': '#123456', 'foreground-strong': '#fedcba' } } }));
const { buildTokens } = await import('../../../src/design-system/tokens/buildTokens');
const { darkIntent } = await import('../../../src/design-system/tokens/colorEngine');
const { R } = await import('../../../src/design-system/tokens/palette');

describe('DK_INTENT', () => {
  it('[CL-03] an explicit dark intent value is used verbatim; the rest of the intent and the other intents are derived', () => {
    const css = buildTokens(), d = css.slice(css.indexOf('[data-theme="dark"]{')); const v = (k: string) => (d.match(new RegExp('--' + k + ':([^;]+);')) ?? [])[1];
    const e = darkIntent(R[500]!, true);
    expect(v('color-surface-danger-default')).toBe('#123456'); expect(v('color-foreground-danger-strong')).toBe('#fedcba');
    expect(v('color-foreground-danger-default')).toBe(e.fg); expect(v('color-border-danger-default')).toBe(e.bDef);
  });
});
