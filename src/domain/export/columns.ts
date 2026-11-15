// The columns of the Export drawer, grouped for the Choose columns drawer, with the presets Essential / All / My last choice (rules EX-02, EX-03; owner decision 2026-11-08). Pure apart from the
// remembered choice (React key `exp.cols.<kind>`). A kind without a defined grouping (the tables of the workspace) is one group with all its columns and has no Essential preset.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import type { ExpField } from './model.ts';

type Listed = 'opps' | 'acts' | 'cust';
/** group key -> column keys, in the order of the table; the group titles are `ex.g.<group>` */
export const EXP_GROUPS: Record<Listed, Record<string, readonly string[]>> = {
  opps: { customer: ['cid', 'cname', 'seg', 'rm'], opp: ['id', 'type', 'pri', 'score', 'signal', 'evid', 'detected'], status: ['status', 'created', 'expiry', 'updated', 'actst', 'outcome'], rec: ['action', 'nrec', 'toprec', 'rating', 'amount', 'estimate'] },
  acts: { customer: ['cid', 'cname'], activity: ['id', 'title', 'oid', 'otype', 'ch', 'rm', 'req', 'recs', 'notes'], dates: ['created', 'sched', 'done', 'fu'], result: ['status', 'outcome'] },
  cust: { customer: ['id', 'name', 'seg', 'risk', 'aum', 'acct'], rel: ['rm', 'last', 'status', 'opps'] },
};
/** the columns most people want: 12 for opportunities */
export const EXP_ESSENTIAL: Record<Listed, readonly string[]> = {
  opps: ['id', 'cname', 'seg', 'rm', 'signal', 'type', 'pri', 'score', 'status', 'action', 'created', 'expiry'],
  acts: ['id', 'title', 'cname', 'ch', 'rm', 'sched', 'done', 'status', 'outcome'],
  cust: ['id', 'name', 'seg', 'rm', 'aum', 'status', 'opps'],
};
const isListed = (k: string): k is Listed => k === 'opps' || k === 'acts' || k === 'cust';
export type ColGroup<F extends Pick<ExpField, 'k'>> = { g: string; fields: F[] };

export function colGroups<F extends Pick<ExpField, 'k'>>(kind: string, fields: readonly F[]): ColGroup<F>[] {
  if (!isListed(kind)) return [{ g: 'all', fields: [...fields] }];
  const out: ColGroup<F>[] = [];
  for (const [g, keys] of Object.entries(EXP_GROUPS[kind])) { const fs = keys.map((k) => fields.find((f) => f.k === k)).filter((f): f is F => !!f); if (fs.length) out.push({ g, fields: fs }); }
  const known = new Set(Object.values(EXP_GROUPS[kind]).flat()), rest = fields.filter((f) => !known.has(f.k));
  if (rest.length) out.push({ g: 'other', fields: [...rest] });   // a column added later is never lost
  return out;
}

const lastKey = (kind: string) => 'exp.cols.' + kind;
export function loadLastCols(kind: string): Set<string> | null {
  const v = readJSON<unknown>(lastKey(kind), null);
  return Array.isArray(v) && v.every((x) => typeof x === 'string') ? new Set(v as string[]) : null;
}
export function saveLastCols(kind: string, cols: ReadonlySet<string>): void { writeJSON(lastKey(kind), [...cols]); }

/** The columns of a preset (only those the person may export), or null when the preset does not exist for this kind. */
export function colPreset(kind: string, name: 'essential' | 'all' | 'last', fields: readonly Pick<ExpField, 'k' | 'ok'>[]): Set<string> | null {
  const ok = fields.filter((f) => f.ok).map((f) => f.k);
  if (name === 'all') return new Set(ok);
  if (name === 'essential') return isListed(kind) ? new Set(ok.filter((k) => EXP_ESSENTIAL[kind].includes(k))) : null;
  const last = loadLastCols(kind); if (!last) return null;
  return new Set(ok.filter((k) => last.has(k)));
}
