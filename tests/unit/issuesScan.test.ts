// Problem reports, the check of free text for customer data (rule IR-03): a CIF (seven digits, also the customer id CUS-xxxx) or an account number (ten digits or more, spaces, dots and dashes ignored).
import { describe, expect, it } from 'vitest';
import { scanSensitive } from '../../src/domain/issues/scan';

describe('scanSensitive', () => {
  it('finds an account number written in the usual ways', () => {
    for (const t of ['akun 1234 5678 90', '1234-5678-90', 'rek 1234567890', '1234.5678.90 gagal', '0812 3456 7890']) {
      const hits = scanSensitive(t);
      expect(hits.map((h) => h.kind), t).toEqual(['account']);
    }
  });
  it('finds a CIF of seven digits, with or without a space or dash inside, and a customer id', () => {
    for (const t of ['CIF 0023481 tidak muncul', 'cif 002 3481', 'cif 002-3481', 'nasabah CUS-0007 hilang']) {
      expect(scanSensitive(t).map((h) => h.kind), t).toEqual(['cif']);
    }
  });
  it('does not flag amounts, dates, versions or page numbers', () => {
    for (const t of ['Rp 20.000.000', 'tombol Simpan tidak muncul di halaman 2', '12 Nov 2026', '2026-11-10', 'versi 2.60', 'Rp 1,5 miliar', '']) {
      expect(scanSensitive(t), t).toEqual([]);
    }
  });
  it('does not flag large amounts, date-times or an amount with Rp, however many digits', () => {
    for (const t of ['AUM shows Rp 1.500.000.000', 'Rp 150.000.000.000', '1.500.000.000', 'on 2026-11-10 08:15 the page froze', '10-11-2026 08.15', 'Rp 2500000', 'IDR 2500000']) {
      expect(scanSensitive(t), t).toEqual([]);
    }
  });
  it('finds an account number or a CIF written to get past the check: other spaces, dashes, slashes, hidden characters, full-width digits, other customer id shapes', () => {
    const acct = ['1234\u00A01234\u00A090', '1234\u20131234\u201390', '123/456/7890', '1234  5678  90', '1234\u200B5678\u200B90', '\uFF11\uFF12\uFF13\uFF14\uFF15\uFF16\uFF17\uFF18\uFF19\uFF10'];
    for (const t of acct) expect(scanSensitive(t).map((h) => h.kind), JSON.stringify(t)).toContain('account');
    for (const t of ['002.3481', '00 23481', 'CUS 0007', 'CUS0007', 'CUS_0007', 'CUS-0007a']) expect(scanSensitive(t).map((h) => h.kind), t).toContain('cif');
  });
  it('a long number is one hit, not an account and a CIF', () => {
    expect(scanSensitive('1234567890123')).toHaveLength(1);
  });
  it('returns the text that matched', () => {
    expect(scanSensitive('rek 1234567890 salah')[0]!.match).toBe('1234567890');
  });
});
