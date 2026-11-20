// Rule guards: the Activity log of the Signal rule detail (AL-01 to AL-05), the profile card (PC-01, PC-04, PC-05) and the user / customer names (UN-01, UN-02), owner decisions 2026-10-25.
// Ids: docs/design-system/rules-register.md. PC-02 and PC-03 (hover, focus, tap, placement) and the sweep of every screen are browser rules: tests/e2e/rules/activitylog.spec.ts and usernames.spec.ts.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { ProfileCardBody } from '../../../src/design-system/components/ProfileCard';
import { createSeed } from '../../../src/domain/data/seed.ts';
import { customerFields, demoCustNik, maskNik, profileFields } from '../../../src/domain/roles/profile.ts';
import { DEMO_USERS } from '../../../src/domain/roles/roles.ts';
import { srEv } from '../../../src/domain/rules/validate.ts';
import { srEventHist, srLogEntries, srSeed, srSeedMemoReset, srSortEvents, type SrEvent } from '../../../src/domain/rules';
import { LogList } from '../../../src/features/log/LogList';
import { CustomerName, UserName, fillUsers } from '../../../src/features/shared/UserName';
import { dfmt } from '../../../src/lib/dateFormat';

const set = (lang: string) => localStorage.setItem('kora.react.prefs', JSON.stringify({ lang }));
const mount = (el: JSX.Element, lang = 'en') => { set(lang); return render(<PrefsProvider>{el}</PrefsProvider>).container; };
const ev = (at: string, act: string, v = 1, extra: Partial<SrEvent> = {}): SrEvent => ({ at, by: 'Fikri Ramadhan', role: 'adm', act, v, note: '', k: 'audit', ...extra });
const env = { opps: [], acts: [], customers: [] };
beforeEach(() => { srSeedMemoReset(); localStorage.clear(); });
afterEach(cleanup);

describe('Activity log (AL-01 to AL-05)', () => {
  it('[AL-01] the events are the History list: grouped by day, newest first, stable inside a day, a time only when the event has one', () => {
    const r = { ev: [ev('2026-10-01', 'created'), ev('2026-10-03', 'saved', 1, { tm: '09:30' }), ev('2026-10-03', 'submitted'), ev('2026-10-02', 'approved')], rev: { ev: [ev('2026-10-03', 'rev_started')] } as never, hist: [] };
    expect(srSortEvents(r).map((e) => e.act)).toEqual(['rev_started', 'submitted', 'saved', 'approved', 'created']);   // newest day first; same day: the reverse of the written order
    const { entries } = srLogEntries(r);
    expect(entries.map((e) => e.ts)).toEqual(['2026-10-03T', '2026-10-03T', '2026-10-03T09:30:00', '2026-10-02T', '2026-10-01T']);   // no time is invented
    for (const lang of ['en', 'id']) {
      const c = mount(<LogList entries={entries} who rows="static" env={env} titleOf={(e) => e.a} />, lang);
      expect(c.querySelectorAll('.alog-d h3.grpt').length).toBe(3);                                  // three days
      expect([...c.querySelectorAll('.alog-tm')].map((x) => x.textContent)).toEqual(['', '', '09:30', '', '']);
      cleanup();
    }
    expect(dfmt('2026-10-03', 'en')).toBe('03 Oct 2026'); expect(dfmt('2026-10-03', 'id')).toBe('03 Okt 2026');
  });
  it('[AL-02] a row is the History list item without the button: time · avatar · actor and action · category and note, no chevron; the default rows are unchanged', () => {
    const { entries } = srLogEntries({ ev: [ev('2026-10-03', 'published', 2, { note: 'Clear and low risk.' })], rev: null, hist: [] });
    const c = mount(<LogList entries={entries} who rows="static" env={env} titleOf={() => 'published v2'} metaOf={() => 'Clear and low risk.'} nameOf={() => 'Fikri Ramadhan'} />);
    const row = c.querySelector('.alog-i')!;
    expect(row.tagName).toBe('DIV'); expect(row.className).toBe('ti alog-i alog-st'); expect(c.querySelector('button')).toBeNull(); expect(c.querySelector('.alog-chev')).toBeNull();
    expect(row.querySelector('.alog-t')!.textContent).toBe('Fikri Ramadhan published v2'); expect(row.querySelector('.alog-m')!.textContent).toContain('Clear and low risk.');
    expect(row.querySelector('.hav')).toBeTruthy(); expect(c.querySelector('table')).toBeNull();
    cleanup();
    const d = mount(<LogList entries={entries} who env={env} />).querySelector('.alog-i')!;                              // default: the markup of My log, Audit log, Home, History
    expect(d.tagName).toBe('BUTTON'); expect(d.className).toBe('ti alog-i'); expect(d.getAttribute('data-act')).toBe('logd'); expect(d.querySelector('.alog-chev')).toBeTruthy();
    const css = readFileSync('src/design-system/styles/59-log-list-static.css', 'utf8');
    expect(css).toMatch(/\.alog \.alog-i\.alog-st\{grid-template-columns:52px 32px minmax\(0,1fr\)/); expect(css).toMatch(/\(pointer:coarse\)\{\.alog-st \.btn\.b-link\{min-height:40px\}/);
  });
  it('[AL-03] an event has a link to its Versions row only when that row exists (same action, version and date)', () => {
    const r = srSeed().find((x) => x.id === 'SRL-001')!;
    expect(r.ev.map((e) => srEventHist(r, e))).toEqual([-1, 0, 1]);   // created: none; published v1 and v2: the two rows
    const { entries, hist } = srLogEntries(r);
    expect(entries.length).toBe(3); expect([...hist.values()].sort()).toEqual([0, 1]);
    const p5 = srSeed().find((x) => x.id === 'SRL-005')!;
    expect(srEventHist(p5, p5.ev.find((e) => e.act === 'paused')!)).toBe(-1);   // the seed has no row for it: no link, and the seed is not changed
    expect(srEventHist(r, ev('2026-10-03', 'saved'))).toBe(-1);
    const src = readFileSync('src/features/rules/RuleDetailView.tsx', 'utf8');
    expect(src).toMatch(/hist\.has\(e\.id\)[^\n]*t\('sr\.ev\.viewVer'\)/);
  });
  it('[AL-04] an event written with a time carries it; the seed events have none', () => {
    const r = { ev: [] as SrEvent[], ver: 1 };
    srEv(r, 'saved', { by: 'A', role: 'adm', tm: '09:30' }); srEv(r, 'submitted', { by: 'A', role: 'adm' });
    expect(r.ev[0]!.tm).toBe('09:30'); expect('tm' in r.ev[1]!).toBe(false);
    expect(srSeed().every((x) => x.ev.every((e) => !('tm' in e)))).toBe(true);
    expect(readFileSync('src/features/rules/RulesProvider.tsx', 'utf8')).toMatch(/users, tm: nowHM\(\)/);   // the provider stamps the commands it runs
  });
  it('[AL-05] only the Activity log tab of the rule detail and the Recent activity drawer of the editor (SrEventLog) use the static rows; the other lists keep their button rows; the old ActivityLog component is gone', () => {
    const uses = (f: string) => /rows="static"/.test(readFileSync(f, 'utf8'));
    expect(uses('src/features/rules/RuleDetailView.tsx')).toBe(true);
    for (const f of ['src/features/log/LogViews.tsx', 'src/features/log/HomeLogCard.tsx', 'src/features/customers/Cust360Page.tsx', 'src/features/opportunities/OppDetailView.tsx']) expect(uses(f)).toBe(false);
    const dr = readFileSync('src/features/rules/RuleEditorDrawers.tsx', 'utf8'); expect(dr).toContain('SrEventLog'); expect(dr).not.toContain('SrEvList');
    expect(() => readFileSync('src/design-system/components/ActivityLog.tsx', 'utf8')).toThrow();
  });
});

describe('Profile card fields (PC-01, PC-05)', () => {
  const U = DEMO_USERS as never;
  const inactive = DEMO_USERS.map((u) => (u[0] === 'Dewi Lestari' ? [...u, 'inactive'] : [...u])) as never;
  const keys = (o: object) => Object.keys(o).sort();
  it('[PC-01] internal user: position and role to everyone; NIK for adm.users and the own card; branch and team for team viewers and the own card; status for adm.users; the system is only a label', () => {
    const a = { name: 'Andi Wijaya', role: 'rm' }, base = { name: 'Andi Wijaya', roleKey: 'rm', position: 'Senior Relationship Manager' };
    expect(profileFields(a, U, { role: 'rm', name: 'Maya Putri' })).toEqual(base);                                                           // another RM: the same
    expect(profileFields(a, U, { role: 'rm', name: 'Andi Wijaya' })).toEqual({ ...base, nik: '3174011505900001', branch: 'Jakarta Selatan', team: 'TEAM-JKT-01', certs: true });   // own card (the certifications of an RM, VC-01)
    expect(profileFields(a, U, { role: 'sup', name: 'Yohanes Setiawan' })).toEqual({ ...base, branch: 'Jakarta Selatan', team: 'TEAM-JKT-01', certs: true });   // supervisor: branch and team, no NIK, no status
    // the Approver (position and role only) and Auditor (branch and team) lines were removed with the roles on 2026-10-30 (RL-01)
    expect(profileFields(a, U, { role: 'adm', name: 'Fikri Ramadhan' })).toEqual({ ...base, nik: '3174011505900001', branch: 'Jakarta Selatan', team: 'TEAM-JKT-01', status: 'active', certs: true });
    expect(profileFields({ name: 'Dewi Lestari', role: 'rm' }, inactive, { role: 'adm', name: 'Fikri Ramadhan' }).status).toBe('inactive');
    expect(profileFields({ name: '', role: 'sys' }, U, { role: 'adm', name: 'Fikri Ramadhan' })).toEqual({ name: '', system: true });
    expect(profileFields({ name: 'Someone New', role: 'mkt' }, U, { role: 'adm', name: 'Fikri Ramadhan' })).toEqual({ name: 'Someone New', roleKey: 'mkt' });   // not in the directory: only what the event says
    expect(profileFields({ name: 'Ratih Anggraeni', role: 'mkt' }, U, { role: 'adm', name: 'Fikri Ramadhan' }).team).toBeUndefined();         // a user without a team: no team row
    for (const v of ['rm', 'sup', 'adm'] as const) expect(keys(profileFields(a, U, { role: v, name: 'Fikri Ramadhan' })).filter((k) => !['name', 'roleKey', 'position', 'nik', 'branch', 'team', 'status', 'certs'].includes(k))).toEqual([]);   // no phone, email, photo
  });
  it('[PC-05] customer: name and segment for everyone; the rest and the link for cust.view in scope; the NIK is masked and derived from the id', () => {
    const c = createSeed().CUS[0]!;   // CUS-0001 Budi Santoso, Priority, RM Andi Wijaya
    expect(keys(customerFields(c, { role: 'rm', name: 'Andi Wijaya' }))).toEqual(['aum', 'href', 'id', 'name', 'nik', 'risk', 'rm', 'seg', 'status']);
    expect(customerFields(c, { role: 'rm', name: 'Andi Wijaya' }).href).toBe('#/customers/CUS-0001');
    expect(customerFields(c, { role: 'rm', name: 'Maya Putri' })).toEqual({ name: 'Budi Santoso', seg: 'Priority' });                 // another RM: the customer is not in scope
    expect(keys(customerFields(c, { role: 'sup', name: 'Yohanes Setiawan' })).includes('href')).toBe(true);                         // the supervisor's team
    expect(keys(customerFields(c, { role: 'mkt', name: 'Ratih Anggraeni' })).includes('href')).toBe(true);                          // marketing sees all customers
    for (const r of ['adm'] as const) expect(customerFields(c, { role: r, name: 'x' })).toEqual({ name: 'Budi Santoso', seg: 'Priority' });   // no cust.view
    expect(demoCustNik('CUS-0001')).toBe(demoCustNik('CUS-0001')); expect(demoCustNik('CUS-0001')).toMatch(/^\d{16}$/); expect(demoCustNik('CUS-0001')).not.toBe(demoCustNik('CUS-0002'));
    expect(maskNik('3173101234567890')).toBe('3173••••••••7890');
  });
  it('[PC-01] the card prints only the rows it is given; the system shows only "System"', () => {
    const all = mount(<ProfileCardBody data={{ name: 'Andi Wijaya', subtitle: 'Senior Relationship Manager', rows: [['NIK', '3174011505900001'], ['Role', 'Relationship Manager'], ['Team', 'TEAM-JKT-01']] }} />);
    expect(all.querySelectorAll('dt').length).toBe(3); expect(all.querySelector('img')).toBeNull(); expect(all.textContent).not.toMatch(/phone|telepon|e-?mail|photo|foto/i);
    cleanup();
    expect(mount(<ProfileCardBody data={{ name: 'Siti Nurhaliza', subtitle: 'Signal Rule Approver' }} />).querySelector('dl')).toBeNull();
    cleanup();
    const sys = mount(<ProfileCardBody data={{ name: '', system: true, subtitle: 'ignored', rows: [['x', 'y']] }} />);
    expect(sys.querySelector('.pcx-n')!.textContent).toBe('System'); expect(sys.querySelector('dl')).toBeNull(); expect(sys.querySelector('[role="dialog"]')!.getAttribute('aria-modal')).toBe('false');
    cleanup(); expect(mount(<ProfileCardBody data={{ name: 'A B' }} preview />).querySelector('[role="dialog"]')).toBeNull();
  });
});

describe('Profile card layout (PC-04) and names (UN-01, UN-02)', () => {
  const css = readFileSync('src/design-system/styles/60-profile-card.css', 'utf8');
  it('[PC-04] flat card: avatar centred on top, name, subtitle, rows with the label left and the value right, and for a customer a full-width soft View Detail button; 260px wide, padding 16px, a medium status badge, no shadow', () => {
    const c = mount(<ProfileCardBody data={{ name: 'Budi Santoso', subtitle: 'Priority', rows: [['AUM', 'Rp4.8B'], ['Status', 'Active']], action: { label: 'View Detail', href: '#/customers/CUS-0001' } }} />);
    expect([...c.querySelector('.pcx')!.children].map((e) => e.className.split(' ')[0])).toEqual(['hav', 'pcx-n', 'pcx-r', 'btn']);   // avatar, name + subtitle, rows, button
    expect(c.querySelector('a.pcx-act')!.getAttribute('href')).toBe('#/customers/CUS-0001');
    expect(c.querySelector('a.pcx-act')!.className).toMatch(/\bb-soft\b/); expect(c.querySelector('a.pcx-act')!.className).not.toMatch(/b-outlined|b-fill/);   // the soft variant of the DS, set in the component (owner 2026-10-25)
    const who = readFileSync('src/features/shared/UserName.tsx', 'utf8'); expect((who.match(/badgeFor\('personStatus', f\.status\)/g) ?? []).length).toBe(2); expect(who).not.toMatch(/DotBadge/);   // the status of the internal and of the customer card is the one badge (BD-01; it was a medium dot badge, owner 2026-10-26)
    expect(css).toMatch(/\.pcx\{[^}]*align-items:center;width:260px;max-width:calc\(100vw - 16px\);padding:16px;/); expect(css).toMatch(/\.pcx-f\.pcx-xl\{width:64px;height:64px/); expect(css).toMatch(/\.pcx-r>div\{[^}]*justify-content:space-between/);
    expect(css).toMatch(/\.pcx-act\{width:100%/); expect(css).not.toMatch(/box-shadow/);
  });
  it('[UN-01] a user name is a profile-card trigger with no text decoration in any state; a dash, a customer or an empty name stays plain text', () => {
    const c = mount(<p><UserName name="Andi Wijaya" /> · <UserName name="Budi Santoso" /> · <UserName name="—" /> · <UserName name="" /></p>);
    expect(c.querySelectorAll('.pcx-t').length).toBe(1); expect(c.querySelector('.pcx-t')!.getAttribute('data-user')).toBe('Andi Wijaya');
    expect(c.textContent).toContain('Budi Santoso');                                          // a customer is not a user: plain
    expect(css).toMatch(/\.pcx-t\{[^}]*text-decoration:none/); expect(css).toMatch(/\.pcx-t:hover,\.pcx-t\[aria-expanded=true\]\{[^}]*text-decoration:none/);
    expect(css).not.toMatch(/text-decoration:\s*underline/); expect(css).toMatch(/\.pcx-t\{[^}]*font:inherit/);   // looks like the text around it
    cleanup();
    const s = mount(<p>{fillUsers('Needs review by {n} on {d}', { n: <UserName name="Maya Putri" />, d: '03 Oct 2026' })}</p>);
    expect(s.textContent).toBe('Needs review by Maya Putri on 03 Oct 2026'); expect(s.querySelectorAll('.pcx-t').length).toBe(1);
  });
  it('[UN-02] a customer name is a trigger too (same look, no decoration); a name that is not a customer stays plain', () => {
    set('en'); const c = render(<PrefsProvider><AppDataProvider><p><CustomerName name="Budi Santoso" /> · <CustomerName name="Nobody Here" /></p></AppDataProvider></PrefsProvider>).container;
    expect(c.querySelectorAll('.pcx-t').length).toBe(1); expect(c.querySelector('.pcx-t')!.getAttribute('data-user')).toBe('Budi Santoso'); expect(c.textContent).toContain('Nobody Here');
  });
});
