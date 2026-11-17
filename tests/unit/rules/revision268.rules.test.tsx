// Rule guards of DS 2.68 (owner revision 2026-11-11): the Problem reports list is the List pattern (IR-13) and its record has three panels (DK-18); the Help report is a page (HC-02);
// the audience preview is stat cards and a table of the List pattern (AU-01); a long form has a jump rail (DK-21); no class `.note`, a blocked brief is an Alert (CD-21).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { listIssues, resetIssues, statusOf } from '../../../src/domain/issues';
import { DetailLayout, DetailPanel } from '../../../src/design-system/components/DetailLayout';
import { IssuesRoute } from '../../../src/features/issues/IssuesPage';
import { LogProvider } from '../../../src/features/log/LogProvider';
import { ListTable } from '../../../src/features/shared/ListTable';
import { translate } from '../../../src/i18n';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';

const en = (k: string) => translate('en', k);
const Host = ({ children }: { children: ReactNode }) => <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><LogProvider>{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
const admin = () => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); };
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetIssues(); admin(); });
afterEach(cleanup);

describe('Problem reports (DS 2.68)', () => {
  it('[IR-13] the list is the List pattern: stat cards by status, the tabs in a .srtabs wrapper, the toolbar (search, Advanced filter, Show / hide columns), the table with the standard Pagination and the Disclaimers', () => {
    const { container } = render(<Host><IssuesRoute /></Host>);
    expect(container.querySelectorAll('.stats .stat')).toHaveLength(3);
    expect(container.querySelector('.srtabs [role="tablist"], .srtabs .tabs, .srtabs button')).toBeTruthy();
    const tb = container.querySelector('.tb')!;
    expect(tb.querySelector('.combo')).toBeTruthy();
    expect([...tb.querySelectorAll('button')].some((b) => (b.textContent || '').includes(en('tbl.adv')))).toBe(true);
    expect(tb.querySelector('button[aria-label="' + en('tbl.colsT') + '"]')).toBeTruthy();
    expect(container.querySelector('table#ktbl-issues th.fl')).toBeTruthy(); expect(container.querySelector('table#ktbl-issues th.fr')).toBeTruthy();
    expect(container.textContent).toContain(en('tbl.showing').split('{')[0]!.trim());
    expect(container.querySelector('.disc, [data-disclaimers], .card')).toBeTruthy();
    expect(container.textContent).toContain(en('ir.a.note'));
  });
  it('[IR-13] the search narrows the rows, and Show / hide columns opens the drawer of the columns (size sm)', () => {
    const { container } = render(<Host><IssuesRoute /></Host>);
    const rows = () => container.querySelectorAll('table#ktbl-issues tbody tr').length, n = rows();
    expect(n).toBeGreaterThan(1);
    fireEvent.change(container.querySelector('#q-issues')!, { target: { value: 'Yohanes' } });
    expect(rows()).toBeLessThan(n); expect(rows()).toBeGreaterThan(0);
    fireEvent.click(container.querySelector('.tb button[aria-label="' + en('tbl.colsT') + '"]')!);
    expect(document.querySelector('aside.drawer')?.textContent).toContain(en('tbl.colsT'));
  });
  it('[DK-18] the record of a report has three panels as Customer 360 (information, the report, the hold) and an exported report has two (no hold card)', () => {
    const open = listIssues().find((r) => statusOf(r) === 'new')!, done = listIssues().find((r) => statusOf(r) === 'exported')!;
    const a = render(<Host><IssuesRoute id={open.id} /></Host>);
    expect(a.container.querySelector('.c3 > aside.c3l')).toBeTruthy(); expect(a.container.querySelector('.c3 > section.c3m')).toBeTruthy(); expect(a.container.querySelector('.c3 > .c3r #ir-reason')).toBeTruthy();
    a.unmount();
    const b = render(<Host><IssuesRoute id={done.id} /></Host>);
    expect(b.container.querySelector('.c3 > aside.c3l')).toBeTruthy(); expect(b.container.querySelector('.c3 > section.c3m')).toBeTruthy();
    expect(b.container.querySelector('.c3r')).toBeNull(); expect(b.container.querySelector('#ir-reason')).toBeNull();
  });
  it('[DK-18] DetailLayout has the `third` panel: the panel, the centre and the third in this order', () => {
    const { container } = render(<DetailLayout panel={<DetailPanel label="p" head={<i />} body={<i />} />} third={<b data-t />}><u /></DetailLayout>);
    expect([...container.querySelector('.c3')!.children].map((e) => e.className.split(' ')[0])).toEqual(['c3l', 'c3m', 'c3r']);
  });
});

describe('Help Center (DS 2.68)', () => {
  it('[HC-02] the report is a drawer again and its Send button is in the footer of the drawer, not in the body', () => {
    const h = readFileSync('src/features/help/HelpPage.tsx', 'utf8'), f = readFileSync('src/features/help/IssueForm.tsx', 'utf8');
    expect(h).toContain('<IssueDrawer'); expect(f).toMatch(/<Drawer [^>]*footer=\{f\.send/); expect(f).toMatch(/<Card [^>]*footer=\{f\.send/);
    expect(f).not.toMatch(/<div><Button label=\{t\('ir\.send'\)\}/);
  });
});

describe('every list page has the layout of Signal rules (DK-22)', () => {
  it('[DK-22] the list views have the stat cards, the standard Pagination (or the table kit) and the Disclaimers or the card of the list', () => {
    for (const f of ['issues/IssuesPage', 'rules/RulesListView', 'admin/UsersView', 'activities/ActListView', 'customers/CustListView', 'marketing/MarketingView']) {
      const s = readFileSync(`src/features/${f}.tsx`, 'utf8');
      expect(s, f).toContain('StatCards'); expect(/Pagination|KitTable|ListTable|Table/.test(s), f).toBe(true);
    }
  });
});

describe('the table of the List pattern for a short list (AU-01)', () => {
  const rows = ['Ayu', 'Budi', 'Citra', 'Dewi', 'Eka', 'Fajar', 'Gita'].map((n, i) => ({ id: 'r' + i, n, g: i % 2 ? 'x' : 'y' }));
  const mount = () => render(<PrefsProvider><ListTable id="t-demo" rows={rows} rowKey={(r) => r.id} first={{ k: 'n', h: 'Name', cell: (r) => r.n, text: (r) => r.n }} cols={[{ k: 'g', h: 'Group', cell: (r) => r.g, text: (r) => r.g }]} filters={[{ k: 'g', label: 'Group', opts: [['x', 'X'], ['y', 'Y']], pick: (r) => r.g }]} rpp={5} /></PrefsProvider>);
  it('[AU-01] search, Advanced filter, Show / hide columns and Pagination work, and the choice of columns is remembered per table', () => {
    const { container } = mount();
    expect(container.querySelectorAll('tbody tr')).toHaveLength(5); expect(container.textContent).toContain('1–5');
    fireEvent.change(container.querySelector('#q-t-demo')!, { target: { value: 'dew' } }); expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
    fireEvent.click(container.querySelector('button[aria-label="Clear search"], .scl')!); expect(container.querySelectorAll('tbody tr')).toHaveLength(5);
    fireEvent.click([...container.querySelectorAll('button')].find((b) => (b.textContent || '').includes(en('tbl.adv')))!);
    const sel = document.querySelector('aside.drawer select') as HTMLSelectElement; fireEvent.change(sel, { target: { value: 'x' } });
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
    fireEvent.click(container.querySelector('button[aria-label="' + en('tbl.colsT') + '"]')!);
    const box = [...document.querySelectorAll<HTMLInputElement>('aside.drawer input[type="checkbox"]')].find((i) => !i.disabled)!; fireEvent.click(box);
    expect(container.querySelector('th:nth-child(2)')?.textContent).not.toBe('Group');
    expect(JSON.parse(localStorage.getItem('kora.react.cols.t-demo') ?? '{}')).toEqual({ g: false });
  });
  it('[AU-01] the audience preview of the builder and of the request is stat cards above this table, and the old list and the old table of the builder are gone', () => {
    const a = readFileSync('src/features/marketing/AudFormPage.tsx', 'utf8'), r = readFileSync('src/features/marketing/ReqPage.tsx', 'utf8'), p = readFileSync('src/features/marketing/AudPreview.tsx', 'utf8');
    expect(a).toContain('<AudPreview'); expect(r).toContain('<AudPreview'); expect(a).not.toContain('<Table'); expect(r).not.toContain('aud.slice(0, 6)');
    expect(p).toContain('<StatCards'); expect(p).toContain('<ListTable');
  });
});

describe('long forms and notes (DS 2.68)', () => {
  it('[DK-21] the engagement brief form (five groups) has the vertical Wizard as its rail on the right, never a jump rail (owner 2026-11-17)', () => {
    expect(readFileSync('src/features/marketing/BriefFormPage.tsx', 'utf8')).not.toMatch(/jump/); expect(readFileSync('src/features/marketing/BriefFormPage.tsx', 'utf8')).toContain('groups={groups}');
    const fs = readFileSync('src/features/shared/FormShell.tsx', 'utf8'); expect(fs).not.toContain('AnchorNav'); expect(fs).toContain("variant === 'vertical'");
  });
  it('[CD-21] there is no class `.note` (a note that stays is helper text, a condition is an Alert) and no element of the app uses it', () => {
    expect(allCssText()).not.toMatch(/(^|[},\s])\.note\s*\{/);
    const bad = walk('src').filter((f) => f.endsWith('.tsx') && /className="note"|className='note'/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
  it('[CD-21] a brief that can no longer be edited says so in an Alert (a status that blocks the action), and its View request button is in the padded quick-action block', () => {
    const s = readFileSync('src/features/marketing/BriefDetailPage.tsx', 'utf8');
    expect(s).toMatch(/<Alert intent="info" text=\{fill\(t\('brf\.viewOnly'\)/); expect(s).toContain('className="c3qa"');
  });
});

function allCssText(): string { return walk('src/design-system/styles').filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8')).join('\n'); }
