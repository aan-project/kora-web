// The export of the problem reports (rules IR-06, IR-07): one CSV with fixed English columns, only of the reports that may go (new; exported ones only when the Administrator asks again; held never).
// A cell that starts with = + - @ (or a tab or line break) gets a leading ' so a spreadsheet cannot run it as a formula.
import { csvText } from '../export/text.ts';
import { markExported, readAll } from './store.ts';
import { statusOf } from './types.ts';

export const ISSUE_HEAD = ['Report no.', 'Time', 'Kind', 'Role', 'Name', 'Page', 'App version', 'Language', 'Last error', 'What happened', 'What was expected'] as const;
const safe = (v: string): string => (/^[=+\-@\t\r]/.test(v) ? "'" + v : v);

export function exportIssues(ids: readonly string[], by: string, o: { includeExported?: boolean } = {}): { csv: string; ids: string[] } | null {
  const want = new Set(ids);
  const go = readAll().filter((r) => want.has(r.id) && (statusOf(r) === 'new' || (!!o.includeExported && statusOf(r) === 'exported')));
  if (!go.length) return null;
  const csv = csvText(ISSUE_HEAD, go.map((r) => [r.id, r.at, r.kind, r.role, r.name, r.page, r.appVersion, r.lang, r.lastError, r.what, r.expected].map(safe)));
  return markExported(go.map((r) => r.id), by) ? { csv, ids: go.map((r) => r.id) } : null;
}
