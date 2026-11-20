// Rule guards: the certifications of an RM (VC-01; owner decision 2026-11-19, the demo data and the choice of warning wait for the owner). A failing test here means a rule is broken: do not weaken it.
import { describe, expect, it } from 'vitest';
import { CERTS, certGap, certHolders, certLine, certNeeded, certsOf, certValid } from '../../../src/domain/certs/certs';
import { profileFields } from '../../../src/domain/roles/profile';
import { loadUsersCached } from '../../../src/domain/admin/usersState';
import { translate } from '../../../src/i18n';

const t = (k: string) => translate('en', k);
describe('the certifications of an RM [VC-01]', () => {
  it('[VC-01] a product family needs one certification or none; the staff data says who holds what; one that has run out does not count', () => {
    expect(CERTS.map((c) => c.id)).toEqual(['waperd', 'bond', 'aaji']);
    expect(certNeeded('Mutual Fund')!.id).toBe('waperd'); expect(certNeeded('Insurance')!.id).toBe('aaji'); expect(certNeeded('Time Deposit')).toBeNull();
    expect(certsOf('Andi Wijaya').length).toBe(3); expect(certsOf('Someone New').length).toBe(3);
    expect(certValid({ id: 'aaji', until: '2026-09-30' }, '2026-11-20')).toBe(false); expect(certValid({ id: 'aaji', until: '2027-12-31' }, '2026-11-20')).toBe(true);
    expect(certLine('Rizky Pratama', 'en', t, '2026-11-20')).toContain('AAJI (insurance agent) (expired');
  });
  it('[VC-01] the card of an RM shows his certifications to the people who see the team and to himself, not to another RM; a Branch Manager has none', () => {
    const users = loadUsersCached(), card = (name: string, role: 'rm' | 'sup' | 'adm', vn: string) => profileFields({ name }, users, { role, name: vn });
    expect(card('Andi Wijaya', 'sup', 'Yohanes Setiawan').certs).toBe(true); expect(card('Andi Wijaya', 'rm', 'Andi Wijaya').certs).toBe(true);
    expect(card('Andi Wijaya', 'rm', 'Maya Putri').certs).toBeUndefined(); expect(card('Yohanes Setiawan', 'adm', 'Fikri Ramadhan').certs).toBeUndefined();
    for (const k of ['pc.cert', 'cert.until', 'cert.expired', 'tk.cert.gap', 'tk.cert.who']) { expect(translate('en', k), k).toBeTruthy(); expect(translate('id', k), k).toBeTruthy(); }
  });
  it('[VC-01] an RM without the certification of the product is warned: the gap names it, an expired one counts, and the RMs who hold it are the suggestion', () => {
    expect(certGap('Maya Putri', ['Insurance'], '2026-11-20').map((c) => c.id)).toEqual(['aaji']); expect(certGap('Rizky Pratama', ['Insurance'], '2026-11-20').map((c) => c.id)).toEqual(['aaji']);
    expect(certGap('Andi Wijaya', ['Insurance', 'Mutual Fund'], '2026-11-20')).toEqual([]); expect(certGap('Maya Putri', ['Time Deposit'], '2026-11-20')).toEqual([]);
    expect(certHolders(['Maya Putri', 'Rizky Pratama', 'Andi Wijaya', 'Dewi Lestari'], ['Insurance'], '2026-11-20')).toEqual(['Andi Wijaya', 'Dewi Lestari']);
  });
});
