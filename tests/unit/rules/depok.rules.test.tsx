// Rule guards: the demo pack of the branch of Depok (AR-07, AR-08; owner decision 2026-11-20). A failing test here means a rule is broken: do not weaken it.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LG_ACCTS } from '../../../src/domain/auth/authModel';
import { DEMO_IDENTITIES } from '../../../src/domain/auth/identity';
import { custArea, userArea } from '../../../src/domain/areas/areas';
import { DEPOK_RMS, getDepokPack, setDepokPack, syncDepokIdentities, withDepok } from '../../../src/domain/areas/depok';
import { createSeed } from '../../../src/domain/data/seed';
import { createHomeData } from '../../../src/domain/home/data';
import { teamMembers } from '../../../src/domain/roles/access';
import { srEval, srSeed, srVisible, type SrRule } from '../../../src/domain/rules';

beforeEach(() => { localStorage.clear(); syncDepokIdentities(false); });
afterEach(() => { localStorage.clear(); syncDepokIdentities(false); });

describe('the switch of the pack [AR-07]', () => {
  it('[AR-07] the pack is off by default and in the base data: seven people, four accounts, ninety customers with one opportunity each; the browser keeps the switch and a bad value reads off', () => {
    expect(getDepokPack()).toBe(false); expect(DEMO_IDENTITIES.length).toBe(7); expect(LG_ACCTS.length).toBe(4);
    const S = createSeed(); expect(S.CUS.length).toBe(90); expect(S.OPPS.length).toBe(90); expect(createHomeData().seed.CUS.length).toBe(90);
    expect(setDepokPack(true)).toBe(true); expect(getDepokPack()).toBe(true); localStorage.setItem('kora.react.integration.depok', '{"v":9,"on":true}'); expect(getDepokPack()).toBe(false); localStorage.setItem('kora.react.integration.depok', 'x'); expect(getDepokPack()).toBe(false);
    setDepokPack(true); setDepokPack(false); expect(getDepokPack()).toBe(false);
  });
  it('[AR-07] turned on: a Branch Manager and three RMs of Depok are in the identity source and can sign in; turned off: nobody of Depok is left; repeating changes nothing', () => {
    syncDepokIdentities(true); syncDepokIdentities(true);
    expect(DEMO_IDENTITIES.length).toBe(11); expect(LG_ACCTS.length).toBe(6); expect(LG_ACCTS.map((a) => a[0])).toEqual(expect.arrayContaining(['teguh.wibisono', 'dina.marlina']));
    expect(userArea('Teguh Wibisono')).toBe('depok'); for (const rm of DEPOK_RMS) expect(userArea(rm)).toBe('depok'); expect(userArea('Andi Wijaya')).toBe('jakarta'); expect(userArea('Fikri Ramadhan')).toBeNull();
    expect([...teamMembers({}, 'Teguh Wibisono')].sort()).toEqual([...DEPOK_RMS].sort()); expect(teamMembers({}, 'Yohanes Setiawan').length).toBe(4);   // the team of the Jakarta Branch Manager is as before
    syncDepokIdentities(false); expect(DEMO_IDENTITIES.length).toBe(7); expect(LG_ACCTS.length).toBe(4); expect(userArea('Teguh Wibisono')).toBe('jakarta');   // a name nobody knows is read as Jakarta
  });
});

describe('the records of Depok [AR-07]', () => {
  it('[AR-07] twelve customers and twenty opportunities are added after the base ones (no base id changes); four customers have two to four opportunities; their RMs are the RMs of Depok', () => {
    syncDepokIdentities(true); const base = createSeed(), S = withDepok(base);
    expect(base.CUS.length).toBe(90); expect(S.CUS.length).toBe(102); expect(S.OPPS.length).toBe(110); expect(S.CUS.slice(0, 90)).toEqual(base.CUS); expect(S.OPPS.slice(0, 90)).toEqual(base.OPPS);
    const added = S.CUS.slice(90); expect(added.map((c) => c.id)[0]).toBe('CUS-0091'); expect(new Set(added.map((c) => c.id)).size).toBe(12); for (const c of added) { expect(DEPOK_RMS).toContain(c.rm); expect(custArea(c)).toBe('depok'); }
    const per = new Map<string, number>(); for (const o of S.OPPS.slice(90)) per.set(o.cid, (per.get(o.cid) ?? 0) + 1);
    expect([...per.values()].filter((n) => n > 1).length).toBe(4); expect(Math.max(...per.values())).toBe(4); expect(Math.min(...per.values())).toBe(1);
    for (const o of S.OPPS.slice(90)) { expect(S.CUS.find((c) => c.id === o.cid)!.rm).toBe(o.rm); expect(DEPOK_RMS).toContain(o.rm); }
    expect(new Set(S.TXN.map((x) => x.id)).size).toBe(S.TXN.length); expect(S.TXN.length).toBeGreaterThan(base.TXN.length); for (const c of base.CUS) expect(custArea(c)).toBe('jakarta');
  });
  it('[AR-07] a rule of Depok evaluates only the twelve customers of Depok, a rule of Jakarta only the ninety; both with every area; the rule is seen by Depok and not by Jakarta', () => {
    syncDepokIdentities(true); const S = withDepok(createSeed()), D = { CUS: S.CUS, OPPS: S.OPPS, TXN: S.TXN }, R = srSeed(), r = R.find((x) => x.id === 'SRL-001') as SrRule;
    expect(srEval({ ...r, areas: ['depok'] }, D, {}, () => false).evald).toBe(12); expect(srEval({ ...r, areas: ['jakarta'] }, D, {}, () => false).evald).toBe(90); expect(srEval(r, D, {}, () => false).evald).toBe(102);
    const dep = { ...r, areas: ['depok'] } as SrRule;
    expect(srVisible(dep, 'sup', 'Teguh Wibisono')).toBe(true); expect(srVisible(dep, 'rm', 'Dina Marlina')).toBe(true); expect(srVisible(dep, 'sup', 'Yohanes Setiawan')).toBe(false); expect(srVisible(dep, 'rm', 'Andi Wijaya')).toBe(false); expect(srVisible(dep, 'adm', 'Fikri Ramadhan')).toBe(true);
  });
});
