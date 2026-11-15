// Written side of the activity log (prototype ALOG / logA / lgNow / lgDev / lgAll / lgFind). Entries are frozen; there is no edit or delete path.
// Persisted under the React key `alog` (prototype `kora.alog`, never read). Pure: the session, clock and device are explicit arguments.
import { readJSON, writeJSON } from '../../lib/reactStorage.ts';
import { TODAY } from '../data/dates.ts';
import type { Opportunity } from '../data/types.ts';
import { LG_IP, LGCAT, type LogEntry, type LogObj } from './catalog.ts';
import { lgCreated, lgSort } from './seed.ts';

export const ALOG_KEY = 'alog', ALOG_MAX = 500;

export function loadAlog(): readonly LogEntry[] {
  const v = readJSON<unknown>(ALOG_KEY, []);
  return Array.isArray(v) ? v.filter((e): e is LogEntry => !!e && !!(e as LogEntry).id && !!(e as LogEntry).ts && !!LGCAT[(e as LogEntry).cat]).map((e) => Object.freeze(e)) : [];
}
export const saveAlog = (L: readonly LogEntry[]): void => { writeJSON(ALOG_KEY, L); };

/** Browser · OS label of the user agent (prototype lgDev). */
export function lgDev(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent || '' : ''): string {
  const b = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const o = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '—';
  return b + ' · ' + o;
}
/** `TODAY` + the wall-clock time (prototype lgNow). */
export function lgNow(d: Date = new Date()): string { const p = (n: number) => String(n).padStart(2, '0'); return TODAY + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }

export interface LogWho { name: string; role: string }
export interface LogCtx { sess: LogWho | null; screen: string; ts: string; dev: string; /** entries already stored + entries written this page load (id suffix) */ seq: number }
export interface LogArgs { cat: string; a: string; o?: LogObj | null; m?: Record<string, unknown> | null; d?: [string, string, string][] | null; ok?: boolean | null; who?: string }

/** Builds one frozen entry (the body of prototype logA). `who: ''` records a system entry, any other string overrides the actor. */
export function makeEntry(x: LogArgs, c: LogCtx): LogEntry {
  const sys = x.who === '', u = x.who !== undefined ? x.who : c.sess ? c.sess.name : '';
  return Object.freeze({
    id: 'LOG-' + c.ts.replace(/\D/g, '').slice(0, 14) + '-' + String(c.seq).padStart(4, '0'), ts: c.ts, u,
    r: sys ? 'sys' : x.who === undefined && c.sess ? c.sess.role : '', cat: x.cat, a: x.a, o: x.o || null, m: x.m || null, d: x.d || null,
    ok: x.ok === undefined ? true : x.ok, scr: c.sess ? c.screen : 'login', dev: c.dev, ip: LG_IP,
  });
}
/** Appends and keeps the newest ALOG_MAX entries. */
export const appendEntry = (L: readonly LogEntry[], e: LogEntry): readonly LogEntry[] => { const n = L.concat([e]); return n.length > ALOG_MAX ? n.slice(-ALOG_MAX) : n; };

/** Seed + written entries, newest first (prototype lgAll). */
export const lgAll = (seed: readonly LogEntry[], written: readonly LogEntry[]): LogEntry[] => lgSort(seed.concat(written));
/** One entry by id; `LOG-C-<opp>` ids are the derived creation entries (prototype lgFind). */
export function lgFind(id: string, all: readonly LogEntry[], opps: readonly Opportunity[]): LogEntry | null {
  if (/^LOG-C-/.test(id)) { const o = opps.find((x) => x.id === id.slice(6)); return o ? lgCreated(o) : null; }
  return all.find((e) => e.id === id) || null;
}
