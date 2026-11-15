// Profile drawer stats get real values from the app's data, with the same definitions as the other places (nav count, list pages, rules, log). Prototype: profStats().
import { describe, expect, it } from 'vitest';
import { PROF_STAT_KEYS, profStats, type ProfCtx } from '../../src/features/profile/profStats';
import { createHomeData } from '../../src/domain/home/data';
import { navCount } from '../../src/domain/roles/nav';
import { teamMembers } from '../../src/domain/roles/access';
import { aStatus } from '../../src/domain/activities/list';
import { isActive } from '../../src/domain/data/derive';
import { SR_NOFX } from '../../src/domain/rules/eval';
import type { RoleKey } from '../../src/domain/roles/roles';
import { srSeed } from '../../src/domain/rules/seed';

const NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const HD = createHomeData(), S = HD.seed;
const rules = srSeed();
const rulesCtx = (role: RoleKey) => ({ rules, role, actor: NAMES[role]!, fx: SR_NOFX, d: undefined as never, lang: 'en' as const });
const LOG = [{ cat: 'deny' }, { cat: 'biz' }, { cat: 'deny' }, { cat: 'auth' }];
const ctx = (role: RoleKey): ProfCtx => ({ role, sessName: NAMES[role]!, opps: S.OPPS, custs: S.CUS, acts: S.ACTS, mkt: HD.mkt, rules: rulesCtx(role), log: LOG });
const val = (role: RoleKey) => Object.fromEntries(profStats(ctx(role)));

describe('profStats with data', () => {
  it('every role returns its three keys, all with a number', () => {
    for (const role of Object.keys(PROF_STAT_KEYS) as RoleKey[]) {
      const r = profStats(ctx(role));
      expect(r.map((x) => x[0])).toEqual([...PROF_STAT_KEYS[role]]);
      expect(r.every((x) => typeof x[1] === 'number')).toBe(true);
    }
  });
  it('rm: own customers, own active opportunities, activities due now (the same number as the menu badge)', () => {
    const v = val('rm');
    expect(v.cust).toBe(S.CUS.filter((c) => c.rm === NAMES.rm).length);
    expect(v.opp).toBe(S.OPPS.filter((o) => o.rm === NAMES.rm && isActive(o)).length);
    expect(v.due).toBe(navCount('activities', 'rm', NAMES.rm!, S.OPPS, S.ACTS));
    expect(v.cust).toBeGreaterThan(0);
  });
  it('sup: team size, team active opportunities, team overdue activities', () => {
    const v = val('sup'), team = teamMembers();
    expect(v.team).toBe(team.length);
    expect(v.opp).toBe(S.OPPS.filter((o) => team.includes(o.rm) && isActive(o)).length);
    expect(v.over).toBe(S.ACTS.filter((a) => team.includes(a.rm) && aStatus(a) === 'overdue').length);
    expect(profStats({ ...ctx('sup'), noteam: true })[0]![1]).toBe(teamMembers({ noteam: true }).length); // scenario "no team"
  });
  it('mkt: segments, briefs, submitted requests', () => {
    const v = val('mkt');
    expect(v).toEqual({ seg: HD.mkt.segs.length, brief: HD.mkt.briefs.length, req: HD.mkt.reqs.filter((r) => r.status === 'submitted').length });
  });
  it('adm: users, roles, active rules', () => {   // the apr (review queue, all rules) and aud (log entries, denials) variants were removed with the roles on 2026-10-30 (RL-01)
    expect(val('adm').rules).toBe(rules.filter((r) => r.status === 'active').length);
    expect(val('adm').users).toBe(7); expect(val('adm').roles).toBe(4);
  });
  it('a stat whose source is missing is null, the others still compute', () => {
    const r = Object.fromEntries(profStats({ role: 'adm', sessName: null }));
    expect(r).toEqual({ users: 7, roles: 4, rules: null });
  });
});
