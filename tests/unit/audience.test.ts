// M6 slice 6.6b: audience domain equals the prototype (baseline/golden/audience.json): customer signals, engagement history, last contact,
// criteria validation / summary / matching, over all 19 customers, 34 criteria, 3 manual-include sets, en and id.
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/audience.json';
import { createSeed } from '../../src/domain/data';
import { audMatch, critErr, critHas, critSummary, engOf, lastEng, sigsOf } from '../../src/domain/marketing/audience';
import { createMkt } from '../../src/domain/marketing';
import type { Crit } from '../../src/domain/marketing';
import type { Lang } from '../../src/i18n';

const D = createSeed(), CR = golden.crits as unknown as Crit[], INC = golden.incs as string[][];
const proj = (m: ReturnType<typeof audMatch>) => m.map((r) => [r.c.id, r.reasons, r.manual]);

describe('golden provenance', () => { it('oracle, no page errors, 90 customers', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.meta.nCus).toBe(90); expect(D.CUS).toHaveLength(90); }); });

for (const lang of ['en', 'id'] as Lang[]) {
  const G = golden.res[lang];
  describe(`equals the prototype (${lang})`, () => {
    it('sigsOf for every customer', () => { expect(D.CUS.map((c) => sigsOf(c, D.CUS, D.OPPS))).toEqual(G.sigs); });
    it('engOf for every customer', () => { expect(D.CUS.map((c) => engOf(c.id, D, lang))).toEqual(G.eng); });
    it('lastEng for every customer', () => { expect(D.CUS.map((c) => lastEng(c.id, D, lang))).toEqual(G.last); });
    it('critHas / critErr', () => { expect(CR.map(critHas)).toEqual(G.has); expect(CR.map(critErr)).toEqual(G.err); });
    it('critSummary', () => { expect(CR.map((c) => INC.map((i) => critSummary(c, i, lang)))).toEqual(G.sum); });
    it('audMatch', () => { expect(CR.map((c) => INC.map((i) => proj(audMatch(c, i, D, lang))))).toEqual(G.match); });
    it('the four seeded segments', () => {
      const mk = createMkt();
      expect(mk.segs.map((s) => [s.id, critSummary(s.crit, s.inc, lang), proj(audMatch(s.crit, s.inc, D, lang))])).toEqual(G.seeded);
    });
  });
}

describe('rules', () => {
  it('no criteria, or invalid criteria, match nobody unless included by hand', () => {
    const none = CR[0], bad = CR.find((c) => c.aumMin === '9' && c.aumMax === '1')!;
    expect(audMatch(none, [], D, 'en')).toEqual([]); expect(audMatch(bad, [], D, 'en')).toEqual([]);
    expect(audMatch(bad, ['CUS-0003'], D, 'en').map((r) => [r.c.id, r.manual])).toEqual([['CUS-0003', true]]);
  });
});
