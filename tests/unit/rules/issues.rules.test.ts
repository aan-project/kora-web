// Rule guards: problem reports (ids IR-*: docs/design-system/rules-register.md). The domain is in src/domain/issues; the screens are guarded in their own tests below.
import { beforeEach, describe, expect, it } from 'vitest';
import * as Issues from '../../../src/domain/issues';
import { exportIssues, holdIssue, listIssues, resetIssues, scanSensitive, statusOf, submitIssue } from '../../../src/domain/issues';

const rm = { name: 'Andi Wijaya', role: 'rm' as const };
const input = (what: string) => ({ kind: 'bug' as const, what, expected: 'Normal', page: '#/home', lastError: '', lang: 'en' as const });
const add = (what: string) => (submitIssue(input(what), rm) as { ok: true; id: string }).id;

beforeEach(() => { localStorage.clear(); resetIssues(); });

describe('problem reports', () => {
  it('[IR-01] a report is only added to: no function updates, deletes, removes or edits one, and the text never changes when the status does', () => {
    expect(Object.keys(Issues).filter((k) => /update|delete|remove|edit/i.test(k))).toEqual([]);
    const id = add('Original text');
    holdIssue(id, 'Check first', 'Fikri Ramadhan');
    exportIssues([id], 'Fikri Ramadhan');
    expect(listIssues().find((r) => r.id === id)!.what).toBe('Original text');
  });
  it('[IR-02] the number is RPT-0001 and up, in order, and never repeats', () => {
    const a = add('One'), b = add('Two');
    expect(a).toMatch(/^RPT-\d{4}$/);
    expect(Number(b.slice(4))).toBe(Number(a.slice(4)) + 1);
    expect(new Set(listIssues().map((r) => r.id)).size).toBe(listIssues().length);
  });
  it('[IR-03] free text with a CIF or an account number is refused, with no "send anyway"; amounts and dates pass', () => {
    const n = listIssues().length;
    expect(submitIssue(input('CIF 0023481 missing'), rm)).toEqual({ ok: false, reason: 'sensitive' });
    expect(submitIssue(input('account 1234 5678 90'), rm)).toEqual({ ok: false, reason: 'sensitive' });
    expect(listIssues()).toHaveLength(n);
    expect(scanSensitive('Rp 20.000.000 on 2026-11-10')).toEqual([]);
  });
  it('[IR-05] a report is held with a reason of 1 to 300 characters; a held report is not exported unless the hold is lifted', () => {
    const id = add('Maybe a name');
    expect(holdIssue(id, '', 'Fikri Ramadhan')).toBe(false);
    expect(holdIssue(id, 'May name a customer', 'Fikri Ramadhan')).toBe(true);
    expect(statusOf(listIssues().find((r) => r.id === id)!)).toBe('held');
    expect(exportIssues([id], 'Fikri Ramadhan')).toBeNull();
  });
  it('[IR-06] the export is one CSV of the new reports with fixed English columns; a cell cannot run as a formula; a second export only on purpose', () => {
    const a = add('=1+1'), b = add('Plain');
    const out = exportIssues([a, b], 'Fikri Ramadhan')!;
    expect(out.csv.replace(/^﻿/, '').split('\r\n')[0]).toBe('Report no.,Time,Kind,Role,Name,Page,App version,Language,Last error,What happened,What was expected');
    expect(out.csv).toContain(",'=1+1,");
    expect(exportIssues([a, b], 'Fikri Ramadhan')).toBeNull();
    expect(exportIssues([a, b], 'Fikri Ramadhan', { includeExported: true })!.ids).toEqual([a, b]);
  });
  it('[IR-12] a reset of the demo brings back the demo reports: one of each status, none with customer data', () => {
    add('Mine');
    resetIssues();
    const all = listIssues();
    expect(new Set(all.map(statusOf))).toEqual(new Set(['new', 'exported', 'held']));
    expect(all.flatMap((r) => scanSensitive(r.what + ' ' + r.expected))).toEqual([]);
  });
});
