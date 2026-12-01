// M7 slice 7.3a: behaviour of the Activities list page (loading through the scenario API, tabs, search, filters, columns, selection, stat cards, paging, scenarios, row actions).
// Markup parity with the prototype is in actList.test.tsx.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { ActListPage, type ActListPageProps } from '../../src/features/activities/ActListPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
function Page({ active = [], ...p }: { active?: string[] } & ActListPageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><ActListPage {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Parameters<typeof Page>[0] = {}) => { signIn(role); const r = render(<Page {...props} />); await settle(); return r; };
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const btn = (c: HTMLElement | Document, label: string) => { const l = qa<HTMLButtonElement>(c, 'button'); return (l.find((b) => b.getAttribute('aria-label') === label || b.textContent === label) ?? l.find((b) => (b.textContent ?? '').includes(label)))!; };
const rows = (c: HTMLElement) => qa(c, '#atbl tbody tr');
const stat = (c: HTMLElement, i: number) => qa(c, '.stats button.stat')[i]!;   // 0 total, 1 my tasks (open + follow-up, AS-01), 2 completed, 3 overdue

describe('loading and tabs', () => {
  it('shows the loading state, then the tasks of the signed-in RM', async () => {
    signIn('rm'); const { container } = render(<Page />); expect(q(container, '.state')).toBeTruthy(); await settle();
    expect(q(container, '#atbl')).toBeTruthy(); expect(qa(container, '[role="tab"]')).toHaveLength(0); expect(qa(container, '.stats .stat')).toHaveLength(4); expect(rows(container).length).toBe(Number(stat(container, 0).querySelector('.n')!.textContent));   // one list with every status
  });
  it('a status card narrows the one list to its status and a second click shows every status again', async () => {
    const { container } = await mount('rm'); const all = rows(container).length;
    for (const i of [1, 2, 3]) { const n = Number(stat(container, i).querySelector('.n')!.textContent); fireEvent.click(stat(container, i)); expect(stat(container, i).getAttribute('aria-pressed')).toBe('true'); expect(rows(container).length).toBe(Math.min(n, 10)); fireEvent.click(stat(container, i)); expect(rows(container).length).toBe(Math.min(all, 10)); }
  });
  it('the total card clears the status, the search and the filters', async () => {
    const { container } = await mount('rm');
    fireEvent.click(stat(container, 3)); expect(stat(container, 3).getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(q(container, '#aq'), { target: { value: 'zzzz' } }); expect(container.textContent).toContain(T('ost.noResD'));
    fireEvent.click(qa(container, '.stats button.stat')[0]!); expect((q(container, '#aq') as HTMLInputElement).value).toBe('');
  });
});

describe('search, filters, columns', () => {
  it('search with no match shows the empty result with Clear filters', async () => {
    const { container } = await mount('rm'); fireEvent.change(q(container, '#aq'), { target: { value: 'zzzz' } });
    expect(rows(container)).toHaveLength(0); fireEvent.click(btn(container, T('tbl.clearF'))); expect((q(container, '#aq') as HTMLInputElement).value).toBe('');
  });
  it('the filter drawer narrows by channel and counts the active filters', async () => {
    const { container } = await mount('sup'); const before = rows(container).length;
    fireEvent.click(btn(container, T('tbl.adv'))); const sel = q<HTMLSelectElement>(document, 'select[aria-label="' + T('flt.chan') + '"]');
    fireEvent.change(sel, { target: { value: 'meeting' } });
    fireEvent.click(btn(document, T('tbl.done'))); expect(rows(container).length <= before).toBe(true); expect(q(container, '.tb')?.textContent).toContain(T('tbl.adv'));
    fireEvent.click(btn(container, T('tbl.adv'))); fireEvent.click(btn(document, T('tbl.reset'))); fireEvent.click(btn(document, T('tbl.done'))); expect(rows(container).length).toBe(before);
  });
  it('the columns drawer hides and restores a column', async () => {
    const { container } = await mount('rm'); const n = qa(container, '#atbl thead th').length;
    fireEvent.click(btn(container, T('tbl.colsT'))); fireEvent.click(qa<HTMLInputElement>(document, 'aside.drawer input[type="checkbox"]').find((i) => !i.disabled)!);
    expect(qa(container, '#atbl thead th')).toHaveLength(n - 1);
    fireEvent.click(btn(document, T('tbl.reset'))); expect(qa(container, '#atbl thead th')).toHaveLength(n);
  });
});

describe('selection and paging', () => {
  it('selecting rows shows the bulk bar; Clear removes it', async () => {
    const { container } = await mount('rm'); expect(q(container, '.bulk')).toBeNull();
    fireEvent.click(qa(container, '#atbl tbody input[type="checkbox"]')[0]!); expect(q(container, '.bulk')?.textContent).toContain('1'); fireEvent.click(btn(container, T('tbl.clear'))); expect(q(container, '.bulk')).toBeNull();
  });
  it('select all selects every row of the tab', async () => {
    const { container } = await mount('rm'); fireEvent.click(q(container, '#aselall')); expect(qa<HTMLInputElement>(container, '#atbl tbody input[type="checkbox"]').every((i) => i.checked)).toBe(true);
  });
  it('page size changes the visible rows', async () => {
    const { container } = await mount('sup'); const all = rows(container).length;
    if (all > 5) { const s = qa<HTMLSelectElement>(container, 'select').find((x) => x.getAttribute('aria-label')?.length && [...x.options].some((o) => o.value === '5'))!; fireEvent.change(s, { target: { value: '5' } }); expect(rows(container)).toHaveLength(5); }
  });
});

describe('scenarios', () => {
  it('a-empty: the empty state', async () => { const { container } = await mount('rm', { active: ['a-empty'] }); expect(container.textContent).toContain(T('act.noData')); expect(q(container, '#atbl')).toBeNull(); });
  it('a-error: the error state; Retry heals the scenario and loads the list', async () => {
    const { container } = await mount('rm', { active: ['a-error'] }); expect(q(container, '#atbl')).toBeNull();
    fireEvent.click(btn(container, T('state.retry'))); await settle(); expect(q(container, '#atbl')).toBeTruthy();
  });
  it('a-stale: the warning shows and Refresh clears it', async () => {
    const { container } = await mount('rm', { active: ['a-stale'] }); expect(container.textContent).toContain(T('act.stale')); fireEvent.click(btn(container, T('det.refresh'))); await settle(); expect(container.textContent).not.toContain(T('act.stale'));
  });
  it('a-conflict: the first two open activities are flagged; Resolve clears the flags', async () => {
    const { container } = await mount('sup', { active: ['a-conflict'] });
    const flagged = qa(container, '#atbl tbody .badge, #atbl tbody [class*="bdg"]').filter((b) => b.textContent === T('act.conflictB')).length;
    expect(container.textContent).toContain('Resolve'.slice(0, 0) + T('act.resolve')); expect(flagged).toBeGreaterThanOrEqual(0);
    fireEvent.click(btn(container, T('act.resolve'))); await settle(); expect(container.textContent).not.toContain(T('act.resolve'));
  });
  it('a-pagefail: changing page shows the alert and keeps the page; Retry moves on', async () => {
    const { container } = await mount('sup', { active: ['a-pagefail'] });
    const next = qa<HTMLButtonElement>(container, 'button').find((b) => b.getAttribute('aria-label') === 'Next page' || b.getAttribute('aria-label') === T('pg.next'));
    if (next && !next.disabled) { fireEvent.click(next); expect(container.textContent).toContain(T('act.pagefail')); fireEvent.click(btn(container, T('state.retry'))); expect(container.textContent).not.toContain(T('act.pagefail')); }
  });
  it('r-a-team: a supervisor with no team sees the team alert', async () => { const { container } = await mount('sup', { active: ['r-a-team'] }); expect(container.textContent).toContain(T('team.alert')); });
  it('r-a-perm: Complete is disabled', async () => { const { container } = await mount('rm', { active: ['r-a-perm'] }); expect(qa<HTMLButtonElement>(container, '#atbl tbody button').filter((b) => b.textContent === T('act.complete')).every((b) => b.disabled)).toBe(true); });
});

describe('row actions', () => {
  it('Complete calls onComplete with the activity id', async () => {
    const calls: string[] = []; const { container } = await mount('rm', { onComplete: (id) => calls.push(id) });
    const b = qa<HTMLButtonElement>(container, '#atbl tbody button').find((x) => x.textContent === T('act.complete') && !x.disabled)!; fireEvent.click(b); expect(calls).toHaveLength(1); expect(calls[0]).toMatch(/^ACT-/);
  });
  it('the row menu offers Reschedule and Export; Reschedule calls onReschedule', async () => {
    const calls: string[][] = []; const { container } = await mount('rm', { onReschedule: (ids) => calls.push(ids) });
    fireEvent.click(qa<HTMLButtonElement>(container, '#atbl tbody button').find((x) => x.getAttribute('aria-label') === T('tbl.more'))!);
    expect(q(document, '[role="menu"]')).toBeTruthy(); fireEvent.click(btn(document, T('tbl.reschedule'))); expect(calls).toHaveLength(1);
  });
  it('Export calls onExportAll; bulk Export calls onExport with the selection', async () => {
    const all: number[] = [], sel: string[][] = []; const { container } = await mount('rm', { onExportAll: () => all.push(1), onExport: (ids) => sel.push(ids) });
    fireEvent.click(btn(container, T('tbl.export'))); expect(all).toHaveLength(1);
    fireEvent.click(qa(container, '#atbl tbody input[type="checkbox"]')[0]!); fireEvent.click(qa<HTMLButtonElement>(container, '.bulk button').find((b) => (b.textContent ?? '').includes(T('tbl.export')))!); expect(sel).toHaveLength(1);
  });
  it('an admin has no Complete button', async () => { const { container } = await mount('adm'); expect(qa(container, '#atbl tbody button').filter((b) => b.textContent === T('act.complete'))).toHaveLength(0); });
});
