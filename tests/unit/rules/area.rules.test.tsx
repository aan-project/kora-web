// Rule guards: the areas of a Signal rule (AR-01 to AR-06; owner decision 2026-11-20). A failing test here means a rule is broken: do not weaken it.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { AREAS, AREA_ALL, areaName, cleanAreas, custArea, defaultAreas, inAreas, isAreaId, ruleAreas, unitArea, userArea } from '../../../src/domain/areas/areas';
import { createSeed } from '../../../src/domain/data/seed';
import { srAction, srCanDecide, srEval, srInit, srMenuItems, srPublishable, srSaveCheck, srSeed, srVisible, srApproveCheck, srKitInit, srKitList, type SrListCtx, type SrRule } from '../../../src/domain/rules';
import type { SrCtx } from '../../../src/domain/rules';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { RXW_DEF } from '../../../src/domain/rx/weights';
import { AreaLabels } from '../../../src/features/rules/AreaLabels';
import { translate } from '../../../src/i18n';

const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const WHO: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni' };
const find = (R: SrRule[], id: string) => R.find((r) => r.id === id) as SrRule;
const withAreas = (id: string, areas: string[], o: Partial<SrRule> = {}): SrRule[] => { const R = srSeed(); Object.assign(find(R, id), { areas }, o); return R; };
const lctx = (rules: SrRule[], role: RoleKey, actor = WHO[role]!): SrListCtx => ({ rules, role, actor, fx: () => false, d: D, lang: 'en' });
const sctx = (rules: SrRule[], role: RoleKey, actor = WHO[role]!): SrCtx => ({ rules, role, actor, lang: 'en', d: D, fx: () => false });

describe('the areas [AR-01]', () => {
  it('[AR-01] the areas are the master data of Core Banking: a fixed list nobody edits; a person has the area of his unit, a customer the area of his RM; the head office is in no area', () => {
    expect(AREAS.map((a) => a.id)).toEqual(['jakarta', 'depok', 'bali', 'bandung', 'surabaya', 'medan', 'makassar', 'semarang', 'yogyakarta', 'malang', 'palembang']);
    expect(isAreaId('bali')).toBe(true); expect(isAreaId('all')).toBe(false); expect(areaName('depok')).toBe('Depok');
    expect(unitArea('Jakarta Selatan')).toBe('jakarta'); expect(unitArea('Depok Margonda')).toBe('depok'); expect(unitArea('Head office')).toBeNull();
    expect(userArea(WHO.sup!)).toBe('jakarta'); expect(userArea(WHO.rm!)).toBe('jakarta'); expect(userArea(WHO.adm!)).toBeNull(); expect(custArea({ rm: WHO.rm! })).toBe('jakarta');
    expect(ruleAreas({})).toEqual([AREA_ALL]); expect(inAreas([AREA_ALL], 'bali')).toBe(true); expect(inAreas(['depok'], 'jakarta')).toBe(false); expect(inAreas(['depok', 'jakarta'], 'jakarta')).toBe(true);
    expect(cleanAreas(['depok', 'x', 'depok', 7])).toEqual(['depok']); expect(cleanAreas(['depok', 'all'])).toEqual(['all']); expect(cleanAreas('depok')).toEqual([]);
  });
});

describe('the area of a rule [AR-02]', () => {
  it('[AR-02] a new rule of an RM, a Branch Manager or Marketing is in their own area; of the Administrator in every area; an RM cannot save another area or several', () => {
    expect(defaultAreas('adm', WHO.adm!)).toEqual(['all']); for (const r of ['rm', 'sup', 'mkt']) expect(defaultAreas(r, WHO[r]!)).toEqual(['jakarta']);
    const R = srSeed(), mk = (role: RoleKey, areas: string[]) => ({ ...(srInit(null, { rules: R, role, actor: WHO[role]!, weights: { ...RXW_DEF } }) as unknown as Record<string, unknown>), areas, name: 'A rule', obj: 'Reach customers.' }) as never;
    expect((srInit(null, { rules: R, role: 'rm', actor: WHO.rm!, weights: { ...RXW_DEF } }) as unknown as { areas: string[] }).areas).toEqual(['jakarta']);
    expect((srInit(null, { rules: R, role: 'adm', actor: WHO.adm!, weights: { ...RXW_DEF } }) as unknown as { areas: string[] }).areas).toEqual(['all']);
    expect(srSaveCheck('save', mk('rm', ['depok']), false, sctx(R, 'rm')).out?.err).toBe('area'); expect(srSaveCheck('save', mk('rm', ['all']), false, sctx(R, 'rm')).out?.err).toBe('area'); expect(srSaveCheck('save', mk('sup', ['jakarta', 'depok']), false, sctx(R, 'sup')).out?.err).toBe('area');
    expect(srSaveCheck('save', mk('rm', ['jakarta']), false, sctx(R, 'rm')).out?.err).toBeUndefined(); expect(srSaveCheck('save', mk('adm', ['depok', 'bali']), false, sctx(R, 'adm')).out?.err).toBeUndefined();
    expect(translate('en', 'sr.e.area')).toBeTruthy(); expect(translate('id', 'sr.e.area')).toBeTruthy();
  });
});

describe('the evaluation [AR-03]', () => {
  it('[AR-03] a rule is evaluated only for the customers of its areas: all or the area of the customers gives the same result, another area evaluates nobody', () => {
    const R = srSeed(), base = srEval(find(R, 'SRL-001'), D, {}, () => false);
    expect(base.evald).toBe(S0.CUS.length);
    const same = srEval({ ...find(R, 'SRL-001'), areas: ['jakarta'] }, D, {}, () => false); expect(same.evald).toBe(base.evald); expect(same.matched).toBe(base.matched);
    const none = srEval({ ...find(R, 'SRL-001'), areas: ['depok'] }, D, {}, () => false); expect(none.evald).toBe(0); expect(none.matched).toBe(0);
    const both = srEval({ ...find(R, 'SRL-001'), areas: ['depok', 'jakarta'] }, D, {}, () => false); expect(both.matched).toBe(base.matched);
  });
});

describe('who sees a rule [AR-04]', () => {
  it('[AR-04] a rule of another area is not seen by an RM, a Branch Manager or Marketing, a rule of their area or of every area is; the Administrator sees all', () => {
    const R = withAreas('SRL-001', ['depok'], {}), r = find(R, 'SRL-001');
    for (const role of ['rm', 'sup', 'mkt'] as RoleKey[]) expect(srVisible(r, role, WHO[role]!), role).toBe(false);
    expect(srVisible(r, 'adm', WHO.adm!)).toBe(true);
    const mine = find(withAreas('SRL-001', ['jakarta', 'depok']), 'SRL-001'); for (const role of ['rm', 'sup', 'mkt'] as RoleKey[]) expect(srVisible(mine, role, WHO[role]!), role).toBe(true);
    expect(srKitList('sr', srKitInit('sr'), lctx(R, 'rm')).map((x) => x.id)).not.toContain('SRL-001'); expect(srKitList('sr', srKitInit('sr'), lctx(R, 'adm')).map((x) => x.id)).toContain('SRL-001');
    const O = srKitInit('sr'); O.f.area = 'depok'; const ids = srKitList('sr', O, lctx(R, 'adm')).map((x) => x.id); expect(ids).toContain('SRL-001'); expect(ids).toContain('SRL-002');   // the filter keeps the rules that list the area and the rules of every area
    O.f.area = 'all'; expect(srKitList('sr', O, lctx(R, 'adm')).map((x) => x.id)).not.toContain('SRL-001');
  });
});

describe('approval by area, and the rules of the Administrator [AR-05]', () => {
  it('[AR-05] a Branch Manager decides only on a proposal of his area and never on a rule made by the Administrator; the Administrator publishes what he made without approval and nothing else that is not approved', () => {
    const R = srSeed(), p = find(R, 'SRL-004');   // the revision of Maya Putri
    expect(srCanDecide(p, 'sup', WHO.sup!)).toBe(true); expect(srAction(p, 'sup', WHO.sup!)).toBe('approve');
    (p.rev as { areas?: string[] }).areas = ['depok']; (p as { areas?: string[] }).areas = ['depok']; expect(srCanDecide(p, 'sup', WHO.sup!)).toBe(false); expect(srApproveCheck('SRL-004', sctx(R, 'sup'))?.toast?.key).toBeTruthy();
    const A = srSeed(), q = find(A, 'SRL-004'); Object.assign(q.rev as object, { ownerRole: 'adm', owner: WHO.adm! });
    expect(srCanDecide(q, 'sup', WHO.sup!)).toBe(false); expect(srApproveCheck('SRL-004', sctx(A, 'sup'))?.toast?.key).toBe('perm.action'); expect(srMenuItems(q, 'sup', WHO.sup!).map((x) => x[0])).not.toContain('srApprove');
    expect(srPublishable(q)).toBe(true); expect(srMenuItems(q, 'adm', WHO.adm!).map((x) => x[0])).toContain('srPublish');   // the Administrator made it: no approval
    const P = srSeed(); expect(srPublishable(find(P, 'SRL-006'))).toBe(false); expect(srMenuItems(find(P, 'SRL-006'), 'adm', WHO.adm!).map((x) => x[0])).not.toContain('srPublish');   // a proposal of the Branch Manager waits for approval
    expect(srAction(q, 'adm', WHO.adm!)).toBeNull();   // not an action for anybody: the Administrator publishes when he wants
  });
  it('[AR-05] only the Administrator publishes from the editor, and only a rule the Administrator made', () => {
    const R = srSeed(), S = srInit(null, { rules: R, role: 'adm', actor: WHO.adm!, weights: { ...RXW_DEF } }) as unknown as Record<string, unknown>; Object.assign(S, { name: 'Admin rule', obj: 'Reach customers.' });
    expect(srSaveCheck('publish', S as never, true, sctx(R, 'adm')).out?.denied).toBeUndefined();
    expect(srSaveCheck('publish', S as never, true, sctx(R, 'rm')).out?.denied).toBe('sig.publish'); expect(srSaveCheck('publish', S as never, true, sctx(R, 'sup')).out?.denied).toBe('sig.publish');
    const E = srInit('SRL-006', { rules: R, role: 'adm', actor: WHO.adm!, weights: { ...RXW_DEF } }); expect(srSaveCheck('publish', E as never, true, sctx(R, 'adm')).out?.denied).toBe('sig.publish');   // a proposal of somebody else
  });
});

describe('the labels of the areas [AR-06]', () => {
  it('[AR-06] every area is the plain text All; two areas are two plain labels (no chip); more are two labels and "N more" with the others as chips in a bubble', () => {
    const html = (areas: string[]) => { const d = document.createElement('div'); d.innerHTML = renderToStaticMarkup(<PrefsProvider><AreaLabels areas={areas} /></PrefsProvider>); return d; };
    expect(html(['all']).textContent).toBe('All'); expect(html(['depok', 'jakarta']).textContent).toBe('Depok, Jakarta'); expect(html(['all']).querySelector('.chip, .ch')).toBeNull(); expect(html(['depok', 'jakarta']).querySelector('.chip, .ch')).toBeNull();
    const many = html(['depok', 'jakarta', 'bali', 'bandung', 'surabaya']); expect(many.querySelector('[data-testid="sr-areas-more"]')!.textContent).toBe('3 more');
    expect(many.textContent).toContain('Bali'); expect(many.textContent).toContain('Bandung'); expect(many.textContent).toContain('Surabaya');   // the bubble is in the page, closed
    for (const k of ['sr.area.all', 'sr.area.more', 'sr.area.moreT', 'sr.th.area', 'sr.f.area', 'sr.area.ph', 'sr.area.hintA', 'sr.area.hintP']) { expect(translate('en', k), k).toBeTruthy(); expect(translate('id', k), k).toBeTruthy(); }
  });
});
