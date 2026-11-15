// External signals (rules XS-01 to XS-15, owner decision 2026-10-28, P5): events that arrive from the systems the client already runs (WMS, CRM, ...) are mapped to Kora signal and opportunity types,
// labelled with their source, merged with the signals of the Kora rules into the same opportunity, judged like a rule and answered with an outbound message. Kora never edits the rule or the alert in the
// source system. Pure: no React, no DOM, no storage, no clock (the demo date is an argument), the input is never mutated; commands return the new state and what happened.
import type { OppType, Priority } from '../data/types.ts';
import { INT_SOURCES } from './status.ts';

export const XS_KEY = 'external', XS_SCHEMA = 1, XS_PERM = 'sig.publish', XS_STALE0 = 3, XS_STALE_MIN = 1, XS_STALE_MAX = 30;
/** The five opportunity types of Kora: both the signal type and the opportunity type of a mapping come from this list. */
export const XS_TYPES: readonly OppType[] = ['investment', 'maturity', 'inactivity', 'retention', 'campaign'];
export const XS_SEVS: readonly Priority[] = ['high', 'medium', 'low'];
export type XsOrigin = 'rule' | 'external';
export const XS_ORIGINS: readonly XsOrigin[] = ['rule', 'external'];

/** XS-01: one event from a source system. `at` is the day it happened, `recv` the demo day Kora received it. */
export interface ExtEvent { id: string; source: string; ref: string; cid: string; code: string; at: string; recv: string; summary: string; /** the number the source reports (days to maturity, percent of the drop, days without a transaction, idle days); optional, a whole number 0 to 3650 */ n?: number }
/** The fact of the rules that an event of this opportunity type carries in `n`, so that an opportunity made by an event alone shows the right number (a rule signal keeps its own facts). */
export const xsFactKey = (type: OppType): string | null => ({ maturity: 'maturity_days', retention: 'aum_drop_pct', inactivity: 'days_since_txn', investment: 'idle_days' } as Record<string, string>)[type] ?? null;
/** XS-02: how an event code of a source becomes a Kora signal. `ver` rises with every change (performance is kept per version, like a rule). */
export interface ExtMapping { key: string; source: string; code: string; sigType: OppType; oppType: OppType; sev: Priority; active: boolean; ver: number }
export type OutKind = 'action' | 'outcome';
export type OutStatus = 'sent' | 'failed' | 'retried';
/** XS-10: one message back to a source: the Action or the Outcome (`rec` is its id) of an opportunity that carries the signal `ref` of that source. */
export interface OutMsg { id: string; source: string; ref: string; opp: string; kind: OutKind; rec: string; at: string; status: OutStatus; tries: number }
export interface ExtState { v: number; events: ExtEvent[]; maps: ExtMapping[]; prio: XsOrigin[]; stale: number; out: OutMsg[] }

/** What a run needs from the state: the events, the mappings, the priority, the freshness, and what earlier runs already consumed. */
export interface XsRunIn { events: readonly ExtEvent[]; maps: readonly ExtMapping[]; prio: readonly XsOrigin[]; stale: number; done: readonly string[]; keys: readonly string[] }
export type XsWhy = 'created' | 'active' | 'cooldown' | 'dupe' | 'stale' | 'unknown';
export interface XsConsumed { id: string; why: XsWhy }
/** The external part of a run record. `unmapped`, `down` and `deferred` are the events still waiting after the run; the others are counts of this run. */
export interface XsRunSum { processed: number; merged: number; dedupe: number; stale: number; unmapped: number; down: number; unknown: number; skipped: number; deferred: number; consumed: XsConsumed[] }

export const xsKey = (source: string, code: string): string => 'EXT:' + source + ':' + code;
/** XS-04: the identity of an event across runs (the same source and the same external reference). */
export const xsEvKey = (e: Pick<ExtEvent, 'source' | 'ref'>): string => e.source + '|' + e.ref;
export const xsLabel = (m: Pick<ExtMapping, 'source' | 'code'>): string => m.source + ' · ' + m.code;
export const isXsKey = (rule: string): boolean => rule.startsWith('EXT:');
const dayN = (iso: string): number => Math.round(Date.parse(iso + 'T00:00:00Z') / 864e5);
const addDays = (iso: string, n: number): string => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
/** XS-06: days from the event to the run date (never negative). */
export const xsAge = (e: Pick<ExtEvent, 'at'>, today: string): number => Math.max(0, dayN(today) - dayN(e.at));
export const xsStaleOk = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= XS_STALE_MIN && n <= XS_STALE_MAX;
/** The order events are processed in: the day received, then the id. */
export const xsOrder = (a: ExtEvent, b: ExtEvent): number => (a.recv < b.recv ? -1 : a.recv > b.recv ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** XS-05: the position of an origin in the priority list (a smaller number comes first). */
export const xsRank = (prio: readonly XsOrigin[], o: XsOrigin): number => { const i = prio.indexOf(o); return i < 0 ? prio.length : i; };

/** XS-02: the two mappings that exist from the start; WMS_AUM_DROP has none on purpose, so the demo events show the queue "Unmapped". */
export const XS_DEFAULT_MAPS: readonly ExtMapping[] = [
  { key: xsKey('WMS', 'WMS_MATURITY'), source: 'WMS', code: 'WMS_MATURITY', sigType: 'maturity', oppType: 'maturity', sev: 'high', active: true, ver: 1 },
  { key: xsKey('CRM', 'CRM_CAMPAIGN_RESP'), source: 'CRM', code: 'CRM_CAMPAIGN_RESP', sigType: 'inactivity', oppType: 'inactivity', sev: 'medium', active: true, ver: 1 },
];
export const xsDefault = (): ExtState => ({ v: XS_SCHEMA, events: [], maps: XS_DEFAULT_MAPS.map((m) => ({ ...m })), prio: [...XS_ORIGINS], stale: XS_STALE0, out: [] });

/** XS-01: the 12 demo events, relative to the demo day they are received on: 5 CRM campaign responses, 4 WMS maturities, 3 WMS AUM drops. Among them one repeated delivery (same reference), one old event, one unknown
 * customer and one for a customer that already has an active opportunity of that type. Deterministic: the same day gives the same events. */
export function xsDemoEvents(today: string): ExtEvent[] {
  const e = (n: number, source: string, code: string, cid: string, ago: number, ref: string, summary: string, val: number): ExtEvent => ({ id: 'XEV-' + String(n).padStart(3, '0'), source, ref, cid, code, at: addDays(today, -ago), recv: today, summary, n: val });
  return [
    e(1, 'CRM', 'CRM_CAMPAIGN_RESP', 'CUS-0001', 1, 'CRM-CMP-2101', 'Campaign "Q4 Savings Boost": no reply to the offer after 5 days', 33),
    e(2, 'CRM', 'CRM_CAMPAIGN_RESP', 'CUS-0005', 1, 'CRM-CMP-2102', 'Campaign "Q4 Savings Boost": opened the message, no reply', 41),
    e(3, 'CRM', 'CRM_CAMPAIGN_RESP', 'CUS-0013', 2, 'CRM-CMP-2103', 'Campaign "Q4 Savings Boost": no reply to the offer after 5 days', 36),
    e(4, 'CRM', 'CRM_CAMPAIGN_RESP', 'CUS-0014', 0, 'CRM-CMP-2104', 'Campaign "Q4 Savings Boost": declined the call back', 31),
    e(5, 'CRM', 'CRM_CAMPAIGN_RESP', 'CUS-0016', 3, 'CRM-CMP-2105', 'Campaign "Q4 Savings Boost": no reply to the offer after 5 days', 44),
    e(6, 'WMS', 'WMS_MATURITY', 'CUS-0008', 1, 'WMS-MAT-3101', 'Time deposit matures in 12 days', 12),
    e(7, 'WMS', 'WMS_MATURITY', 'CUS-0010', 1, 'WMS-MAT-3102', 'Time deposit matures in 9 days', 9),
    e(8, 'WMS', 'WMS_MATURITY', 'CUS-0002', 2, 'WMS-MAT-3103', 'Time deposit matures in 15 days', 15),
    e(9, 'WMS', 'WMS_MATURITY', 'CUS-0019', 5, 'WMS-MAT-3104', 'Time deposit matures in 21 days', 21),
    e(10, 'WMS', 'WMS_AUM_DROP', 'CUS-0004', 1, 'WMS-AUM-4101', 'Assets under management fell 11% in the week', 11),
    e(11, 'WMS', 'WMS_AUM_DROP', 'CUS-0099', 1, 'WMS-AUM-4102', 'Assets under management fell 9% in the week', 9),
    e(12, 'CRM', 'CRM_CAMPAIGN_RESP', 'CUS-0013', 2, 'CRM-CMP-2103', 'Campaign "Q4 Savings Boost": no reply to the offer after 5 days (delivered again)', 36),
  ];
}

/** Rule XS-15: the one extra event a negative scenario brings: a code with no mapping, a repeated delivery, an old event, an unknown customer. Fixed ids (idempotent). */
export function xsScenarioEvent(kind: 'nomap' | 'dup' | 'stale' | 'unknown', today: string): ExtEvent {
  const e = (n: number, source: string, code: string, cid: string, ago: number, ref: string, summary: string): ExtEvent => ({ id: 'XEV-' + n, source, ref, cid, code, at: addDays(today, -ago), recv: today, summary });
  return kind === 'nomap' ? e(901, 'WMS', 'WMS_NEW_CODE', 'CUS-0003', 1, 'WMS-NEW-5101', 'New alert code that nobody mapped yet')
    : kind === 'dup' ? e(902, 'CRM', 'CRM_CAMPAIGN_RESP', 'CUS-0001', 1, 'CRM-CMP-2101', 'Campaign "Q4 Savings Boost": no reply (delivered again)')
    : kind === 'stale' ? e(903, 'CRM', 'CRM_CAMPAIGN_RESP', 'CUS-0014', 9, 'CRM-CMP-5103', 'Campaign "Q4 Savings Boost": no reply, event from last week')
    : e(904, 'WMS', 'WMS_MATURITY', 'CUS-0098', 1, 'WMS-MAT-5104', 'Time deposit matures in 10 days (customer not in Kora)');
}

/* ---------------- validation ---------------- */
export type XsMapErr = 'source' | 'code' | 'sigType' | 'oppType' | 'sev';
/** XS-02: the first error of a mapping, or null. A code is capital letters, digits and underscores, 2 to 40 characters. */
export function xsMapErr(m: { source?: unknown; code?: unknown; sigType?: unknown; oppType?: unknown; sev?: unknown }): XsMapErr | null {
  if (typeof m.source !== 'string' || !(INT_SOURCES as readonly string[]).includes(m.source)) return 'source';
  if (typeof m.code !== 'string' || !/^[A-Z0-9_]{2,40}$/.test(m.code)) return 'code';
  if (!(XS_TYPES as readonly unknown[]).includes(m.sigType)) return 'sigType';
  if (!(XS_TYPES as readonly unknown[]).includes(m.oppType)) return 'oppType';
  if (!(XS_SEVS as readonly unknown[]).includes(m.sev)) return 'sev';
  return null;
}
export type XsEvErr = 'source' | 'ref' | 'cid' | 'code' | 'at' | 'recv' | 'summary' | 'id' | 'n';
/** XS-01: an event of an outside system becomes a valid event or the name of its first bad field. The code is read in capitals; text is trimmed. */
export function xsNormalize(raw: Partial<Record<keyof ExtEvent, unknown>>): { ok: true; ev: ExtEvent } | { ok: false; err: XsEvErr } {
  const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
  const ev: ExtEvent = { id: s(raw.id), source: s(raw.source), ref: s(raw.ref), cid: s(raw.cid), code: s(raw.code).toUpperCase(), at: s(raw.at), recv: s(raw.recv), summary: s(raw.summary) };
  if (!ev.id) return { ok: false, err: 'id' };
  if (!(INT_SOURCES as readonly string[]).includes(ev.source)) return { ok: false, err: 'source' };
  if (!ev.ref || ev.ref.length > 60) return { ok: false, err: 'ref' };
  if (!/^CUS-\d{4}$/.test(ev.cid)) return { ok: false, err: 'cid' };
  if (!/^[A-Z0-9_]{2,40}$/.test(ev.code)) return { ok: false, err: 'code' };
  if (!isDate(ev.at)) return { ok: false, err: 'at' };
  if (!isDate(ev.recv) || ev.recv < ev.at) return { ok: false, err: 'recv' };
  if (!ev.summary || ev.summary.length > 200) return { ok: false, err: 'summary' };
  if (raw.n !== undefined && raw.n !== null) { if (typeof raw.n !== 'number' || !Number.isInteger(raw.n) || raw.n < 0 || raw.n > 3650) return { ok: false, err: 'n' }; ev.n = raw.n; }
  return { ok: true, ev };
}

/* ---------------- what earlier runs consumed ---------------- */
/** XS-04: the ids of the events earlier runs consumed and the keys they claimed (a stale, unknown or repeated event claims nothing). */
export function xsPast(events: readonly ExtEvent[], runs: readonly { ext?: XsRunSum }[]): { done: string[]; keys: string[] } {
  const done = new Set<string>(), keys = new Set<string>(), by = new Map(events.map((e) => [e.id, e] as const));
  runs.forEach((r) => (r.ext?.consumed ?? []).forEach((c) => { done.add(c.id); const e = by.get(c.id); if (e && (c.why === 'created' || c.why === 'active' || c.why === 'cooldown')) keys.add(xsEvKey(e)); }));
  return { done: [...done].sort(), keys: [...keys].sort() };
}
/** The input of a run for a state and the runs so far. */
export const xsRunIn = (st: ExtState, runs: readonly { ext?: XsRunSum }[]): XsRunIn => ({ events: st.events, maps: st.maps, prio: st.prio, stale: st.stale, ...xsPast(st.events, runs) });
/** The summary of a run completed by a second pass of the same day (Confirm, Process now): counts add up, the waiting numbers are the latest. */
export function xsMergeSum(a: XsRunSum | undefined, b: XsRunSum | undefined): XsRunSum | undefined {
  if (!a || !b) return a ?? b;
  return { processed: a.processed + b.processed, merged: a.merged + b.merged, dedupe: a.dedupe + b.dedupe, stale: a.stale + b.stale, unknown: a.unknown + b.unknown, skipped: a.skipped + b.skipped, unmapped: b.unmapped, down: b.down, deferred: b.deferred, consumed: [...a.consumed, ...b.consumed] };
}
/** XS-02 and XS-07: the events still waiting, with the reason: no mapping, the mapping is off, or the source is not connected. */
export type XsWait = 'nomap' | 'inactive' | 'down';
export interface XsQueueRow { ev: ExtEvent; why: XsWait }
export function xsQueue(events: readonly ExtEvent[], maps: readonly ExtMapping[], done: readonly string[], downSources: ReadonlySet<string>): XsQueueRow[] {
  const gone = new Set(done);
  return events.filter((e) => !gone.has(e.id)).slice().sort(xsOrder).flatMap((ev): XsQueueRow[] => {
    const m = maps.find((z) => z.source === ev.source && z.code === ev.code);
    if (!m) return [{ ev, why: 'nomap' }];
    if (!m.active) return [{ ev, why: 'inactive' }];
    return downSources.has(ev.source) ? [{ ev, why: 'down' }] : [];
  });
}

/* ---------------- commands ---------------- */
export type XsKind = 'ok' | 'denied' | 'invalid' | 'nothing' | 'conflict';
export interface XsCmd { ok: boolean; kind: XsKind; state: ExtState; /** the field or value that was refused */ err?: string; /** how many events or messages were added */ n?: number }
const done = (kind: XsKind, state: ExtState, x: Partial<XsCmd> = {}): XsCmd => ({ ok: kind === 'ok', kind, state, ...x });

/** XS-01: the Administrator receives the demo events. Events already there (by id) are not added again; nothing changes then. */
export function xsReceiveDemo(st: ExtState, today: string, allowed: boolean): XsCmd {
  if (!allowed) return done('denied', st);
  const have = new Set(st.events.map((e) => e.id)), add = xsDemoEvents(today).filter((e) => !have.has(e.id));
  return add.length ? done('ok', { ...st, events: [...st.events, ...add] }, { n: add.length }) : done('nothing', st);
}
export interface XsMapInput { source: string; code: string; sigType: string; oppType: string; sev: string; active: boolean; /** the version the editor saw (0 for a new mapping): a different one now is a conflict */ expect: number }
/** XS-02: create or change a mapping. Refused: no permission, not valid, conflict (the mapping changed since the editor opened). The version rises with every change; saving the same values changes nothing. */
export function xsMap(st: ExtState, inp: XsMapInput, allowed: boolean, forceConflict = false): XsCmd {
  if (!allowed) return done('denied', st);
  const err = xsMapErr(inp); if (err) return done('invalid', st, { err });
  const key = xsKey(inp.source, inp.code), old = st.maps.find((m) => m.key === key);
  if (forceConflict || (old ? old.ver : 0) !== inp.expect) return done('conflict', st);
  const next: ExtMapping = { key, source: inp.source, code: inp.code, sigType: inp.sigType as OppType, oppType: inp.oppType as OppType, sev: inp.sev as Priority, active: inp.active, ver: (old?.ver ?? 0) + 1 };
  if (old && old.sigType === next.sigType && old.oppType === next.oppType && old.sev === next.sev && old.active === next.active) return done('nothing', st);
  return done('ok', { ...st, maps: old ? st.maps.map((m) => (m.key === key ? next : m)) : [...st.maps, next] });
}
/** XS-09: Pause (and Resume) switch the mapping off and on in Kora; the rule or alert in the source system is not touched. */
export function xsPause(st: ExtState, key: string, active: boolean, allowed: boolean): XsCmd {
  if (!allowed) return done('denied', st);
  const old = st.maps.find((m) => m.key === key); if (!old) return done('invalid', st, { err: 'key' });
  if (old.active === active) return done('nothing', st);
  return done('ok', { ...st, maps: st.maps.map((m) => (m.key === key ? { ...m, active, ver: m.ver + 1 } : m)) });
}
/** XS-05: the order of the sources. It must hold each origin exactly once. */
export function xsSetPrio(st: ExtState, order: readonly string[], allowed: boolean): XsCmd {
  if (!allowed) return done('denied', st);
  if (order.length !== XS_ORIGINS.length || !XS_ORIGINS.every((o) => order.includes(o))) return done('invalid', st, { err: 'prio' });
  return order.every((o, i) => st.prio[i] === o) ? done('nothing', st) : done('ok', { ...st, prio: order as XsOrigin[] });
}
/** XS-06: the freshness in days, a whole number 1 to 30 (a string of digits is read as a number). */
export function xsSetStale(st: ExtState, value: unknown, allowed: boolean): XsCmd {
  if (!allowed) return done('denied', st);
  const n = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value.trim()) : value;
  if (!xsStaleOk(n)) return done('invalid', st, { err: 'stale' });
  return st.stale === n ? done('nothing', st) : done('ok', { ...st, stale: n });
}

/* ---------------- outbound (XS-10) ---------------- */
interface OutSrc { opps: readonly { id: string; src?: { signals: readonly { origin?: string; source?: string; ref?: string }[] } }[]; acts: readonly { id: string; oi: number }[]; outs: readonly { id: string; oi: number }[] }
const outKey = (m: Pick<OutMsg, 'kind' | 'rec' | 'source' | 'ref'>): string => m.kind + '|' + m.rec + '|' + m.source + '|' + m.ref;
/** The messages an Action or Outcome now needs: one per Action or Outcome and per external signal (source and reference) of its opportunity, in order. Pure; `fail` makes the new messages fail (the scenario). Same state back when nothing is missing. */
export function xsOutbound(st: ExtState, d: OutSrc, today: string, fail = false): ExtState {
  const have = new Set(st.out.map(outKey)), add: OutMsg[] = [];
  const mk = (kind: OutKind, rec: string, oi: number): void => {
    const o = d.opps[oi]; if (!o?.src) return;
    o.src.signals.forEach((g) => {
      if (g.origin !== 'external' || !g.source || !g.ref) return;
      const m = { kind, rec, source: g.source, ref: g.ref }, k = outKey(m); if (have.has(k)) return; have.add(k);
      add.push({ id: 'MSG-' + String(st.out.length + add.length + 1).padStart(3, '0'), source: g.source, ref: g.ref, opp: o.id, kind, rec, at: today, status: fail ? 'failed' : 'sent', tries: 1 });
    });
  };
  d.acts.forEach((a) => mk('action', a.id, a.oi)); d.outs.forEach((u) => mk('outcome', u.id, u.oi));
  return add.length ? { ...st, out: [...st.out, ...add] } : st;
}
/** XS-10: an Administrator retries a failed message. It becomes `retried`; with `fail` (the scenario) it fails again and the attempts count up. Only a failed message can be retried. */
export function xsRetry(st: ExtState, id: string, allowed: boolean, fail = false): XsCmd {
  if (!allowed) return done('denied', st);
  const m = st.out.find((x) => x.id === id); if (!m) return done('invalid', st, { err: 'id' });
  if (m.status !== 'failed') return done('nothing', st);
  return done(fail ? 'conflict' : 'ok', { ...st, out: st.out.map((x) => (x.id === id ? { ...x, tries: x.tries + 1, status: fail ? 'failed' : 'retried' } : x)) });
}

/* ---------------- storage (XS-13) ---------------- */
const okEv = (x: unknown): boolean => { if (!x || typeof x !== 'object') return false; const r = xsNormalize(x as Partial<Record<keyof ExtEvent, unknown>>); return r.ok && r.ev.code === (x as ExtEvent).code && r.ev.n === (x as ExtEvent).n; };
const okMap = (x: unknown): boolean => { const m = x as Partial<ExtMapping>; return !!m && typeof m === 'object' && !xsMapErr(m) && m.key === xsKey(m.source as string, m.code as string) && typeof m.active === 'boolean' && Number.isInteger(m.ver) && (m.ver as number) >= 1; };
const okOut = (x: unknown): boolean => { const m = x as Partial<OutMsg>; return !!m && typeof m === 'object' && typeof m.id === 'string' && typeof m.source === 'string' && typeof m.ref === 'string' && typeof m.opp === 'string' && typeof m.rec === 'string' && (m.kind === 'action' || m.kind === 'outcome') && isDate(m.at) && (m.status === 'sent' || m.status === 'failed' || m.status === 'retried') && Number.isInteger(m.tries) && (m.tries as number) >= 1; };
/** XS-13: any stored value becomes a valid state. A value that is not a valid state of schema 1 (damaged, a newer version, one bad piece) is thrown away as a whole, the defaults apply and `recovered` says so. */
export function xsMigrate(raw: unknown): { state: ExtState; recovered: boolean } {
  if (raw == null) return { state: xsDefault(), recovered: false };
  const bad = (): { state: ExtState; recovered: boolean } => ({ state: xsDefault(), recovered: true });
  const o = raw as Partial<ExtState>;
  if (typeof raw !== 'object' || Array.isArray(raw) || o.v !== XS_SCHEMA || !Array.isArray(o.events) || !Array.isArray(o.maps) || !Array.isArray(o.out) || !Array.isArray(o.prio) || !xsStaleOk(o.stale)) return bad();
  if (!o.events.every(okEv) || !o.maps.every(okMap) || !o.out.every(okOut)) return bad();
  if (new Set(o.events.map((e) => e.id)).size !== o.events.length || new Set(o.maps.map((m) => m.key)).size !== o.maps.length) return bad();
  if (o.prio.length !== XS_ORIGINS.length || !XS_ORIGINS.every((x) => (o.prio as string[]).includes(x))) return bad();
  return { state: { v: XS_SCHEMA, events: o.events.map((e) => ({ ...e })), maps: o.maps.map((m) => ({ ...m })), prio: [...o.prio], stale: o.stale, out: o.out.map((m) => ({ ...m })) }, recovered: false };
}
