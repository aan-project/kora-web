// Problem reports, the export (rules IR-06, IR-07): one CSV of the reports that may go, cells that cannot be read as formulas, held reports stay, a second export only on purpose.
import { beforeEach, describe, expect, it } from 'vitest';
import { exportIssues, holdIssue, listIssues, resetIssues, statusOf, submitIssue } from '../../src/domain/issues';

const rm = { name: 'Andi Wijaya', role: 'rm' as const };
const input = (what: string) => ({ kind: 'bug' as const, what, expected: 'Normal', page: '#/home', lastError: 'Err 500', lang: 'en' as const });
const add = (what: string) => (submitIssue(input(what), rm) as { ok: true; id: string }).id;
const lines = (csv: string) => csv.replace(/^﻿/, '').split('\r\n');

beforeEach(() => { localStorage.clear(); resetIssues(); });

describe('exportIssues', () => {
  it('writes one header row with fixed English columns, then one row per report', () => {
    const a = add('First'), b = add('Second');
    const out = exportIssues([a, b], 'Fikri Ramadhan')!;
    expect(out.ids).toEqual([a, b]);
    expect(lines(out.csv)[0]).toBe('Report no.,Time,Kind,Role,Name,Page,App version,Language,Last error,What happened,What was expected');
    expect(lines(out.csv)).toHaveLength(3);
  });
  it('marks the reports as exported with the person and a batch, and records the event', () => {
    const a = add('First');
    exportIssues([a], 'Fikri Ramadhan');
    const r = listIssues().find((x) => x.id === a)!;
    expect(statusOf(r)).toBe('exported');
    expect(r.events.at(-1)).toMatchObject({ type: 'exported', by: 'Fikri Ramadhan' });
    expect(r.events.at(-1)!.batch).toMatch(/^EXP-\d{4}$/);
  });
  it('leaves a held report out, and a second export of the same reports gives nothing unless asked', () => {
    const a = add('First'), b = add('Second');
    holdIssue(b, 'Cek dulu', 'Fikri Ramadhan');
    expect(exportIssues([a, b], 'Fikri Ramadhan')!.ids).toEqual([a]);
    expect(exportIssues([a, b], 'Fikri Ramadhan')).toBeNull();
    expect(exportIssues([a, b], 'Fikri Ramadhan', { includeExported: true })!.ids).toEqual([a]);
  });
  it('gives null, and writes no file, when nothing may go', () => {
    const a = add('First');
    holdIssue(a, 'Cek dulu', 'Fikri Ramadhan');
    expect(exportIssues([a], 'Fikri Ramadhan')).toBeNull();
    expect(exportIssues([], 'Fikri Ramadhan')).toBeNull();
  });
  it('a cell that starts with =, +, - or @ cannot run as a formula', () => {
    const a = add('=1+1 now'), b = add('+x'), c = add('-x'), d = add('@x');
    const rows = lines(exportIssues([a, b, c, d], 'Fikri Ramadhan')!.csv).slice(1);
    for (const [row, v] of [[rows[0], '=1+1 now'], [rows[1], '+x'], [rows[2], '-x'], [rows[3], '@x']] as const) {
      expect(row, v).toContain(",'" + v + ',');
    }
  });
  it('commas, quotes and line breaks in the text are quoted', () => {
    const a = add('a, b "q"\nline two');
    const csv = exportIssues([a], 'Fikri Ramadhan')!.csv;
    expect(csv).toContain('"a, b ""q""\nline two"');
  });
});
