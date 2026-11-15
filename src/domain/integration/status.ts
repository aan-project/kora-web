// Data & Integration, the status of the source systems (rules DI-01 to DI-09, owner decision 2026-10-27, P4): the connection of each of the five sources, the date of its last successful load,
// its freshness threshold and the data status derived from them (fresh / stale / missing). Pure: the demo date is an argument, nothing reads a clock or the browser; commands return the new state.
// The Signal rules read the age and the availability of their fields from here (`srEval`, `srReady`, the field catalogue of the editor).
import { BASE_TODAY } from '../time.ts';

/** The five sources, in the order the rules always listed them. */
export const INT_SOURCES = ['Core Banking', 'Transaction System', 'CRM', 'WMS', 'Customer Master'] as const;
export type IntName = (typeof INT_SOURCES)[number];
/** Rule UI-09 (P6c stage 3): the optional sources. They are not part of the five of DI-08; a state without them is valid and the source is then connected and fresh like the default of the others. Only the interface of the entity pack shows them. */
export const INT_OPTIONAL = ['Insurance System'] as const;
export const isOptionalSource = (n: string): boolean => (INT_OPTIONAL as readonly string[]).includes(n);
export type IntConn = 'connected' | 'error' | 'disconnected';
export type IntData = 'fresh' | 'stale' | 'missing';
/** Days the data of a source is older than its load: WMS publishes the position of the day before, the others load the data of the day. With the first load one day before the first demo date this gives the data age the constants had (`SR_SRC`: 1, 1, 1, 2, 1). */
export const INT_LAG: Readonly<Record<IntName, number>> = { 'Core Banking': 0, 'Transaction System': 0, CRM: 0, WMS: 1, 'Customer Master': 0 };
export const INT_THR0 = 2, INT_THR_MIN = 1, INT_THR_MAX = 30, INT_SCHEMA = 1, INT_PERM = 'sig.publish', INT_KEY = 'integration';

export interface IntSource { conn: IntConn; /** date of the last successful load, null when it never loaded */ last: string | null; /** freshness threshold in days */ thr: number }
export interface IntState { v: number; src: Record<string, IntSource> }
/** What one source looks like on a date. */
export interface IntRow { name: string; conn: IntConn; last: string | null; age: number; thr: number; data: IntData }

const dayN = (iso: string): number => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
const addDays = (iso: string, n: number): string => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export const intThrOk = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= INT_THR_MIN && n <= INT_THR_MAX;

/** Rule DI-02: all five connected, the data age of the old constants, the default threshold. */
export const intDefault = (): IntState => ({ v: INT_SCHEMA, src: Object.fromEntries(INT_SOURCES.map((n) => [n, { conn: 'connected' as IntConn, last: addDays(BASE_TODAY, -1), thr: INT_THR0 }])) });

const lagOf = (name: string): number => (INT_LAG as Record<string, number>)[name] ?? 0;
/** Age in days of the data of a source on `today` (never negative): the days since its last load plus the lag of the source; a source that never loaded has no age. */
export const intAge = (name: string, last: string | null, today: string): number => (last ? Math.max(0, dayN(today) - dayN(last)) + lagOf(name) : 0);
/** Rule DI-01: disconnected or never loaded = missing; older than the threshold = stale (exactly at the threshold is fresh); otherwise fresh. A source in error keeps its old data and is judged by its age. */
export function intData(name: string, s: IntSource, today: string): IntData {
  if (s.conn === 'disconnected' || !s.last) return 'missing';
  return intAge(name, s.last, today) > s.thr ? 'stale' : 'fresh';
}
export const intRow = (name: string, s: IntSource, today: string): IntRow => ({ name, conn: s.conn, last: s.last, age: intAge(name, s.last, today), thr: s.thr, data: intData(name, s, today) });
export const intRows = (st: IntState, today: string): IntRow[] => INT_SOURCES.map((n) => intRow(n, st.src[n] as IntSource, today));
/** An optional source as stored, or the default (connected, last load the day before the first demo date, the default threshold). */
export const intOptDefault = (): IntSource => ({ conn: 'connected', last: addDays(BASE_TODAY, -1), thr: INT_THR0 });
export const intOptRows = (st: IntState, today: string): IntRow[] => INT_OPTIONAL.map((n) => intRow(n, st.src[n] ?? intOptDefault(), today));
/** The rows as a lookup by source name. */
export const intView = (st: IntState, today: string): Record<string, IntRow> => Object.fromEntries([...intRows(st, today), ...intOptRows(st, today)].map((r) => [r.name, r]));   // rule UI-09: the optional sources are in the lookup (no rule reads one unless it has a scope on policies)
/** True while every source is connected and fresh (the Monitoring card shows nothing then). */
export const intHealthy = (st: IntState, today: string): boolean => intRows(st, today).every((r) => r.conn === 'connected' && r.data === 'fresh');

/** Rule DI-08: any stored value becomes a valid state. A value that is not a valid state (damaged, a newer version) is thrown away and the defaults apply; `recovered` says so. */
export function intMigrate(raw: unknown): { state: IntState; recovered: boolean } {
  if (raw == null) return { state: intDefault(), recovered: false };
  const o = raw as { v?: unknown; src?: unknown };
  const bad = (): { state: IntState; recovered: boolean } => ({ state: intDefault(), recovered: true });
  if (typeof raw !== 'object' || Array.isArray(raw) || o.v !== INT_SCHEMA || !o.src || typeof o.src !== 'object' || Array.isArray(o.src)) return bad();
  const src: Record<string, IntSource> = {};
  for (const n of INT_SOURCES) {
    const x = (o.src as Record<string, Partial<IntSource>>)[n];
    if (!x || typeof x !== 'object' || !['connected', 'error', 'disconnected'].includes(x.conn as string) || !(x.last === null || isDate(x.last)) || !intThrOk(x.thr)) return bad();
    src[n] = { conn: x.conn as IntConn, last: x.last as string | null, thr: x.thr };
  }
  for (const n of INT_OPTIONAL) {   // rule UI-09: a valid optional source is kept, anything else is dropped without a recovery
    const x = (o.src as Record<string, Partial<IntSource>>)[n];
    if (x && typeof x === 'object' && ['connected', 'error', 'disconnected'].includes(x.conn as string) && (x.last === null || isDate(x.last)) && intThrOk(x.thr)) src[n] = { conn: x.conn as IntConn, last: x.last as string | null, thr: x.thr };
  }
  return { state: { v: INT_SCHEMA, src }, recovered: false };
}

export type IntKind = 'ok' | 'denied' | 'unknown' | 'invalid' | 'nothing' | 'down' | 'partial';
export interface IntCmd { ok: boolean; kind: IntKind; state: IntState }
const done = (kind: IntKind, state: IntState): IntCmd => ({ ok: kind === 'ok', kind, state });
const put = (st: IntState, name: string, p: Partial<IntSource>): IntState => ({ ...st, src: { ...st.src, [name]: { ...(st.src[name] as IntSource), ...p } } });
/** An optional source with no stored state is put in the state with its default before a command acts on it. */
const withOpt = (st: IntState, name: string): IntState => (isOptionalSource(name) && !st.src[name] ? { ...st, src: { ...st.src, [name]: intOptDefault() } } : st);
const guard = (st: IntState, name: string, allowed: boolean): IntCmd | null => (!allowed ? done('denied', st) : !st.src[name] ? done('unknown', st) : null);

/** Rule DI-06. Load now: the last load becomes the demo date. A disconnected source cannot load (Restore first); with `partial` the load fails midway: the source goes to error and keeps its old date. */
export function intLoad(st: IntState, name: string, today: string, allowed: boolean, partial = false): IntCmd {
  st = withOpt(st, name);
  const g = guard(st, name, allowed); if (g) return g;
  if ((st.src[name] as IntSource).conn === 'disconnected') return done('down', st);
  return partial ? done('partial', put(st, name, { conn: 'error' })) : done('ok', put(st, name, { conn: 'connected', last: today }));
}
/** Simulate failure: the source is disconnected (its fields are not available). */
export function intFail(st: IntState, name: string, allowed: boolean): IntCmd {
  st = withOpt(st, name);
  const g = guard(st, name, allowed); if (g) return g;
  return (st.src[name] as IntSource).conn === 'disconnected' ? done('nothing', st) : done('ok', put(st, name, { conn: 'disconnected' }));
}
/** Restore: the source is connected again; the date of its last load is not changed, so it can be stale until Load now. */
export function intRestore(st: IntState, name: string, allowed: boolean): IntCmd {
  st = withOpt(st, name);
  const g = guard(st, name, allowed); if (g) return g;
  return (st.src[name] as IntSource).conn === 'connected' ? done('nothing', st) : done('ok', put(st, name, { conn: 'connected' }));
}
/** Freshness threshold: an integer from 1 to 30, anything else is refused and nothing changes. */
export function intSetThr(st: IntState, name: string, value: unknown, allowed: boolean): IntCmd {
  st = withOpt(st, name);
  const g = guard(st, name, allowed); if (g) return g;
  const n = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value;
  if (!intThrOk(n)) return done('invalid', st);
  return (st.src[name] as IntSource).thr === n ? done('nothing', st) : done('ok', put(st, name, { thr: n }));
}

/** The impact of the sources on one evaluated rule: which used source made its customers "cannot be evaluated" and how many. */
export interface IntImpact { rule: string; ver: number; name: string; source: string; cause: 'down' | 'stale'; customers: number; /** rule XS-07: true for external events that wait for a source (the number is events, not customers) */ ext?: true }
/** The snapshot a run keeps (rule DI-05). */
export interface RunInt { at: string; sources: IntRow[]; impact: IntImpact[] }
