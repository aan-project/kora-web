// Freeze after an outcome (rules FZ-01 to FZ-08, owner decision 2026-12-02): after an RM records an outcome on an opportunity, the daily run does not make a NEW opportunity of the same type for the
// same customer for a number of days that depends on the outcome. The days are a master default per outcome (an Administrator changes it); one opportunity can use its own days (an Administrator
// changes it, an RM or a Branch Manager sends a request that an Administrator approves or rejects). The freeze comes on top of the cooldown of the rule (RN-03): the longer of the two wins.
// The state is one JSON under `kora.react.freeze`; every command is pure and returns the new state.
import { readJSON, removeKey, writeJSON } from '../../lib/reactStorage.ts';
import type { Opportunity, OppType, Outcome } from '../data/types.ts';
import { roleHas } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';
import { TODAY } from '../time.ts';

export const FREEZE_KEY = 'freeze', FREEZE_SCHEMA = 1, FREEZE_DECIDE = 'sig.publish', FREEZE_ASK = 'opp.take';
/** The outcomes that have a freeze (the outcome `converted` the system writes is the freeze of "Customer agreed"). */
export const FREEZE_KEYS = ['interested', 'need_info', 'follow_up', 'no_response', 'not_interested', 'agreed'] as const;
export type FreezeKey = (typeof FREEZE_KEYS)[number];
export type FreezeDays = Partial<Record<FreezeKey, number>>;
/** The days the master default has until an Administrator changes it (rule FZ-02). */
export const FREEZE_DEFAULT: Readonly<Record<FreezeKey, number>> = { interested: 30, need_info: 30, follow_up: 30, no_response: 14, not_interested: 90, agreed: 60 };
export const FREEZE_MAX = 730;

export interface FreezeReq { id: string; opp: string; by: string; role: RoleKey; at: string; days: FreezeDays; reason: string; status: 'pending' | 'approved' | 'rejected'; decidedBy?: string; decidedAt?: string }
export interface FreezeState { v: number; /** the master default an Administrator changed (a key that is absent has FREEZE_DEFAULT) */ def: FreezeDays; /** the days of one opportunity, by opportunity id */ opp: Record<string, FreezeDays>; reqs: FreezeReq[] }
export const emptyFreeze = (): FreezeState => ({ v: FREEZE_SCHEMA, def: {}, opp: {}, reqs: [] });

export const freezeKeyOf = (outcome: string): FreezeKey | null => (outcome === 'converted' ? 'agreed' : (FREEZE_KEYS as readonly string[]).includes(outcome) ? (outcome as FreezeKey) : null);
const okDays = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= FREEZE_MAX;
const cleanDays = (x: unknown): FreezeDays => { const o: FreezeDays = {}; if (x && typeof x === 'object') for (const k of FREEZE_KEYS) { const n = (x as Record<string, unknown>)[k]; if (okDays(n)) o[k] = n; } return o; };

/** Rule FZ-07: any stored value becomes a valid state (a damaged or newer one is ignored and never breaks the app). */
export function cleanFreeze(raw: unknown): FreezeState {
  const s = emptyFreeze(); if (!raw || typeof raw !== 'object') return s; const r = raw as Partial<FreezeState>;
  if (r.v !== FREEZE_SCHEMA) return s;
  s.def = cleanDays(r.def);
  if (r.opp && typeof r.opp === 'object') for (const [k, v] of Object.entries(r.opp)) { const d = cleanDays(v); if (Object.keys(d).length) s.opp[k] = d; }
  if (Array.isArray(r.reqs)) s.reqs = r.reqs.filter((q): q is FreezeReq => !!q && typeof q === 'object' && typeof q.id === 'string' && typeof q.opp === 'string' && typeof q.reason === 'string' && ['pending', 'approved', 'rejected'].includes(q.status)).map((q) => ({ ...q, days: cleanDays(q.days) }));
  return s;
}
export const loadFreeze = (): FreezeState => cleanFreeze(readJSON<unknown>(FREEZE_KEY, null));
export const saveFreeze = (s: FreezeState): void => { writeJSON(FREEZE_KEY, s); };
export const clearFreeze = (): void => removeKey(FREEZE_KEY);

/** Rule FZ-02: the master default of an outcome. */
export const freezeDefault = (s: FreezeState, k: FreezeKey): number => s.def[k] ?? FREEZE_DEFAULT[k];
/** Rule FZ-03: the days of an opportunity for an outcome: its own number, else the master default. */
export const freezeDaysOf = (s: FreezeState, oppId: string, k: FreezeKey): number => s.opp[oppId]?.[k] ?? freezeDefault(s, k);
export const freezeCustom = (s: FreezeState, oppId: string): boolean => !!s.opp[oppId] && Object.keys(s.opp[oppId]!).length > 0;

const dayN = (iso: string): number => Math.round(Date.parse(iso) / 864e5);
const addDay = (iso: string, n: number): string => new Date((dayN(iso) + n) * 864e5).toISOString().slice(0, 10);
/** The last day the freeze of one outcome lasts for an opportunity (the outcome day plus the days); the customer is offered the type again the day after. */
export const freezeUntil = (s: FreezeState, o: Pick<Opportunity, 'id'>, key: FreezeKey, outDate: string): string => addDay(outDate, freezeDaysOf(s, o.id, key));

export interface FreezeWin { cid: string; type: OppType; opp: string; key: FreezeKey; until: string }
/** Rule FZ-04: the freeze windows of the outcomes recorded so far: for each customer and opportunity type the one that ends last. */
export function freezeWindows(s: FreezeState, opps: readonly Opportunity[], outs: readonly Pick<Outcome, 'oi' | 'key' | 'date'>[]): FreezeWin[] {
  const best = new Map<string, FreezeWin>();
  for (const o of outs) {
    const op = opps[o.oi], k = freezeKeyOf(o.key); if (!op || !k) continue;
    const until = freezeUntil(s, op, k, o.date), id = op.cid + '|' + op.type, cur = best.get(id);
    if (!cur || until > cur.until) best.set(id, { cid: op.cid, type: op.type, opp: op.id, key: k, until });
  }
  return [...best.values()];
}
/** What the daily run reads (rule FZ-05): absent, the run is exactly as before. */
export interface FreezeIn { wins: readonly FreezeWin[] }
export const freezeIn = (s: FreezeState, opps: readonly Opportunity[], outs: readonly Pick<Outcome, 'oi' | 'key' | 'date'>[]): FreezeIn => ({ wins: freezeWindows(s, opps, outs) });
/** True while the date is inside a freeze of this customer and type. */
export const frozenOn = (f: FreezeIn | undefined, cid: string, type: OppType, date: string): FreezeWin | null => f?.wins.find((w) => w.cid === cid && w.type === type && date <= w.until) ?? null;

/** The outcome of an opportunity, newest first, for the line "Frozen until" of the outcome drawer (rule FZ-08). */
export const freezeOf = (s: FreezeState, op: Opportunity, outcome: Pick<Outcome, 'key' | 'date'>): { key: FreezeKey; days: number; until: string } | null => { const k = freezeKeyOf(outcome.key); return k ? { key: k, days: freezeDaysOf(s, op.id, k), until: freezeUntil(s, op, k, outcome.date) } : null; };

export type FreezeKind = 'saved' | 'requested' | 'approved' | 'rejected' | 'denied' | 'invalid' | 'nothing' | 'missing';
export interface FreezeCmd { ok: boolean; kind: FreezeKind; state: FreezeState; req?: FreezeReq }
const out = (kind: FreezeKind, state: FreezeState, req?: FreezeReq): FreezeCmd => ({ ok: ['saved', 'requested', 'approved', 'rejected'].includes(kind), kind, state, ...(req ? { req } : {}) });
const validAll = (d: FreezeDays): boolean => { const ks = Object.keys(d); return ks.length > 0 && ks.every((k) => (FREEZE_KEYS as readonly string[]).includes(k) && okDays((d as Record<string, unknown>)[k])); };

/** Rule FZ-02: an Administrator changes the master default. */
export function freezeSetDefaults(s: FreezeState, role: RoleKey, days: FreezeDays): FreezeCmd {
  if (!roleHas(role, FREEZE_DECIDE)) return out('denied', s);
  if (!validAll(days)) return out('invalid', s);
  const def: FreezeDays = {}; for (const k of FREEZE_KEYS) { const n = days[k] ?? s.def[k]; if (n !== undefined && n !== FREEZE_DEFAULT[k]) def[k] = n; }
  if (JSON.stringify(def) === JSON.stringify(s.def)) return out('nothing', s);
  return out('saved', { ...s, def });
}
/** Rule FZ-03: an Administrator sets the days of one opportunity (a number equal to the master default clears it). */
export function freezeSetOpp(s: FreezeState, role: RoleKey, oppId: string, days: FreezeDays): FreezeCmd {
  if (!roleHas(role, FREEZE_DECIDE)) return out('denied', s);
  if (!validAll(days)) return out('invalid', s);
  const next: FreezeDays = { ...s.opp[oppId] }; for (const k of FREEZE_KEYS) if (days[k] !== undefined) { if (days[k] === freezeDefault(s, k)) delete next[k]; else next[k] = days[k]; }
  const opp = { ...s.opp }; if (Object.keys(next).length) opp[oppId] = next; else delete opp[oppId];
  if (JSON.stringify(opp[oppId] ?? {}) === JSON.stringify(s.opp[oppId] ?? {})) return out('nothing', s);
  return out('saved', { ...s, opp });
}
const nextReqId = (s: FreezeState): string => 'FRQ-' + String(s.reqs.reduce((m, q) => Math.max(m, Number(q.id.slice(4)) || 0), 0) + 1).padStart(4, '0');
/** Rule FZ-06: an RM or a Branch Manager asks for other days for one opportunity; a reason is required and nothing changes until an Administrator approves. */
export function freezeRequest(s: FreezeState, role: RoleKey, by: string, oppId: string, days: FreezeDays, reason: string, at: string = TODAY): FreezeCmd {
  if (!roleHas(role, FREEZE_ASK) || roleHas(role, FREEZE_DECIDE)) return out('denied', s);
  const diff: FreezeDays = {};
  for (const k of FREEZE_KEYS) if (days[k] !== undefined && days[k] !== freezeDaysOf(s, oppId, k)) diff[k] = days[k];
  if (!validAll(days) || !reason.trim()) return out('invalid', s);
  if (!Object.keys(diff).length) return out('nothing', s);
  const req: FreezeReq = { id: nextReqId(s), opp: oppId, by, role, at, days: diff, reason: reason.trim(), status: 'pending' };
  return out('requested', { ...s, reqs: [...s.reqs, req] }, req);
}
/** Rule FZ-06: an Administrator approves (the days of the request become the days of the opportunity) or rejects a request. */
export function freezeDecide(s: FreezeState, role: RoleKey, id: string, approve: boolean, by: string, at: string = TODAY): FreezeCmd {
  if (!roleHas(role, FREEZE_DECIDE)) return out('denied', s);
  const q = s.reqs.find((x) => x.id === id); if (!q) return out('missing', s);
  if (q.status !== 'pending') return out('nothing', s);
  const decided: FreezeReq = { ...q, status: approve ? 'approved' : 'rejected', decidedBy: by, decidedAt: at };
  let next: FreezeState = { ...s, reqs: s.reqs.map((x) => (x.id === id ? decided : x)) };
  if (approve) { const c = freezeSetOpp(next, role, q.opp, q.days); next = c.state; }
  return out(approve ? 'approved' : 'rejected', next, decided);
}
export const freezePending = (s: FreezeState): FreezeReq[] => s.reqs.filter((q) => q.status === 'pending');
