// Rule guards (owner 2026-11-23): the profile card of an RM with certifications (PC-06), the date chip of the Home hero (HM-05), the cut cells of the Activities table (TB-33). A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { ProfileCardBody } from '../../../src/design-system/components/ProfileCard';
import { profileFields } from '../../../src/domain/roles/profile';
import { loadUsersCached } from '../../../src/domain/admin/usersState';
import { certItems } from '../../../src/domain/certs/certs';
import { RoleHeroRich } from '../../../src/features/home/HomeParts';

beforeEach(() => { localStorage.clear(); cleanup(); });

describe('Profile card of an RM (PC-06)', () => {
  it('[PC-06] the certifications are items with the short name, what it licenses, the status and the date; the dates are the data of Core Banking', () => {
    const a = certItems('Andi Wijaya', 'en', '2026-11-23'), r = certItems('Rizky Pratama', 'en', '2026-11-23');
    expect(a.map((c) => [c.title, c.sub, c.valid])).toEqual([['WAPERD', 'Mutual fund agent', true], ['SBN', 'Government bond seller', true], ['AAJI', 'Insurance agent', true]]);
    expect(r.find((c) => c.id === 'aaji')!.valid).toBe(false); expect(certItems('Andi Wijaya', 'id')[0]!.sub).toBe('Agen penjual reksa dana');
  });
  it('[PC-06] a card with `side` is two columns (the facts, the certifications), a card without it stays one column', () => {
    const side = { title: 'Certifications', items: [{ icon: 'workspace_premium', title: 'WAPERD', sub: 'Mutual fund agent', rows: [['Status', 'Active'], ['Valid until', '31 Dec 2027']] as const }] };
    const el = (d: Parameters<typeof ProfileCardBody>[0]['data']) => render(<PrefsProvider><ProfileCardBody data={d} preview /></PrefsProvider>).container;
    const a = el({ name: 'Andi Wijaya', subtitle: 'Senior Relationship Manager', rows: [['NIK', '1']], side });
    expect(a.querySelector('.pcx.pcx-2 > .pcx-m .pcx-r')).not.toBeNull(); expect(a.querySelectorAll('.pcx-sd li').length).toBe(1); expect(a.querySelector('.pcx-sh')!.textContent).toBe('Certifications');
    expect(a.querySelector('.pcx-sd li')!.textContent).toContain('Valid until'); cleanup();
    const b = el({ name: 'Maya Putri', rows: [['Role', 'RM']] }); expect(b.querySelector('.pcx-2')).toBeNull(); expect(b.querySelector('.pcx-sd')).toBeNull();
    const css = readFileSync('src/design-system/styles/60-profile-card.css', 'utf8'); expect(css).toContain('.pcx.pcx-2{flex-direction:row;align-items:stretch;width:640px'); expect(css).toContain('max-width:640px');
  });
  it('[PC-06] the card of an RM is built from the certifications, not from a text row; the label of the date is Valid until', () => {
    const s = readFileSync('src/features/shared/UserName.tsx', 'utf8'); expect(s).toContain('certItems(f.name'); expect(s).toContain("t('pc.certU')"); expect(s).not.toContain('certLine');
  });
});
describe('Status of an RM in the profile card (PC-06)', () => {
  it('[PC-06] the card of an RM shows his status (under the team) to the viewers who see the team, not only to those with adm.users', () => {
    const users = loadUsersCached(), rm = users.find((u) => u[1] === 'rm')!;
    const f = profileFields({ name: rm[0], role: 'rm' }, users, { role: 'sup', name: 'x' }); expect(f.team).toBeTruthy(); expect(f.status).toBeTruthy();
  });
});
describe('Date above the greeting (HM-05)', () => {
  it('[HM-05] the hero shows the date as a soft chip above the greeting, and none without a date', () => {
    const el = (date?: string) => render(<PrefsProvider><RoleHeroRich name="Andi Wijaya" hour={19} tag="tag" sum="sum" cta={<a>cta</a>} chart={<i />} date={date} /></PrefsProvider>).container;
    const a = el('Sabtu, 22 November 2026'); const chip = a.querySelector('.hero-txt > .chp')!; expect(chip.textContent).toContain('Sabtu, 22 November 2026'); expect(chip.nextElementSibling!.tagName).toBe('H1'); cleanup();
    expect(el().querySelector('.hero-txt .chp')).toBeNull();
    for (const f of ['RmHome', 'SupHome', 'AdmHome']) expect(readFileSync(`src/features/home/${f}.tsx`, 'utf8'), f).toContain('date={dateLabel}');
    expect(readFileSync('src/features/home/HomeScreen.tsx', 'utf8')).toContain("weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'");
  });
});
describe('Activities table (TB-33)', () => {
  it('[TB-33] the cells Activity and Opportunity are cut in the middle with the last word visible (midText in a .tcl), the title holds the full text', () => {
    const s = readFileSync('src/features/activities/ActListView.tsx', 'utf8'); expect(s).toContain('midText(aTitle(a, lang))'); expect(s).toContain('midText(oTitle(o, lang))'); expect((s.match(/className="tcl"/g) ?? []).length).toBe(2);
  });
});
