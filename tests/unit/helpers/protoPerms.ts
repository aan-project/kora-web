// For comparisons with the prototype goldens ONLY: the prototype's Branch Manager still had Take Action and Reschedule (removed 2026-12-08, RL-10, guarded in tests/unit/rules/bm.rules.test.tsx).
// The golden fixtures render the old rights, so every other part of the Branch Manager's screens is still compared with the oracle.
import { can, roleHas, type AccessFlags } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';

const OLD_SUP = ['opp.take', 'act.manage'];
export const protoHas = (role: RoleKey, p: string): boolean => (role === 'sup' && OLD_SUP.includes(p)) || roleHas(role, p);
export const protoCan = (role: RoleKey, p: string, f: AccessFlags = {}): boolean => (role === 'sup' && OLD_SUP.includes(p) ? !f.actdeny : can(role, p, f));
