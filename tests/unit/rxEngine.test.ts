// M6 slice 6.2: the recommendation engine equals the frozen prototype for all 19 opportunities in 20 states (baseline/golden/rx-engine.json).
import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/rx-engine.json';
import { createSeed, rpm, rpv } from '../../src/domain/data';
import { OBJ_FIT, REL, RMAX, STAR_MIN, RX_F, RXW_DEF, SR_STUB, applyRxSeed, createCatalog, fl10, kyc, pName, rxwOk, srRuleFor, starsOf, type RxEnv } from '../../src/domain/rx';
import { runCase, type GoldenCase } from './helpers/rxSlim';

const json = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const cases = golden.cases as unknown as GoldenCase[];

describe('engine output equals the oracle', () => {
  it('golden covers 20 states (14 English, 6 Indonesian) x 90 opportunities, no page errors', () => {
    expect(cases).toHaveLength(20); expect(cases.filter((c) => c.lang === 'en')).toHaveLength(14); expect(cases.every((c) => c.opps.length === 90)).toBe(true); expect(golden.meta.pageErrors).toEqual([]);
  });
  it.each(cases.map((c) => [`${c.lang}/${c.state}`, c] as const))('%s', (_n, c) => {
    const got = json(runCase(c));
    got.forEach((g, i) => {
      const w = c.opps[i];
      expect(g.oid).toBe(w.oid); expect(g.ranked, `${g.oid} ranked`).toEqual(w.ranked); expect(g.excluded, `${g.oid} excluded`).toEqual(w.excluded);
      expect(g.all, `${g.oid} candidates`).toEqual(w.all); expect(g.x, `${g.oid} context`).toEqual(w.x);
    });
  });
});

describe('constants and small helpers', () => {
  const m = golden.misc;
  it('weights, stars, validation', () => {
    expect(RXW_DEF).toEqual(m.rxwDef); expect([...RX_F]).toEqual(m.rxF); expect([...STAR_MIN]).toEqual(m.starMin);
    m.stars.forEach(([s, n]) => expect(starsOf(s as number | null)).toBe(n));
    m.rxwOk.forEach(([w, ok]) => expect(rxwOk(w)).toBe(ok));
  });
  it('tables', () => { expect(RMAX).toEqual({ Conservative: 1, Moderate: 2, Growth: 3, Aggressive: 4 }); /* 2.47: the scale has four levels (RK-01), the oracle had three */ expect(OBJ_FIT).toEqual(m.objFit); expect(REL).toEqual(m.rel); });
  it('fl10', () => { m.fl10.forEach(([v, r]) => expect(fl10(v)).toBe(r)); });
  it('catalog equals PCAT and is a fresh copy each time', () => {
    expect(json(createCatalog())).toEqual(m.pcat); const a = createCatalog(); a[0].avail = false; expect(createCatalog()[0].avail).toBe(true);
  });
  it('kyc per customer', () => { m.kyc.forEach((k, i) => expect(kyc(i)).toEqual(k)); });
  it('signal rules: seeded set and srRuleFor', () => {
    expect(json(SR_STUB)).toEqual(m.sr); const S = createSeed();
    expect(S.OPPS.map((o) => [o.id, srRuleFor(o.type)?.id ?? null])).toEqual(m.srFor);
  });
  it.each(['en', 'id'] as const)('names and money text (%s)', (lang) => {
    const L = golden.langs[lang];
    L.pName.forEach(([code, n]) => expect(pName(createCatalog().find((p) => p.code === code), lang)).toBe(n));
    L.rpm.forEach(([v, s]) => expect(rpm(v as number | null, lang)).toBe(s)); L.rpv.forEach(([v, s]) => expect(rpv(v as number | null, lang)).toBe(s));
  });
});

describe('seeded selections', () => {
  const S = createSeed();
  const env: RxEnv = { lang: 'en', flags: {}, weights: RXW_DEF, catalog: createCatalog(), customers: S.CUS, opps: S.OPPS };
  const sel = applyRxSeed(S, env);
  it('RXSEL equals the oracle', () => { expect(json(sel)).toEqual(golden.misc.rxsel); });
  it('activities and outcomes carry recIds / exp exactly like the oracle', async () => {
    const d = (await import('../../baseline/golden/domain-data.json')).default.data;
    expect(json(S.ACTS)).toEqual(d.acts); expect(json(S.OUTS)).toEqual(d.outs);
  });
});
