import { describe, expect, it } from 'vitest';
import golden from '../../baseline/golden/permissions.json';
import matrix from '../../baseline/golden/route-role-matrix.json';
import { ACTION_PERMS, ROLES, ROLE_KEYS, isRoleKey } from '../../src/domain/roles/roles';
import { can, inScope, pageAllowed, permOf, teamMembers } from '../../src/domain/roles/access';
import { resolveRoute } from '../../src/app/routing/routes';

/** The permissions the owner added to the Branch Manager on 2026-11-19 (the Approver and the Auditor right): the prototype golden does not have them. */
const HANDED_OVER = ['sig.approve', 'log.view.branch'];
/** The permissions of Marketing (segments, briefs, requests) were removed on 2026-11-20 (the Branch Manager lost the three of the review): the prototype golden still has them. */
const MARKETING_PERMS = ['segment.view', 'segment.create', 'segment.update', 'segment.archive', 'audience.export', 'engagementBrief.view', 'engagementBrief.create', 'engagementBrief.update', 'engagementRequest.submit', 'engagementRequest.review'];
/** RL-10 (2026-12-08): the Branch Manager lost Take Action and Reschedule; the prototype golden still has them. */
const BM_REMOVED = ['opp.take', 'act.manage'];
describe('roles equal the golden permission map', () => {
  it('nav, perms (as set), scope and analytics scope per role', () => {
    for (const k of ROLE_KEYS) {
      const g = (golden.ROLES as Record<string, { nav: string[]; perms: string[]; scope: string; an: string }>)[k]!;
      expect([...ROLES[k].nav.filter((n) => n !== 'help' && n !== 'issues' && n !== 'quiet' && (k === 'adm' || n !== 'catalog'))].sort()).toEqual([...(g.nav as string[])].sort());   // SB-16 (2026-12-02): the same entries as the prototype; their ORDER is the owner's (tests/unit/rules/shell.rules.test.tsx)   // 'help' (HC-01) is not in the prototype   // rule PD-01 (owner decision 2026-11-09): the other roles have Products & rates too
      expect([...ROLES[k].perms].filter((p) => !HANDED_OVER.includes(p)).sort()).toEqual([...g.perms].filter((p) => !MARKETING_PERMS.includes(p) && !(k === 'sup' && BM_REMOVED.includes(p))).sort());   // the oracle has no Approver or Auditor right on the Branch Manager (2026-11-19)
      expect(ROLES[k].scope).toBe(g.scope);
      expect(ROLES[k].an).toBe(g.an);
    }
    expect(ACTION_PERMS.filter((p) => !HANDED_OVER.includes(p))).toEqual(golden.ACTION_PERMS.filter((p: string) => !MARKETING_PERMS.includes(p)));
    expect(new Set(ROLE_KEYS.flatMap((k) => ROLES[k].perms)).size).toBe(29);   // 39 until 2026-11-20: the ten permissions of Marketing were removed;   // 37 + sig.approve and log.view.branch, handed to the Branch Manager on 2026-11-19 (RL-01, RL-02, RL-09);   // 40 until 2026-10-30: sig.approve and sig.audit belonged to the removed roles (RL-01); sig.review went with the maker-checker (RL-02)
  });
});

describe('pageAllowed equals the golden route x role matrix', () => {
  it('every page cell (104)', () => {
    let n = 0;
    for (const [role, rows] of Object.entries(matrix.matrix as Record<string, Record<string, { result: string }>>)) {
      if (role === 'mkt') continue;   // the role was removed (2026-11-20)
      for (const [key, cell] of Object.entries(rows)) {
        const r = resolveRoute('#/' + key, true);
        if (r.kind !== 'page') continue;
        n++;
        // rule PD-01 (owner decision 2026-11-09): Products & rates is open to every role (the prototype matrix had it for the Administrator only)
        expect(pageAllowed(role as never, r.route), `${role} ${key}`).toBe(key === 'catalog' ? true : cell.result === 'ALLOWED');
      }
    }
    expect(n).toBe(75);   // 156 for six roles until 2026-10-30 (RL-01), 104 for four roles until 2026-11-20 (Marketing removed)
  });
});

describe('scenario flags and scope', () => {
  it('actdeny only denies action permissions; restricted spares home', () => {
    expect(can('rm', 'opp.take')).toBe(true);
    expect(can('rm', 'opp.take', { actdeny: true })).toBe(false);
    expect(can('rm', 'opp.view', { actdeny: true })).toBe(true);
    expect(pageAllowed('rm', 'home', { restricted: true })).toBe(true);
    expect(pageAllowed('rm', 'customers', { restricted: true })).toBe(false);
  });
  it('inScope own/team/all/none, noteam drops two RMs', () => {
    expect(inScope('rm', 'Andi Wijaya', 'Andi Wijaya')).toBe(true);
    expect(inScope('rm', 'Rizky Pratama', 'Andi Wijaya')).toBe(false);
    expect(inScope('rm', 'Andi Wijaya', null)).toBe(false);
    expect(teamMembers({ noteam: true })).toEqual(['Andi Wijaya', 'Rizky Pratama']);
    expect(inScope('sup', 'Maya Putri', 'x', { noteam: true })).toBe(false);
    expect(inScope('adm', 'Andi Wijaya', 'Fikri Ramadhan')).toBe(false);
  });
  it('permOf falls back to export; isRoleKey is strict', () => {
    expect(permOf('srPublish')).toBe('sig.publish');
    expect(permOf('take')).toBe('opp.take');
    expect(permOf('nope')).toBe('export');
    expect(isRoleKey('rm')).toBe(true);
    expect(isRoleKey('constructor')).toBe(false);
  });
});
