import { legacyVars } from './helpers/legacy';
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { buildTokens } from '../../src/design-system/tokens/buildTokens';
import { BDEF } from '../../src/design-system/tokens/palette';

const gold = JSON.parse(readFileSync('baseline/golden/tokens.json', 'utf8')) as Record<string, { brand: object; css: string; sha256: string; length: number }>;

describe('token engine equals the prototype (golden)', () => {
  for (const [name, g] of Object.entries(gold)) {
    it(`brand ${name}: string-equal`, () => {
      const css = legacyVars(buildTokens({ ...BDEF, ...g.brand }));   // the oracle has the old names of the custom properties (DS 2.79)
      expect(css.length).toBe(g.length);
      expect(createHash('sha256').update(css).digest('hex')).toBe(g.sha256);
      expect(css).toBe(g.css);
    });
  }
});
