// Rule guard IC-02 (owner decision 2026-11-26): the icon on a soft tile is at least 3.5:1 on the tile, in light and dark, for every intent and for neutral.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { cRatio } from '../../../src/design-system/tokens/colorEngine';
import { BDEF } from '../../../src/design-system/tokens/palette';

const vars = (css: string) => Object.fromEntries([...css.matchAll(/--([a-z0-9-]+):([^;]+);/g)].map((m) => [m[1]!, m[2]!]));
const css = buildTokens(BDEF), i = css.indexOf('[data-theme="dark"]{'), light = vars(css.slice(0, i)), d = css.slice(i + 20), dark = { ...light, ...vars(d.slice(0, d.indexOf('}'))) };
const INTENTS = ['brand', 'danger', 'success', 'warning', 'info', 'purple', 'cyan', 'secondary'];
describe('icon contrast on a soft tile', () => {
  for (const [name, T] of [['light', light], ['dark', dark]] as const) {
    it(`[IC-02] ${name}: every intent icon is >= 3.5:1 on its subtle tile, neutral on the secondary surface`, () => {
      for (const x of INTENTS) expect(cRatio(T[`color-icon-${x}`]!, T[`color-surface-${x}-subtle-1`]!), `${x} ${name}`).toBeGreaterThanOrEqual(3.5);
      expect(cRatio(T['color-icon-neutral']!, T['color-surface-neutral-secondary']!), `neutral ${name}`).toBeGreaterThanOrEqual(3.5);
    });
  }
  it('[IC-02] .i-<intent> sets --int-ic and the tile rules colour the icon with it', () => {
    for (const x of [...INTENTS, 'neutral']) expect(css).toContain(`.i-${x}{--int-ic:var(--color-icon-${x});`);
    const dir = 'src/design-system/styles/';
    for (const [f, sel] of [['09-profile-drawer.css', '.hp-ic{width:40px'], ['10-customer-360-three-panels.css', '.c3a .ci{'], ['19-opportunity-detail-customer-panel-left-o.css', '.odav{'], ['08-drawer.css', '.al>.ic{position']] as const)
      expect(readFileSync(dir + f, 'utf8').split('\n').find((l) => l.includes(sel)) ?? '', sel).toContain('color:var(--int-ic,var(--int-def))');
  });
});
