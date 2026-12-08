// M6 slice 6.6d: the Admin Home equals the prototype's homeView() as Fikri Ramadhan for 24 scenario / configuration / language combinations
// (baseline/golden/home-adm.json; fixed clock 10:15; the activity-log card is not part of this slice). The configuration cases change the oracle's brand,
// user directory, catalogue and score weights so that every item of the setup checklist is seen both done and not done.
import { beforeEach, describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/home-adm.json';
import { createSeed } from '../../src/domain/data';
import { admChecks, admDq, brandCustom, brandCustomAny } from '../../src/domain/home/admHome';
import { canon } from './helpers/canon';
import { admInputs, renderAdm } from './helpers/admFixture';

beforeEach(() => { localStorage.clear(); });

describe('golden provenance', () => { it('oracle and no page errors', () => { expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases).toHaveLength(24); }); });

// RL-10 (2026-12-08): the Branch Manager has two permissions fewer than the prototype's (17, not 19)
describe('markup equals homeView()', () => {
  for (const c of golden.cases) {
    it(`${c.name} [${c.fx.join('+')}] (${c.lang})`, () => { expect(canon(renderAdm(c.name, c.lang as 'en' | 'id', c.fx).replace(/\b16 (menus?)/g, '15 $1').replace(/ 17 (permissions|izin)/g, ' 19 $1'))).toBe(canon(c.html)); });   // FZ-09 (2026-12-02): the Administrator has one menu more (Rest period); the oracle counts 15
  }
});

describe('setup checklist', () => {
  const ok = (name: string) => Object.fromEntries(admChecks(admInputs(name)).map((c) => [c[0], c[1]]));
  it('defaults: only the admin, team, rules and catalogue checks are done', () => { expect(ok('base')).toEqual({ brand: false, logo: false, fav: false, admin: true, team: true, rules: true, cat: true, src: false }); });
  it('each change flips exactly its own item', () => {
    expect(ok('brand').brand).toBe(true); expect(ok('logos').logo).toBe(true); expect(ok('fav').fav).toBe(true);
    expect(ok('adminoff').admin).toBe(false); expect(ok('noteam').team).toBe(false); expect(ok('rxw').rules).toBe(false); expect(ok('unav').cat).toBe(false);
  });
  it('an inactive user without a team does not count; the data source is never done', () => { expect(ok('inactive').team).toBe(true); expect(ok('allok').src).toBe(false); expect(Object.values(ok('allok')).filter(Boolean)).toHaveLength(7); });
  it('brandCustom ignores logos and favicon, brandCustomAny does not', () => { const b = admInputs('logos').brand; expect([brandCustom(b), brandCustomAny(b)]).toEqual([false, true]); });
  it('data-quality counts come from the shared data', () => { const q = admDq(createSeed()); expect(Object.values(q).every((n) => Number.isInteger(n) && n >= 0)).toBe(true); });
});
