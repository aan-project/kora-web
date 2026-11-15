// Rule guards: colour tokens (ids: docs/design-system/rules-register.md). The values written in palette.ts are used as they are; the contrast engine only fills derived ramps.
import { describe, expect, it } from 'vitest';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { cRatio, darkIntent, ramp } from '../../../src/design-system/tokens/colorEngine';
import { A, BDEF, BR0, CY, DK, DK_INTENT, G, IB, N, PU, R, type Ramp } from '../../../src/design-system/tokens/palette';

const vars = (css: string) => Object.fromEntries([...css.matchAll(/--([a-z0-9-]+):([^;]+);/g)].map((m) => [m[1]!, m[2]!]));
const split = (css: string) => { const i = css.indexOf('[data-theme="dark"]{'); const d = css.slice(i + 20); return { light: vars(css.slice(0, i)), dark: vars(d.slice(0, d.indexOf('}'))) }; };

describe('manual palette wins', () => {
  const { light, dark } = split(buildTokens(BDEF));
  it('[CL-01] every neutral token equals the value written in palette.ts, in light and in dark', () => {
    const pairs: [string, string, string][] = [
      ['color-background-neutral-page', N[50], DK.page], ['color-background-neutral-default', N[0], DK.card], ['color-surface-neutral-primary', N[0], DK.card], ['color-surface-neutral-tertiary', N[300], DK.line],
      ['color-text-primary', N[900], DK.text], ['color-text-faint', N[300], DK.s1], ['color-text-muted', N[400], DK.s2], ['color-text-tertiary', N[500], DK.s3], ['color-text-secondary', N[600], DK.s4],
      ['color-border-neutral-subtle', N[100], DK.lineS], ['color-border-neutral-default', N[200], DK.line], ['color-border-neutral-strong', N[300], DK.lineX],
    ];
    for (const [k, l, d] of pairs) { expect(light[k], k).toBe(l); expect(dark[k], 'dark ' + k).toBe(d); }
  });
  it('[CL-01] light intent tokens equal the ramp slots written in palette.ts, and every value written in DK_INTENT is used verbatim in dark (nothing is written there yet: dark intents are derived)', () => {
    const ramps: Record<string, Ramp> = { brand: BR0, danger: R, success: G, warning: A, info: IB, purple: PU, cyan: CY };
    for (const [x, P] of Object.entries(ramps)) {
      const w = x === 'warning';
      const l: Record<string, string> = { [`surface-${x}-subtle-1`]: P[50]!, [`surface-${x}-default`]: w ? P[600]! : P[500]!, [`surface-${x}-strong-1`]: P[700]!, [`surface-${x}-strong-2`]: P[900]!, [`foreground-${x}-default`]: P[500]!, [`foreground-${x}-strong`]: x === 'cyan' ? P[900]! : P[700]!, [`border-${x}-subtle`]: P[50]!, [`border-${x}-default`]: P[200]!, [`border-${x}-strong`]: P[500]! };
      for (const k of Object.keys(l)) expect(light['color-' + k], 'light ' + k).toBe(l[k]);
    }
    for (const [x, toks] of Object.entries(DK_INTENT)) for (const [k, v] of Object.entries(toks ?? {})) expect(dark[`color-${k.split('-')[0]}-${x}-${k.split('-').slice(1).join('-')}`], `${x} ${k}`).toBe(v);
  });
  it('[CL-02] dark intent tokens that are not written in palette.ts are derived by the contrast engine (darkIntent), also for secondary and a brand chosen in Branding', () => {
    for (const [x, base, onWhite] of [['brand', BR0[500]!, true], ['danger', R[500]!, true], ['success', G[500]!, false], ['warning', A[600]!, false], ['info', IB[500]!, true], ['purple', PU[500]!, true], ['cyan', CY[500]!, false], ['secondary', ramp(BDEF.secondary)[500]!, true]] as const) {
      if (DK_INTENT[x]) continue; const e = darkIntent(base, onWhite);
      expect(dark[`color-surface-${x}-default`], x).toBe(e.fill); expect(dark[`color-foreground-${x}-default`], x).toBe(e.fg); expect(dark[`color-foreground-${x}-strong`], x).toBe(e.strong); expect(dark[`color-surface-${x}-subtle-1`], x).toBe(e.sub);
    }
    const c = split(buildTokens({ ...BDEF, primary: '#2e7d32' })), e = darkIntent(ramp('#2e7d32')[500]!, true);
    expect(c.dark['color-surface-brand-default']).toBe(e.fill); expect(c.light['color-surface-brand-default']).toBe('#2e7d32');
  });
  it('[CL-02] computed dark contrast: intent text on the dark card >= 4.5:1 and strong text on the subtle surface >= 4.5:1 for all 8 intents; white on the fill >= 4.5:1 for the intents with white text that the engine guarantees', () => {
    for (const x of ['brand', 'danger', 'success', 'warning', 'info', 'purple', 'cyan', 'secondary']) {
      expect(cRatio(dark[`color-foreground-${x}-default`]!, DK.card), `${x} text on card`).toBeGreaterThanOrEqual(4.5);
      expect(cRatio(dark[`color-foreground-${x}-strong`]!, dark[`color-surface-${x}-subtle-1`]!), `${x} strong on subtle`).toBeGreaterThanOrEqual(4.5);
    }
    for (const x of ['brand', 'danger', 'info', 'purple', 'secondary']) expect(cRatio('#ffffff', dark[`color-surface-${x}-default`]!), `${x} white on fill`).toBeGreaterThanOrEqual(4.5);
    expect(cRatio(DK.card, dark['color-surface-warning-default']!), 'warning dark text on fill').toBeGreaterThanOrEqual(4.5);   // success and cyan carry white text on a fill the engine does not darken (2.78 and 2.30): open owner question
  });
});
