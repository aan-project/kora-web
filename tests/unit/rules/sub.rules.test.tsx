// Rule guards: the sub rules of a Branch Manager (AR-05; owner decision 2026-11-20). A failing test here means a rule is broken: do not weaken it.
import { describe, expect, it } from 'vitest';
import { createSeed } from '../../../src/domain/data/seed';
import { srAction, srApproveApply, srApproveCheck, srCanDecide, srMenuItems, srPublishApply, srPublishCheck, srRejectCheck, srSeed, srEval, srSub, srSubstitute, srSubEligible, type SrCtx, type SrRule } from '../../../src/domain/rules';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { translate } from '../../../src/i18n';

const S0 = createSeed(), D = { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN };
const WHO: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni' };
const sctx = (rules: SrRule[], role: RoleKey, actor = WHO[role]!): SrCtx => ({ rules, role, actor, lang: 'en', d: D, fx: () => false });
const find = (R: SrRule[], id: string) => R.find((r) => r.id === id) as SrRule;
const make = (): { R: SrRule[]; sub: SrRule } => { const R = srSeed(); const o = srSub('SRL-004', sctx(R, 'sup')); expect(o.ok, JSON.stringify(o)).toBe(true); return { R, sub: R[R.length - 1]! }; };

describe('the sub rule [AR-05]', () => {
  it('[AR-05] a Branch Manager makes a draft sub rule of a live rule of the Administrator, for his own area; the menu offers it only then', () => {
    const R = srSeed(), r = find(R, 'SRL-004');
    expect(srMenuItems(r, 'sup', WHO.sup!, R).map((x) => x[0])).toContain('srSub');
    expect(srMenuItems(r, 'rm', WHO.rm!, R).map((x) => x[0])).not.toContain('srSub'); expect(srMenuItems(r, 'adm', WHO.adm!, R).map((x) => x[0])).not.toContain('srSub');
    expect(srMenuItems(find(R, 'SRL-005'), 'sup', WHO.sup!, R).map((x) => x[0])).not.toContain('srSub');   // paused: not live
    expect(srMenuItems(find(R, 'SRL-006'), 'sup', WHO.sup!, R).map((x) => x[0])).not.toContain('srSub');   // not a rule of the Administrator
    const { sub } = make();
    expect(sub.parent).toBe('SRL-004'); expect(sub.areas).toEqual(['jakarta']); expect(sub.status).toBe('draft'); expect(sub.owner).toBe(WHO.sup); expect(sub.name).toBe('AUM drop of 7% or more (Jakarta)');
    expect(srSubEligible(find(R, 'SRL-004') as never, [...R, sub], 'jakarta')).toBe(false);   // one sub rule per area
    expect(srSubEligible(find(R, 'SRL-004') as never, [...R, sub], 'depok')).toBe(true);
    expect(srSub('SRL-004', sctx([...R, sub], 'sup')).ok).toBe(false); expect(srSub('SRL-004', sctx(srSeed(), 'rm')).ok).toBe(false);
    for (const k of ['tbl.srSub', 'sr.sub.name', 'sr.sub.note', 'sr.toast.sub', 'sr.e.nosub', 'lg.a.srsub']) { expect(translate('en', k), k).toBeTruthy(); expect(translate('id', k), k).toBeTruthy(); }
  });
});

describe('who decides [AR-05]', () => {
  it('[AR-05] the Administrator approves or rejects a proposed sub rule and then publishes it; a Branch Manager (not even another one) does not', () => {
    const { R, sub } = make(); Object.assign(sub, { status: 'proposed', submitted: { by: WHO.sup, at: '2026-11-20' } });
    expect(srCanDecide(sub, 'adm', WHO.adm!)).toBe(true); expect(srCanDecide(sub, 'sup', 'Another Branch Manager')).toBe(false); expect(srCanDecide(sub, 'sup', WHO.sup!)).toBe(false);
    expect(srAction(sub, 'adm', WHO.adm!)).toBe('approve'); expect(srAction(sub, 'sup', WHO.sup!)).toBeNull();
    expect(srApproveCheck(sub.id, sctx(R, 'sup', 'Another Branch Manager'))).not.toBeNull(); expect(srRejectCheck(sub.id, 'No', sctx(R, 'sup', 'Another Branch Manager'))).not.toBeNull();
    expect(srRejectCheck(sub.id, '', sctx(R, 'adm'))?.touched).toBe(true);   // the reason is required
    expect(srApproveCheck(sub.id, sctx(R, 'adm'))).toBeNull(); srApproveApply(sub.id, sctx(R, 'adm')); expect(sub.status).toBe('approved');
    expect(srPublishCheck(sub.id, true, sctx(R, 'adm'))).toBeNull(); srPublishApply(sub.id, sctx(R, 'adm')); expect(sub.status).toBe('active');
  });
});

describe('the sub rule replaces the parent [AR-05]', () => {
  it('[AR-05] while a sub rule is live its area is taken from the parent; the parent runs in the other areas; a draft or proposed sub rule changes nothing; the customers are never evaluated twice', () => {
    const { R, sub } = make(), parent = find(R, 'SRL-004');
    expect(srSubstitute(R)).toEqual(R);   // draft: nothing changes
    sub.status = 'active';
    const S = srSubstitute(R), p2 = find(S, 'SRL-004');
    expect(p2.areas).not.toContain('jakarta'); expect(p2.areas).toContain('depok'); expect(p2.areas!.length).toBe(10); expect(find(S, sub.id)).toBe(sub);
    expect(srSubstitute([parent, { ...sub, status: 'active' }]).length).toBe(2);
    const before = srEval(parent, D, {}).matched, nowP = srEval(p2, D, {}).matched, nowS = srEval(sub, D, {}).matched;
    expect(nowP).toBe(0); expect(nowS).toBe(before);   // all the demo customers are in Jakarta: the sub rule has them, the parent none
    const all = { ...sub, status: 'active', areas: ['jakarta', 'depok', 'bali', 'bandung', 'surabaya', 'medan', 'makassar', 'semarang', 'yogyakarta', 'malang', 'palembang'] };
    expect(find(srSubstitute([parent, all as SrRule]), 'SRL-004').areas).toEqual(['none']);   // every area is taken: the parent matches nobody
  });
});
