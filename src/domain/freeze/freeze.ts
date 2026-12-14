// The rest period after an outcome (rules FZ-01 to FZ-09, owner decisions 2026-12-02; the code keeps the word freeze): after an RM records an outcome on an opportunity, the daily run does not make a NEW
// opportunity of the same type for the same customer for a number of days that depends on the outcome. The days are a master default per outcome (an Administrator changes it on the page Rest period);
// a Signal rule can have its own days (`g.qp` of the rule: it goes through the approval and the publishing of the rule, FZ-03, FZ-06). It comes on top of the cooldown of the rule (RN-03): the longer wins.
// The state of the master default is one JSON under `kora.react.freeze`; every command is pure and returns the new state.
import { readJSON, removeKey, writeJSON } from '../../lib/reactStorage.ts';
import type { Opportunity, OppType, Outcome } from '../data/types.ts';
import { roleHas } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';

export const FREEZE_KEY = 'freeze', FREEZE_SCHEMA = 1, FREEZE_DECIDE = 'sig.publish';
/** The outcomes that have a freeze (the outcome `converted` the system writes is the freeze of "Customer agreed"). */
export const FREEZE_KEYS = ['interested', 'need_info', 'follow_up', 'no_response', 'not_interested', 'agreed'] as const;
export type FreezeKey = (typeof FREEZE_KEYS)[number];
export type FreezeDays = Partial<Record<FreezeKey, number>>;
/** The days the master default has until an Administrator changes it (rule FZ-02). */
export const FREEZE_DEFAULT: Readonly<Record<FreezeKey, number>> = { interested: 30, need_info: 30, follow_up: 30, no_response: 14, not_interested: 90, agreed: 60 };
export const FREEZE_MAX = 730;

/** Rule FZ-10: the unit a row is written in; the rest period itself is always counted in days. */
export type FreezeUnit = 'd' | 'm' | 'y';
export const FREEZE_UNITS = ['d', 'm', 'y'] as const;
const PER: Readonly<Record<FreezeUnit, number>> = { d: 1, m: 30, y: 365 };
export const unitDays = (n: number, unit: FreezeUnit): number => n * PER[unit];
export type FreezeUnits = Partial<Record<FreezeKey, FreezeUnit>>;
export interface FreezeState { v: number; /** the master default an Administrator changed (a key that is absent has FREEZE_DEFAULT) */ def: FreezeDays; /** rule FZ-10: the rows written in months or years (absent: days) */ unit?: FreezeUnits }
export const emptyFreeze = (): FreezeState => ({ v: FREEZE_SCHEMA, def: {} });

export const freezeKeyOf = (outcome: string): FreezeKey | null => (outcome === 'converted' ? 'agreed' : (FREEZE_KEYS as readonly string[]).includes(outcome) ? (outcome as FreezeKey) : null);
export const okDays = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= FREEZE_MAX;
export const cleanDays = (x: unknown): FreezeDays => { const o: FreezeDays = {}; if (x && typeof x === 'object') for (const k of FREEZE_KEYS) { const n = (x as Record<string, unknown>)[k]; if (okDays(n)) o[k] = n; } return o; };

/** Rule FZ-07: any stored value becomes a valid state (a damaged or newer one is ignored and never breaks the app). */
export function cleanFreeze(raw: unknown): FreezeState {
  const s = emptyFreeze(); if (!raw || typeof raw !== 'object') return s; const r = raw as Partial<FreezeState>;
  if (r.v !== FREEZE_SCHEMA) return s;
  s.def = cleanDays(r.def);
  const unit: FreezeUnits = {};
  for (const k of FREEZE_KEYS) { const u = (r.unit as Record<string, unknown> | undefined)?.[k]; if ((u === 'm' || u === 'y') && freezeDefault(s, k) % PER[u] === 0) unit[k] = u; }
  if (Object.keys(unit).length) s.unit = unit;
  return s;
}
export const loadFreeze = (): FreezeState => cleanFreeze(readJSON<unknown>(FREEZE_KEY, null));
export const saveFreeze = (s: FreezeState): void => { writeJSON(FREEZE_KEY, s); };
export const clearFreeze = (): void => removeKey(FREEZE_KEY);

/** Rule FZ-02: the master default of an outcome. */
export const freezeDefault = (s: FreezeState, k: FreezeKey): number => s.def[k] ?? FREEZE_DEFAULT[k];
/** Rule FZ-10: the number and the unit of a row of the page Rest period. */
export const freezeAmount = (s: FreezeState, k: FreezeKey): { n: number; unit: FreezeUnit } => {
  const days = freezeDefault(s, k), u = s.unit?.[k] ?? 'd', unit: FreezeUnit = days % PER[u] === 0 ? u : 'd';
  return { n: days / PER[unit], unit };
};
/** Rule FZ-03: what a rule says about its own days: absent = it follows the master default. */
export type QpOf = (ruleId: string) => FreezeDays | undefined;
/** The own days of the rules, read from the rule list (the published content of each rule). */
export const qpFromRules = (rules: readonly { id: string; g?: { qp?: FreezeDays } }[]): QpOf => (id) => rules.find((r) => r.id === id)?.g?.qp;
/** Rule FZ-04: the days of an opportunity for an outcome: for every rule that made it, the own days of the rule or else the master default, and the longest counts; an opportunity no rule made has the master default. */
export const freezeDaysOf = (s: FreezeState, o: Pick<Opportunity, 'src'>, k: FreezeKey, qp?: QpOf): number => {
  const ids = [...new Set((o.src?.signals ?? []).map((x) => x.rule))];
  return ids.length ? Math.max(...ids.map((id) => qp?.(id)?.[k] ?? freezeDefault(s, k))) : freezeDefault(s, k);
};
/** True when a rule that made the opportunity has its own days. */
export const freezeOwn = (o: Pick<Opportunity, 'src'>, qp?: QpOf): string[] => [...new Set((o.src?.signals ?? []).map((x) => x.rule))].filter((id) => { const d = qp?.(id); return !!d && Object.keys(d).length > 0; });

const dayN = (iso: string): number => Math.round(Date.parse(iso) / 864e5);
const addDay = (iso: string, n: number): string => new Date((dayN(iso) + n) * 864e5).toISOString().slice(0, 10);
/** The last day the rest period of one outcome lasts for an opportunity (the outcome day plus the days); the customer is offered the type again the day after. */
export const freezeUntil = (s: FreezeState, o: Pick<Opportunity, 'src'>, key: FreezeKey, outDate: string, qp?: QpOf): string => addDay(outDate, freezeDaysOf(s, o, key, qp));

export interface FreezeWin { cid: string; type: OppType; opp: string; key: FreezeKey; until: string }
/** Rule FZ-04: the windows of the outcomes recorded so far: for each customer and opportunity type the one that ends last. */
export function freezeWindows(s: FreezeState, opps: readonly Opportunity[], outs: readonly Pick<Outcome, 'oi' | 'key' | 'date'>[], qp?: QpOf): FreezeWin[] {
  const best = new Map<string, FreezeWin>();
  for (const o of outs) {
    const op = opps[o.oi], k = freezeKeyOf(o.key); if (!op || !k) continue;
    const until = freezeUntil(s, op, k, o.date, qp), id = op.cid + '|' + op.type, cur = best.get(id);
    if (!cur || until > cur.until) best.set(id, { cid: op.cid, type: op.type, opp: op.id, key: k, until });
  }
  return [...best.values()];
}
/** What the daily run reads (rule FZ-05): absent, the run is exactly as before. */
export interface FreezeIn { wins: readonly FreezeWin[] }
export const freezeIn = (s: FreezeState, opps: readonly Opportunity[], outs: readonly Pick<Outcome, 'oi' | 'key' | 'date'>[], qp?: QpOf): FreezeIn => ({ wins: freezeWindows(s, opps, outs, qp) });
/** True while the date is inside a rest period of this customer and type. */
export const frozenOn = (f: FreezeIn | undefined, cid: string, type: OppType, date: string): FreezeWin | null => f?.wins.find((w) => w.cid === cid && w.type === type && date <= w.until) ?? null;

/** Rule FZ-08: the rest period an outcome starts, for the line "Rest until" of the outcome drawer. */
export const freezeOf = (s: FreezeState, op: Opportunity, outcome: Pick<Outcome, 'key' | 'date'>, qp?: QpOf): { key: FreezeKey; days: number; until: string } | null => { const k = freezeKeyOf(outcome.key); return k ? { key: k, days: freezeDaysOf(s, op, k, qp), until: freezeUntil(s, op, k, outcome.date, qp) } : null; };

export type FreezeKind = 'saved' | 'denied' | 'invalid' | 'nothing';
export interface FreezeCmd { ok: boolean; kind: FreezeKind; state: FreezeState }
const out = (kind: FreezeKind, state: FreezeState): FreezeCmd => ({ ok: kind === 'saved', kind, state });
const validAll = (d: FreezeDays): boolean => { const ks = Object.keys(d); return ks.length > 0 && ks.every((k) => (FREEZE_KEYS as readonly string[]).includes(k) && okDays((d as Record<string, unknown>)[k])); };

/** Rule FZ-02: only an Administrator changes the master default. */
export function freezeSetDefaults(s: FreezeState, role: RoleKey, days: FreezeDays, units: FreezeUnits = {}): FreezeCmd {
  if (!roleHas(role, FREEZE_DECIDE)) return out('denied', s);
  if (!validAll(days)) return out('invalid', s);
  const def: FreezeDays = {}; for (const k of FREEZE_KEYS) { const n = days[k] ?? s.def[k]; if (n !== undefined && n !== FREEZE_DEFAULT[k]) def[k] = n; }
  const unit: FreezeUnits = {}; for (const k of FREEZE_KEYS) { const u = units[k] ?? s.unit?.[k]; if (u && u !== 'd' && (def[k] ?? FREEZE_DEFAULT[k]) % PER[u] === 0) unit[k] = u; }
  if (JSON.stringify(def) === JSON.stringify(s.def) && JSON.stringify(unit) === JSON.stringify(s.unit ?? {})) return out('nothing', s);
  return out('saved', { v: s.v, def, ...(Object.keys(unit).length ? { unit } : {}) });
}
