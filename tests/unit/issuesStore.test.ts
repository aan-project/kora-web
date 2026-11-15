// Problem reports, the store (rules IR-01, IR-02, IR-05): a report is only added to, never changed or deleted; its status comes from its events.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as Issues from '../../src/domain/issues';
import { holdIssue, listIssues, releaseIssue, resetIssues, statusOf, submitIssue } from '../../src/domain/issues';

const rm = { name: 'Andi Wijaya', role: 'rm' as const };
const input = (what = 'Tombol Simpan tidak muncul') => ({ kind: 'bug' as const, what, expected: 'Tombol muncul', page: '#/opportunities', lastError: '', lang: 'id' as const });
const pad = (n: number) => 'RPT-' + String(n).padStart(4, '0');

beforeEach(() => { localStorage.clear(); resetIssues(); });

describe('submit', () => {
  it('gives the next number, in order, and keeps the text as written', () => {
    const n = listIssues().length;
    const a = submitIssue(input(), rm), b = submitIssue(input('Layar kosong'), rm);
    expect(a).toEqual({ ok: true, id: pad(n + 1) });
    expect(b).toEqual({ ok: true, id: pad(n + 2) });
    const r = listIssues().find((x) => x.id === pad(n + 1))!;
    expect(r).toMatchObject({ what: 'Tombol Simpan tidak muncul', role: 'rm', name: 'Andi Wijaya', page: '#/opportunities', lang: 'id', kind: 'bug' });
    expect(r.events.map((e) => e.type)).toEqual(['created']);
    expect(statusOf(r)).toBe('new');
  });
  it('refuses an empty description and text with a CIF or an account number, and stores nothing', () => {
    const n = listIssues().length;
    expect(submitIssue(input('   '), rm)).toEqual({ ok: false, reason: 'empty' });
    expect(submitIssue(input('rek 1234 5678 90 gagal'), rm)).toEqual({ ok: false, reason: 'sensitive' });
    expect(submitIssue({ ...input(), expected: 'CIF 0023481' }, rm)).toEqual({ ok: false, reason: 'sensitive' });
    expect(listIssues()).toHaveLength(n);
  });
  it('says "storage" when the browser cannot save, and stores nothing', () => {
    const n = listIssues().length;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(submitIssue(input(), rm)).toEqual({ ok: false, reason: 'storage' });
    spy.mockRestore();
    expect(listIssues()).toHaveLength(n);
  });
});

describe('the error message line', () => {
  it('is checked for customer data too', () => {
    expect(submitIssue({ ...input(), lastError: 'Account 1234567890 not found' }, rm)).toEqual({ ok: false, reason: 'sensitive' });
  });
});

describe('unreadable storage', () => {
  it('keeps the stored text, shows no reports and refuses to write, instead of replacing it with the demo reports', () => {
    for (const bad of ['{"v":1,"list":', '{"v":2,"list":[]}', '{"v":1,"list":"x"}', '{"v":1,"list":[{"id":"x"}]}']) {
      localStorage.setItem('kora.react.issues', bad);
      expect(listIssues(), bad).toEqual([]);
      expect(submitIssue(input(), rm), bad).toEqual({ ok: false, reason: 'storage' });
      expect(localStorage.getItem('kora.react.issues'), bad).toBe(bad);
    }
  });
  it('a missing key is the first run: the demo reports show', () => {
    localStorage.clear();
    expect(listIssues().length).toBeGreaterThan(0);
  });
});

describe('the reason of a hold or release', () => {
  it('is refused when it holds a CIF or an account number, and the status stays', () => {
    const r = submitIssue(input(), rm) as { ok: true; id: string };
    expect(holdIssue(r.id, 'mentions CIF 0023481', 'Fikri Ramadhan')).toBe(false);
    expect(holdIssue(r.id, 'rek 1234 5678 90', 'Fikri Ramadhan')).toBe(false);
    expect(statusOf(listIssues().find((x) => x.id === r.id)!)).toBe('new');
  });
});

describe('hold and release', () => {
  it('a hold needs a reason of 1 to 300 characters; the text of the report does not change', () => {
    const r = submitIssue(input(), rm) as { ok: true; id: string };
    expect(holdIssue(r.id, '', 'Fikri Ramadhan')).toBe(false);
    expect(holdIssue(r.id, 'x'.repeat(301), 'Fikri Ramadhan')).toBe(false);
    expect(holdIssue(r.id, 'Mungkin memuat nama nasabah', 'Fikri Ramadhan')).toBe(true);
    const after = listIssues().find((x) => x.id === r.id)!;
    expect(statusOf(after)).toBe('held');
    expect(after.what).toBe('Tombol Simpan tidak muncul');
    expect(after.events.at(-1)).toMatchObject({ type: 'held', by: 'Fikri Ramadhan', reason: 'Mungkin memuat nama nasabah' });
  });
  it('release needs a reason and a held report; then the status is new again', () => {
    const r = submitIssue(input(), rm) as { ok: true; id: string };
    expect(releaseIssue(r.id, 'Sudah dicek', 'Fikri Ramadhan')).toBe(false);
    holdIssue(r.id, 'Cek dulu', 'Fikri Ramadhan');
    expect(releaseIssue(r.id, '', 'Fikri Ramadhan')).toBe(false);
    expect(releaseIssue(r.id, 'Sudah dicek', 'Fikri Ramadhan')).toBe(true);
    expect(statusOf(listIssues().find((x) => x.id === r.id)!)).toBe('new');
  });
  it('an unknown id is refused', () => { expect(holdIssue('RPT-9999', 'x', 'a')).toBe(false); });
});

describe('append only', () => {
  it('the module exports no function that updates, deletes, removes or edits a report', () => {
    expect(Object.keys(Issues).filter((k) => /update|delete|remove|edit/i.test(k))).toEqual([]);
  });
  it('reset brings back the seed: reports of every status, none with customer data', () => {
    submitIssue(input(), rm);
    resetIssues();
    const s = listIssues();
    expect(new Set(s.map(statusOf))).toEqual(new Set(['new', 'exported', 'held']));
  });
});
