// The entity pack switch (rules EN-04, EN-06): pure parts. The flag is stored under its own key with a schema version and a migration; the pack is OFF by default. The key is separate from
// the source status of P4 (`integration`, rule DI-08, schema 1) so that rule stays as it is. Pure.
export const ENT_KEY = 'integration.entities', ENT_SCHEMA = 1, ENT_PERM = 'sig.publish';
export interface EntPack { v: number; on: boolean }
/** Any stored value becomes a valid state; a value that is not valid (damaged, another version) gives OFF and `recovered`. Nothing stored is OFF without a message. */
export function entMigrate(raw: unknown): { on: boolean; recovered: boolean } {
  if (raw == null) return { on: false, recovered: false };
  const o = raw as { v?: unknown; on?: unknown };
  if (typeof raw !== 'object' || Array.isArray(raw) || o.v !== ENT_SCHEMA || typeof o.on !== 'boolean') return { on: false, recovered: true };
  return { on: o.on, recovered: false };
}
export type EntKindCmd = 'ok' | 'denied' | 'nothing';
export interface EntCmd { ok: boolean; kind: EntKindCmd; on: boolean }
/** Turning the pack on or off: refused without the permission of the administrator (nothing changes); nothing when it already is as asked. */
export function entSetPack(cur: boolean, want: boolean, allowed: boolean): EntCmd {
  if (!allowed) return { ok: false, kind: 'denied', on: cur };
  return cur === want ? { ok: false, kind: 'nothing', on: cur } : { ok: true, kind: 'ok', on: want };
}
