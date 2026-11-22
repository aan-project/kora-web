import { describe, expect, it } from 'vitest';
import { DEMO_PW, LG_ACCTS, decide, lgAcct, lockLeft, parseStoredRole, precheck, requestDelayMs } from '../../src/domain/auth/authModel';

const base = { user: 'andi.wijaya', pw: DEMO_PW, lockLeftSec: 0 };
describe('sign-in model (prototype rules)', () => {
  it('accounts: one per role and the RM Maya Putri; username/email/case', () => {
    expect(LG_ACCTS.length).toBe(4); expect(LG_ACCTS.slice(0, 3).map((a) => a[2])).toEqual(['rm', 'sup', 'adm']); expect(lgAcct('maya.putri')?.role).toBe('rm');   // 6 until 2026-10-30: Approver and Auditor were removed (RL-01); Maya Putri was added on 2026-11-20 (owner request)
    expect(lgAcct(' ANDI.Wijaya@Kora-DEMO.ID ')?.name).toBe('Andi Wijaya');
    expect(lgAcct('nobody')).toBeNull();
    expect(lgAcct(null)).toBeNull();
  });
  it('precheck: lock blocks, required fields, pw scenario', () => {
    expect(precheck(base).kind).toBe('go');
    expect(precheck({ ...base, lockLeftSec: 3 }).kind).toBe('blocked');
    expect(precheck({ ...base, user: ' ', pw: '' })).toEqual({ kind: 'invalid', user: 'required', pw: 'required' });
    expect(precheck({ ...base, flags: { pw: true } })).toEqual({ kind: 'invalid', user: '', pw: 'pwFlag' });
  });
  it('decide: ok, 4 failures, lock on the 5th, scenarios', () => {
    expect(decide(base, 0, 0).kind).toBe('ok');
    expect(decide({ ...base, pw: 'x' }, 3, 0)).toEqual({ kind: 'badpw', fails: 4, lockUntil: null });
    expect(decide({ ...base, pw: 'x' }, 4, 1000)).toEqual({ kind: 'badpw', fails: 0, lockUntil: 61000 });
    expect(decide({ ...base, flags: { invalid: true } }, 0, 0).kind).toBe('badpw');
    expect(decide({ ...base, flags: { timeout: true } }, 0, 0).kind).toBe('timeout');
    expect(requestDelayMs({ timeout: true })).toBe(3500);
    expect(requestDelayMs()).toBe(600);
  });
  it('lockLeft and stored role parsing', () => {
    expect(lockLeft(61000, 1000)).toBe(60);
    expect(lockLeft(500, 1000)).toBe(0);
    expect(parseStoredRole('"adm"')).toEqual({ role: 'adm', note: null });
    expect(parseStoredRole('"zzz"')).toEqual({ role: 'rm', note: 'zzz' });
    expect(parseStoredRole('{bad')).toEqual({ role: 'rm', note: '?' });
    expect(parseStoredRole(null)).toEqual({ role: 'rm', note: null });
  });
});
