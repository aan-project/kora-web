/* Pure sign-in model ported from the prototype (LG_ACCTS, DEMO, lgAcct, login() decision, lgLockLeft, loadRole).
   Prototype demonstration only: NOT production authentication. No storage, no DOM, no timers, no clock reads:
   `now` and persisted values are passed in. Storage keys are kora.react.* (see session/role storage, step 2b). */
import { isRoleKey, type RoleKey } from '../roles/roles.ts';

export const DEMO_PW = 'demo1234';
export const MAX_FAILS = 5;
/** The prototype locks for 60 000 ms (login(): Date.now()+60000), although the EN text lg.locked says 15 minutes. Preserved as-is; logged as a prototype inconsistency. */
export const LOCK_MS = 60000;
export const DEMO_DOMAIN = '@kora-demo.id';

export const LG_ACCTS: readonly (readonly [string, string, RoleKey])[] = [
  ['andi.wijaya', 'Andi Wijaya', 'rm'], ['yohanes.setiawan', 'Yohanes Setiawan', 'sup'],
  ['fikri.ramadhan', 'Fikri Ramadhan', 'adm'],
  // owner request 2026-11-20: Maya Putri can sign in (she has the insurance gap of the certifications, VC-01)
  ['maya.putri', 'Maya Putri', 'rm'],
];

export interface Acct { user: string; email: string; name: string; role: RoleKey }
export interface Sess { name: string; role: string; email: string }

export function lgAcct(v: unknown): Acct | null {
  const s = String(v ?? '').trim().toLowerCase();
  const u = s.endsWith(DEMO_DOMAIN) ? s.slice(0, -DEMO_DOMAIN.length) : s;
  const a = LG_ACCTS.find((x) => x[0] === u);
  return a ? { user: a[0], email: a[0] + DEMO_DOMAIN, name: a[1], role: a[2] } : null;
}

/** Seconds of lock remaining (prototype lgLockLeft); `until` = stored expiry in ms (0 when none). */
export const lockLeft = (until: number, now: number): number => Math.max(0, Math.ceil((until - now) / 1000));

export interface LoginFlags { locked?: boolean; pw?: boolean; timeout?: boolean; error?: boolean; invalid?: boolean }
export interface LoginInput { user: string; pw: string; lockLeftSec: number; flags?: LoginFlags }
/** Field-level validation before the request is sent. `required`/`pwFlag` carry message *kinds*; the UI maps them to i18n. */
export type Precheck = { kind: 'blocked' } | { kind: 'invalid'; user: 'required' | ''; pw: 'required' | 'pwFlag' | '' } | { kind: 'go' };

export function precheck(i: LoginInput): Precheck {
  if (i.flags?.locked || i.lockLeftSec > 0) return { kind: 'blocked' };
  const user = i.user.trim() ? '' : 'required';
  let pw: 'required' | 'pwFlag' | '' = i.pw ? '' : 'required';
  if (!user && !pw && i.flags?.pw) pw = 'pwFlag';
  return user || pw ? { kind: 'invalid', user, pw } : { kind: 'go' };
}

export type Outcome =
  | { kind: 'timeout' } | { kind: 'error' }
  | { kind: 'badpw'; fails: number; lockUntil: number | null }
  | { kind: 'ok'; acct: Acct };

/** Decision made after the 600 ms request (3500 ms when the timeout scenario is on). `fails` = failures so far. */
export function decide(i: LoginInput, fails: number, now: number): Outcome {
  if (i.flags?.timeout) return { kind: 'timeout' };
  if (i.flags?.error) return { kind: 'error' };
  const acct = lgAcct(i.user);
  if (!acct || i.pw !== DEMO_PW || i.flags?.invalid) {
    const n = fails + 1;
    return n >= MAX_FAILS ? { kind: 'badpw', fails: 0, lockUntil: now + LOCK_MS } : { kind: 'badpw', fails: n, lockUntil: null };
  }
  return { kind: 'ok', acct };
}

export const requestDelayMs = (f?: LoginFlags): number => (f?.timeout ? 3500 : 600);

/** Session object stored after sign-in; `roleName` is the translated role name (prototype roleName(acct.role)). */
export const makeSess = (a: Acct, roleName: string): Sess => ({ name: a.name, role: roleName, email: a.email });

/** Prototype loadRole(): null/absent -> rm; valid key -> key; anything else -> rm and a note (the raw value, or '?' when unparseable). */
export function parseStoredRole(raw: string | null): { role: RoleKey; note: string | null } {
  if (raw === null) return { role: 'rm', note: null };
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return { role: 'rm', note: '?' }; }
  if (v === null || v === undefined) return { role: 'rm', note: null };
  if (isRoleKey(v)) return { role: v, note: null };
  return { role: 'rm', note: String(v) };
}
