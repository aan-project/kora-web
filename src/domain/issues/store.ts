// The store of the problem reports (rules IR-01, IR-02, IR-05, IR-12). Append only: there is no function that changes the text of a report or deletes one; the status changes by adding an event.
// The prototype keeps them in the browser (`reactStorage`, key `issues`); in production this layer is replaced by a database (docs/help-center-production.md).
import { readRaw, writeJSON } from '../../lib/reactStorage.ts';
import { APP_VERSION } from '../help/version.ts';
import type { RoleKey } from '../roles/roles.ts';
import { scanSensitive } from './scan.ts';
import { seedIssues } from './seed.ts';
import { statusOf, type IssueEvent, type IssueKind, type IssueReport } from './types.ts';

const KEY = 'issues', SCHEMA = 1;
interface Stored { v: number; list: IssueReport[] }

const shaped = (r: unknown): r is IssueReport => !!r && typeof r === 'object' && /^RPT-\d{4}$/.test((r as IssueReport).id) && Array.isArray((r as IssueReport).events);
/** The stored reports; the demo reports when nothing is stored yet (first run); null when what is stored cannot be read (damaged or from a newer version): nothing is shown and nothing is written over it. */
const load = (): IssueReport[] | null => {
  const raw = readRaw(KEY);
  if (raw === null) return seedIssues();
  try { const s = JSON.parse(raw) as Stored; return s && s.v === SCHEMA && Array.isArray(s.list) && s.list.every(shaped) ? s.list : null; } catch { return null; }
};
const save = (list: IssueReport[]): boolean => writeJSON(KEY, { v: SCHEMA, list } satisfies Stored);
const pad = (p: string, n: number): string => p + String(n).padStart(4, '0');
const now = (): string => new Date().toISOString();

export const listIssues = (): readonly IssueReport[] => load() ?? [];
/** Back to the demo reports (the reset of the demo data). */
export const resetIssues = (): boolean => save(seedIssues());

export interface IssueInput { kind: IssueKind; what: string; expected: string; page: string; lastError: string; lang: 'en' | 'id' }
export type SubmitResult = { ok: true; id: string } | { ok: false; reason: 'sensitive' | 'empty' | 'storage' };

export function submitIssue(i: IssueInput, who: { name: string; role: RoleKey }): SubmitResult {
  const what = i.what.trim(), expected = i.expected.trim();
  if (!what) return { ok: false, reason: 'empty' };
  if (scanSensitive(what + '\n' + expected + '\n' + i.lastError).length) return { ok: false, reason: 'sensitive' };
  const list = load();
  if (!list) return { ok: false, reason: 'storage' };
  const n = list.reduce((m, r) => Math.max(m, Number(r.id.slice(4)) || 0), 0) + 1, at = now();
  const report: IssueReport = { id: pad('RPT-', n), at, kind: i.kind, role: who.role, name: who.name, page: i.page, appVersion: APP_VERSION, lang: i.lang, lastError: i.lastError.slice(0, 300), what, expected, events: [{ at, by: who.name, type: 'created' }] };
  return save([...list, report]) ? { ok: true, id: report.id } : { ok: false, reason: 'storage' };
}

/** Adds one event to a report whose status is `from`; the reason is needed (1 to 300 characters) for a hold and a release. */
export function addEvent(id: string, from: 'new' | 'held', e: Omit<IssueEvent, 'at'>): boolean {
  const reason = (e.reason ?? '').trim();
  if (reason.length < 1 || reason.length > 300 || scanSensitive(reason).length) return false;   // the reason is kept with the report: it holds no customer data either
  const list = load(), r = list?.find((x) => x.id === id);
  if (!list || !r || statusOf(r) !== from) return false;
  return save(list.map((x) => (x.id === id ? { ...x, events: [...x.events, { ...e, reason, at: now() }] } : x)));
}
export const holdIssue = (id: string, reason: string, by: string): boolean => addEvent(id, 'new', { type: 'held', by, reason });
export const releaseIssue = (id: string, reason: string, by: string): boolean => addEvent(id, 'held', { type: 'released', by, reason });

/** Used by the export: adds an `exported` event with the batch to the given reports at once. */
export function markExported(ids: readonly string[], by: string): { batch: string } | null {
  const list = load();
  if (!list) return null;
  const batches = list.flatMap((r) => r.events.map((e) => Number(e.batch?.slice(4)) || 0)), batch = pad('EXP-', Math.max(0, ...batches) + 1), at = now();
  const next = list.map((r) => (ids.includes(r.id) ? { ...r, events: [...r.events, { at, by, type: 'exported' as const, batch }] } : r));
  return save(next) ? { batch } : null;
}
export const readAll = (): IssueReport[] => load() ?? [];
