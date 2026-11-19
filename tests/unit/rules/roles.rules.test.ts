// Rule guards: the roles of the application (RL-01; owner decision 2026-10-30, remove the roles Auditor and Approver; 2026-11-19, their rights go to the Branch Manager). A failing test is a broken rule: do not weaken it.
import { describe, expect, it } from 'vitest';
import { demoUsers, DEMO_PROFILE } from '../../../src/domain/admin/users';
import { LG_ACCTS, lgAcct, parseStoredRole } from '../../../src/domain/auth/authModel';
import { can, pageAllowed } from '../../../src/domain/roles/access';
import { DEMO_USERS, ROLES, ROLE_KEYS, isRoleKey } from '../../../src/domain/roles/roles';
import { demoUsers as dirUsers } from '../../../src/domain/admin/users';

describe('the roles [RL-01]', () => {
  it('[RL-01] the only roles are adm, rm, sup and mkt; Approver and Auditor are not roles, have no account, no directory entry and no permission', () => {
    expect([...ROLE_KEYS].sort()).toEqual(['adm', 'mkt', 'rm', 'sup']); expect(Object.keys(ROLES).sort()).toEqual(['adm', 'mkt', 'rm', 'sup']);
    for (const r of ['apr', 'aud']) { expect(isRoleKey(r), r).toBe(false); expect((ROLES as Record<string, unknown>)[r], r).toBeUndefined(); }
    const perms = new Set(ROLE_KEYS.flatMap((k) => ROLES[k].perms)); expect(perms.has('sig.audit')).toBe(false);
    for (const p of ['sig.approve', 'log.view.branch']) expect(ROLE_KEYS.filter((k) => ROLES[k].perms.includes(p)), p).toEqual(['sup']);   // the Approver and the Auditor right belong to the Branch Manager only (2026-11-19)
    expect(LG_ACCTS.map((a) => a[2]).sort()).toEqual(['adm', 'mkt', 'rm', 'sup']); expect(lgAcct('siti.nurhaliza')).toBeNull(); expect(lgAcct('bambang.hartono')).toBeNull();
    for (const list of [DEMO_USERS.map((u) => u[0]), demoUsers().map((u) => u[0]), dirUsers().map((u) => u[0]), Object.keys(DEMO_PROFILE)]) { expect(list).not.toContain('Siti Nurhaliza'); expect(list).not.toContain('Bambang Hartono'); }
    expect(demoUsers().length).toBe(7);
  });
  it('[RL-01] the Administrator keeps the whole log and publishes, the Branch Manager approves; only the Administrator has log.view.all; a stored role apr or aud is unknown and falls back to RM', () => {
    expect(can('adm', 'log.view.all')).toBe(true); expect(can('adm', 'log.export')).toBe(true);
    for (const raw of ['"apr"', '"aud"']) expect(parseStoredRole(raw)).toEqual({ role: 'rm', note: raw.slice(1, -1) });
    for (const r of ROLE_KEYS) expect(pageAllowed(r, 'home'), r).toBe(true);
  });
});
