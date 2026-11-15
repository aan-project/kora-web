// Rule guards: the Export drawer with several formats and Send via email (EX-06, EX-07; owner decision 2026-11-09). A failing test here means a rule is broken: do not weaken it.
import { describe, expect, it } from 'vitest';
import type { PerfEnv } from '../../../src/domain/analytics/perf';
import { isEmail, maskNik, recipientDirectory, searchRecipients, type ExpRecipient } from '../../../src/domain/export/recipients';
import { expIssues, openExport, type ExpCtx } from '../../../src/domain/export/model';
import { createHomeData } from '../../../src/domain/home/data';
import { RXW_DEF, type RxEnv } from '../../../src/domain/rx';

const HD = createHomeData();
const env = (role: 'rm' | 'adm' | 'sup' = 'rm', name = 'Andi Wijaya'): PerfEnv => {
  const rxEnv: RxEnv = { lang: 'en', flags: {}, weights: RXW_DEF, catalog: HD.catalog, customers: HD.seed.CUS, opps: HD.seed.OPPS };
  return { lang: 'en', role, sessName: name, flags: {}, active: new Set(), seed: HD.seed, rxsel: HD.rxsel, rxdec: HD.rxdec, rxEnv, now: new Date(2026, 9, 3, 10, 15) };
};
const oppCtx = (e: PerfEnv): ExpCtx => ({ env: e, all: [], sel: new Set(), filt: '' });

describe('recipients [EX-06]', () => {
  it('[EX-06] the directory has the colleagues (name, email, NIK from the demo profile) and only the customers the person may see; the NIK is shown masked (the last four digits)', () => {
    const rm = recipientDirectory(env('rm')), staff = rm.filter((r) => r.kind === 'staff'), cust = rm.filter((r) => r.kind === 'customer');
    expect(staff.map((r) => r.name)).toContain('Yohanes Setiawan'); expect(staff.find((r) => r.name === 'Yohanes Setiawan')!.email).toBe('yohanes.setiawan@kora-demo.id');
    expect(cust.length).toBeGreaterThan(0); expect(cust.length).toBeLessThan(HD.seed.CUS.length);   // an RM sees the customers of their own book, not all
    expect(recipientDirectory(env('adm', 'Fikri Ramadhan')).filter((r) => r.kind === 'customer')).toHaveLength(0);   // the Administrator has no customer data
    expect(maskNik('3174011505900001')).toBe('•••• 0001'); expect(maskNik('')).toBe('—');
  });
  it('[EX-06] nothing is suggested before three characters; then name, email or NIK digits match; people already chosen are left out; colleagues come first; at most eight', () => {
    const dir = recipientDirectory(env('rm')); const staff = dir.find((r) => r.kind === 'staff' && r.name === 'Rizky Pratama')!;
    expect(searchRecipients(dir, 'ri', [])).toEqual([]); expect(searchRecipients(dir, '  ri ', [])).toEqual([]);
    const hit = searchRecipients(dir, 'rizky', []); expect(hit.map((r) => r.name)).toContain('Rizky Pratama');
    expect(searchRecipients(dir, 'rizky.pratama@', []).map((r) => r.id)).toContain(staff.id);   // by email
    expect(searchRecipients(dir, staff.nik.slice(0, 4), []).map((r) => r.id)).toContain(staff.id);   // by NIK digits
    expect(searchRecipients(dir, 'rizky', [staff]).map((r) => r.id)).not.toContain(staff.id);
    const all = searchRecipients(dir, 'a@c', []); expect(all.length).toBeLessThanOrEqual(8);
    const kinds = searchRecipients(dir, 'ana', []).map((r: ExpRecipient) => r.kind); expect(kinds).toEqual([...kinds].sort((a, b) => (a === 'staff' ? 0 : 1) - (b === 'staff' ? 0 : 1)));
  });
  it('[EX-06] a complete email that is not in the directory can be typed and chosen as an external recipient; anything else cannot', () => {
    expect(isEmail('a.b@mail.co.id')).toBe(true); expect(isEmail('a@b')).toBe(false); expect(isEmail('a b@c.id')).toBe(false); expect(isEmail('')).toBe(false);
  });
});

describe('formats and email [EX-07]', () => {
  it('[EX-07] the model default (the drawer clears the file type: see exportProvider.test) is one format, is a download, and has no recipients, subject or message', () => {
    const E = openExport('opp', { id: HD.seed.OPPS[0]!.id }, oppCtx(env('rm')));
    expect(E.fmts).toEqual([E.fmt]); expect(E.via).toBe('download'); expect(E.to).toEqual([]); expect(E.subject).toBe(''); expect(E.body).toBe('');
  });
  it('[EX-07] Send via email blocks the export until there is a recipient and a subject; a download does not ask for them; at least one format is needed', () => {
    const c = oppCtx(env('rm')), E = openExport('opp', { id: HD.seed.OPPS[0]!.id }, c);
    expect(expIssues(E, c).block).toBe(false);
    E.via = 'email'; const i1 = expIssues(E, c); expect(i1.to).toBe(1); expect(i1.subject).toBe(1); expect(i1.block).toBe(true);
    E.to = [{ id: 'x', name: 'X', email: 'x@y.id', nik: '', kind: 'external' }]; expect(expIssues(E, c).to).toBeUndefined(); expect(expIssues(E, c).subject).toBe(1);
    E.subject = 'Hello'; expect(expIssues(E, c).block).toBe(false);
    E.fmts = []; expect(expIssues(E, c).nofmt).toBe(1); expect(expIssues(E, c).block).toBe(true);
  });
});
