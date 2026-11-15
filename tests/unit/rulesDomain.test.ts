// M12 slice 12.1: the Signal-rules domain (seed, canonical facts, three-state evaluation, recommendations, readable text, diffs, stored-shape migration)
// equals the prototype's (baseline/golden/rules-domain.json, tools/m12_capture_domain.py).
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rules-domain.json';
import { createSeed } from '../../src/domain/data/seed.ts';
import type { RxEnv } from '../../src/domain/rx/engine.ts';
import { createCatalog } from '../../src/domain/rx/catalog.ts';
import { RXW_DEF } from '../../src/domain/rx/weights.ts';
import { srAsof, srEval, srFacts, srRecs, srVO, srWhy, type SrData, type SrFx } from '../../src/domain/rules/eval.ts';
import { srCondText, srContentDiff, srContent, srDepth, srExpr, srExprText, srLeaves, srMig, srNorm, srNums, srSig, srSumText, srTreeOf, srUidGet, srUidSet, srWordDiff } from '../../src/domain/rules/model.ts';
import { srSeed } from '../../src/domain/rules/seed.ts';

const g = golden as any;
const S = createSeed(), D: SrData = { CUS: S.CUS, OPPS: S.OPPS, TXN: S.TXN };
const FXMAP: Record<string, string> = { 'ed-miss': 'srmiss', 'ed-stale': 'srstale', 'ed-none': 'srnores', 'ed-flood': 'srflood' };
const fxOf = (ids: string[]): SrFx => { const s = new Set(ids.map((i) => FXMAP[i])); return (k) => s.has(k); };
const json = (x: unknown) => JSON.parse(JSON.stringify(x));
let seed = srSeed();
beforeEach(() => { /* the seed is rebuilt once; tests do not mutate it */ });

describe('golden provenance', () => { it('oracle, no page errors', () => { expect(g.meta.pageErrors).toEqual([]); expect(g.seed.length).toBe(10); expect(g.eval.length).toBe(77); }); });
describe('seed', () => {
  it('ten rules equal the prototype seed, id counter ends where it did', () => { expect(json(seed)).toEqual(g.seed); expect(srUidGet()).toBe(g.uid); });
  it('seed is rebuilt identically', () => { seed = srSeed(); expect(json(seed)).toEqual(g.seed); });
});
describe('facts', () => {
  it('canonical facts of the 19 customers', () => { expect(json(S.CUS.map((c) => srFacts(c, D)))).toEqual(g.facts); });
  it('as-of dates, normal and with the stale scenario', () => { expect(S.CUS.map((c) => srAsof(c, D))).toEqual(g.asof); expect(S.CUS.map((c) => srAsof(c, D, fxOf(['ed-stale'])))).toEqual(g.asof_stale); });
});
const flat = (n: any): string => (n.kids ? n.st + '(' + n.kids.map(flat).join(',') + ')' : n.st);
describe('evaluation equals the oracle', () => {
  g.eval.forEach((c: any, i: number) => it(`${i} ${c.id}${c.rev ? ' (revision)' : ''} ${c.preset} ${c.fx.join('+')}`, () => {
    const base = seed.find((r) => r.id === c.id)!, R = c.rev ? base.rev! : base, E = srEval(R, D, { preset: c.preset }, fxOf(c.fx));
    const sum = { matched: E.matched, nomatch: E.nomatch, ne: E.ne, neStale: E.neStale, neMiss: E.neMiss, basis: E.basis, evald: E.evald, nNew: E.nNew, nEx: E.nEx, nCool: E.nCool, nDef: E.nDef, flood: E.flood, pct: E.pct, preset: E.preset };
    expect(sum).toEqual(c.sum);
    expect(E.all.map((x) => [x.c.id, x.st, x.why, x.age, x.ex ? x.ex.id : null, !!x.cool, !!x.def, x.res ? flat(x.res) : null])).toEqual(c.rows);
  }));
});
describe('recommendations of matched customers', () => {
  const env: RxEnv = { lang: 'en', flags: {}, weights: { ...RXW_DEF }, catalog: createCatalog(), customers: S.CUS, opps: S.OPPS };
  it('ranked keys, scores, stars, rule marker and the simulated opportunity equal the oracle', () => {
    const out: unknown[] = [];
    seed.filter((r) => r.status === 'active').forEach((R) => { srEval(R, D, { preset: 'live' }).rows.forEach((row) => { const x = srRecs(R, row, D, env), vo = srVO(R, row, D); out.push([R.id, row.c.id, x.ranked.map((r) => [r.key, r.score, r.stars, r.srRule, r.srW]), x.excluded.map((r) => r.key), vo.id, vo.b, vo.a]); }); });
    expect(json(out)).toEqual(g.recs);
  });
});
describe('readable text and normal form', () => {
  (['en', 'id'] as const).forEach((lang) => it(`conditions, sentences, expression, normal form, why text ${lang}`, () => {
    const rules = seed.concat(seed.filter((r) => r.rev).map((r) => ({ ...r.rev!, id: r.id + '#rev' }) as any));
    const out = rules.map((r) => {
      const tr = srTreeOf(r), nums = srNums(tr), F = srFacts(S.CUS[0]!, D);
      return { id: r.id, leaves: srLeaves(tr).map((c) => [srCondText(c, lang), srSumText(c, lang)]), expr: srExpr(tr, nums, true, lang), exprText: srExprText(tr, lang), norm: srNorm(tr), sig: srSig(tr), depth: srDepth(tr), nums, why: srWhy(r, F, false, lang), whym: srWhy(r, F, true, lang) };
    });
    expect(json(out)).toEqual(g.text[lang]);
  }));
});
describe('diffs', () => {
  (['en', 'id'] as const).forEach((lang) => it(`content diff ${lang}`, () => {
    const H = seed[0]!.hist, r4 = seed.find((r) => r.id === 'SRL-004')!;
    expect(json([srContentDiff(H[0]!.snap, H[1]!.snap, lang), srContentDiff(srContent(r4), srContent(r4.rev!), lang), srContentDiff(srContent(seed[1]!), srContent(seed[4]!), lang)])).toEqual(g.diff[lang]);
  }));
  it('word diff keeps head, changed middle and tail (the prototype joins them with a mark)', () => {
    const mark = (p: { head: string; mid: string | null; tail: string }) => [p.head, p.mid !== null ? `<mark class="sbdf">${p.mid}</mark>` : '', p.tail].filter(Boolean).join(' ');
    const w = (a: string, b: string) => srWordDiff(a, b).map(mark);
    expect([w('a b c', 'a x c'), w('a b', 'a b c d'), w('x', 'y'), w('', 'a')]).toEqual(g.wdiff);
  });
});
describe('migration of stored shapes', () => {
  g.mig.forEach((c: any, i: number) => it(`${i} ${JSON.stringify(c.raw).slice(0, 50)}`, () => {
    srUidSet(c.uid0); const raw = JSON.parse(JSON.stringify(c.raw).replace('"from_"', '"from"'));
    if (!c.ok) { let threw = false; try { srMig(raw); } catch { threw = true; } expect(threw).toBe(true); return; }
    expect(json(srMig(raw))).toEqual(c.r); expect(srUidGet()).toBe(c.uid);
  }));
});
