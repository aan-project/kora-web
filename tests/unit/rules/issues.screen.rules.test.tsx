// Rule guards: the Administrator screen of the problem reports and its wiring (ids IR-*). The domain rules are in issues.rules.test.ts.
import { readFileSync } from 'node:fs';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { createSeed } from '../../../src/domain/data';
import { listIssues, resetIssues, statusOf } from '../../../src/domain/issues';
import { pageAllowed } from '../../../src/domain/roles/access';
import { ROLES, ROLE_KEYS } from '../../../src/domain/roles/roles';
import { IssuesRoute } from '../../../src/features/issues/IssuesPage';
import { LogProvider, useLogOptional, type LogApi } from '../../../src/features/log/LogProvider';
import { translate } from '../../../src/i18n';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';

const saved: { blob: Blob | null } = { blob: null };
vi.mock('../../../src/lib/download', () => ({ saveBlob: (b: Blob) => { saved.blob = b; } }));

const en = (k: string) => translate('en', k);
let api: LogApi | null = null;
function Grab() { api = useLogOptional(); return null; }
const Host = ({ children }: { children: ReactNode }) => <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><LogProvider><Grab />{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
const admin = () => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); };
const btn = (c: HTMLElement | Document, label: string) => Array.from(c.querySelectorAll('button')).find((b) => (b.getAttribute('aria-label') || b.textContent || '').trim() === label) as HTMLButtonElement | undefined;
const logged = () => (api?.written ?? []).map((e) => e.a);

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); resetIssues(); admin(); saved.blob = null; api = null; });
afterEach(cleanup);

describe('problem reports screen', () => {
  it('[IR-10] only the Administrator has the Problem reports menu and page', () => {
    for (const r of ROLE_KEYS) { expect(ROLES[r].nav.includes('issues'), r).toBe(r === 'adm'); expect(pageAllowed(r, 'issues'), r).toBe(r === 'adm'); }
  });
  it('[IR-08] the Administrator sees the reports (reporter, screen, text) and no customer: no customer name and no customer id on the screen', () => {
    const { container } = render(<Host><IssuesRoute /></Host>);
    const text = container.textContent ?? '';
    for (const c of createSeed().CUS.slice(0, 90)) expect(text.includes(c.name), c.name).toBe(false);
    expect(text).not.toMatch(/CUS-\d/);
    expect(text).toContain('Maya Putri');
  });
  it('[IR-11] a helper note says the reports are kept in this browser in the demo, and no Alert shows when the screen opens', () => {
    const { container, getByText } = render(<Host><IssuesRoute /></Host>);
    expect(getByText(en('ir.a.note')).className).toContain('mut');
    expect(container.querySelector('[role="alert"], .al')).toBeNull();
  });
  it('[IR-07] every hold, release and export is written to the activity log, and an export downloads one CSV', async () => {
    const { container } = render(<Host><IssuesRoute /></Host>);
    const newId = listIssues().find((r) => statusOf(r) === 'new')!.id;
    fireEvent.click(container.querySelector(`[data-testid="ir-view-${newId}"]`)!);
    expect(location.hash).toBe('#/issues/' + newId);   // the report is a page (DS 2.67), not a drawer
    cleanup(); render(<Host><IssuesRoute id={newId} /></Host>);
    expect(document.querySelector('.drawer')).toBeNull();
    const reason = document.querySelector('#ir-reason') as HTMLTextAreaElement;
    fireEvent.click(btn(document, en('ir.a.hold'))!);                       // no reason yet: refused
    expect(statusOf(listIssues().find((r) => r.id === newId)!)).toBe('new');
    fireEvent.change(reason, { target: { value: 'May name a customer' } });
    await act(async () => { fireEvent.click(btn(document, en('ir.a.hold'))!); });
    expect(statusOf(listIssues().find((r) => r.id === newId)!)).toBe('held');
    expect(logged()).toContain('irhold');
    expect(JSON.stringify(api?.written)).not.toContain('May name a customer');   // the log keeps the report number, never the reason or the text
    expect((document.querySelector('#ir-reason') as HTMLTextAreaElement).value).toBe('');   // the next action does not reuse the reason of the hold
    fireEvent.change(document.querySelector('#ir-reason')!, { target: { value: 'Checked, no customer' } });
    await act(async () => { fireEvent.click(btn(document, en('ir.a.release'))!); });
    expect(statusOf(listIssues().find((r) => r.id === newId)!)).toBe('new');
    expect(logged()).toContain('irrelease');
    cleanup(); const list = render(<Host><IssuesRoute /></Host>).container;
    fireEvent.click(btn(list, en('ir.a.export'))!);
    await act(async () => { fireEvent.click(btn(document, en('ir.a.download'))!); });
    expect(logged()).toContain('irexport');
    expect(saved.blob?.type).toContain('text/csv');
    expect(listIssues().some((r) => statusOf(r) === 'exported' && r.id === newId)).toBe(true);
  });
  it('the export button is off, with the reason as helper text, when no report may go', async () => {
    for (const r of listIssues().filter((x) => statusOf(x) === 'new')) {
      const { default: _d } = { default: 0 }; void _d;
      (await import('../../../src/domain/issues')).holdIssue(r.id, 'x', 'Fikri Ramadhan');
    }
    const { container, getByText } = render(<Host><IssuesRoute /></Host>);
    expect(btn(container, en('ir.a.export'))!.disabled).toBe(true);
    expect(getByText(en('ir.a.noExpWhy'))).toBeTruthy();
  });
  it('[IR-12] the demo reset of the rules provider also resets the reports', () => {
    expect(readFileSync('src/features/rules/RulesProvider.tsx', 'utf8')).toMatch(/resetIssues\(\)/);
  });
});
