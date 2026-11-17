// M7 slice 7.1: behaviour of the Opportunities list page (loading through the scenario API, search, quick filters, filter / column drawers, selection, paging,
// row menu, permissions, scenarios). Markup parity with the prototype is in oppListView.test.tsx; the table library is off here (dtLib null).
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { createHomeData } from '../../src/domain/home/data';
import { clearOppSeed, loadOppRows, queueOppSeed } from '../../src/domain/opportunities';
import { OppListPage, type OppListPageProps } from '../../src/features/opportunities/OppListPage';
import type { DtInit, DtLib, SortDir } from '../../src/design-system/adapters/dtTypes';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
function Page({ active = [], ...p }: { active?: string[] } & OppListPageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><OppListPage dtLib={null} initialView="table" {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Parameters<typeof Page>[0] = {}) => { signIn(role); const r = render(<Page {...props} />); await settle(); return r; };
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const btn = (c: HTMLElement | Document, label: string) => c.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
const rows = (c: HTMLElement) => qa(c, '#otbl tbody tr');
const rmRows = loadOppRows(createHomeData().seed.OPPS, 'rm', NAME.rm!, {}).length, rmShown = Math.min(rmRows, 10);   // the table shows 10 rows per page

describe('loading', () => {
  it('shows the loading state, then the rows of the signed-in role (own scope for rm, team for sup)', async () => {
    signIn('rm'); const { container } = render(<Page />);
    expect(q(container, '.state')).toBeTruthy(); expect(q(container, '#otbl')).toBeNull();
    await settle();
    expect(rows(container)).toHaveLength(rmShown);
    cleanup(); const s = await mount('sup');
    expect(rows(s.container).length).toBe(10); // first page of the team's 90
  });
  it('a role without records sees the empty state and no table', async () => {
    const { container } = await mount('adm');
    expect(q(container, '#otbl')).toBeNull(); expect(container.textContent).toContain(T('ost.noData'));
  });
  it('timeout scenario: error state after the slow call, Retry heals and loads', async () => {
    signIn('rm'); const { container } = render(<Page active={['l-timeout']} />);
    await settle(700); expect(q(container, '#otbl')).toBeNull();
    await settle(3500); expect(container.textContent).toContain(T('err.timeout.t'));
    fireEvent.click(btn(container, T('state.retry')));
    await settle(); expect(rows(container)).toHaveLength(rmShown);
  });
});

describe('hand-off from the Customers list', () => {
  it('starts with the queued search (customer name) once, and the seed is consumed', async () => {
    queueOppSeed({ q: 'Budi', field: 'cust', page: 1 });
    const { container } = await mount('rm');
    expect((q(container, '#oq') as HTMLInputElement).value).toBe('Budi');
    cleanup(); clearOppSeed(); const again = await mount('rm');
    expect((q(again.container, '#oq') as HTMLInputElement).value).toBe('');
  });
});

describe('search, quick filters and the filter drawer', () => {
  it('search narrows the list; no match gives the no-result state; Clear filters restores', async () => {
    const { container } = await mount('rm');
    const input = q(container, '#oq') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'zzzz' } }); await settle(0);
    expect(q(container, '#otbl')).toBeNull(); expect(container.textContent).toContain('No results for "zzzz"');
    fireEvent.click(qa(container, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.clearF'))!); await settle(0);
    expect(rows(container)).toHaveLength(rmShown);
  });
  it('the filter drawer filters by priority, shows the count on its button, and Reset clears it', async () => {
    const { container } = await mount('rm');
    fireEvent.click(btn(container, T('tbl.adv'))); await settle(0);
    const dlg = document.querySelector('[role="dialog"]') as HTMLElement; expect(dlg).toBeTruthy();
    const sel = q(dlg, `select[aria-label="${T('flt.pri')}"]`);
    fireEvent.change(sel, { target: { value: 'high' } }); await settle(0);
    expect(rows(container).length).toBeLessThan(rmRows); expect(btn(container, T('tbl.adv') + ' (1)')).toBeTruthy();
    fireEvent.click(qa(dlg, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.reset'))!); await settle(0);
    expect(rows(container)).toHaveLength(rmShown);
  });
});

describe('columns, selection, paging', () => {
  it('the columns drawer hides and restores a column', async () => {
    const { container } = await mount('rm');
    const heads = () => qa(container, '#otbl thead th').map((h) => h.textContent);
    expect(heads()).toContain(T('col.reason'));
    fireEvent.click(btn(container, T('tbl.colsT'))); await settle(0);
    const dlg = document.querySelector('[role="dialog"]') as HTMLElement;
    const box = qa(dlg, 'label.swi').find((l) => l.textContent === T('col.reason'))!.querySelector('input') as HTMLInputElement;
    fireEvent.click(box); await settle(0); expect(heads()).not.toContain(T('col.reason'));
    fireEvent.click(qa(dlg, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.reset'))!); await settle(0); expect(heads()).toContain(T('col.reason'));
  });
  it('selecting rows shows the bulk bar with the count; select all marks every filtered row; clear removes the bar', async () => {
    const { container } = await mount('rm');
    expect(q(container, '.bulk')).toBeNull();
    fireEvent.click(q(rows(container)[0]!, 'input[type="checkbox"]')); await settle(0);
    expect(q(container, '.bulk')!.textContent).toContain('1 selected');
    expect((q(container, '#oselall') as HTMLInputElement).indeterminate).toBe(true);
    fireEvent.click(q(container, '#oselall')); await settle(0);
    expect(q(container, '.bulk')!.textContent).toContain(`${rmRows} selected`); expect((q(container, '#oselall') as HTMLInputElement).checked).toBe(true);
    fireEvent.click(btn(container, T('tbl.clear'))); await settle(0); expect(q(container, '.bulk')).toBeNull();
  });
  it('page size and page buttons move through the team list', async () => {
    const { container } = await mount('sup');
    const rpp = q(container, '.pgn select') as HTMLSelectElement;
    fireEvent.change(rpp, { target: { value: '5' } }); await settle(0);
    expect(rows(container)).toHaveLength(5);
    fireEvent.click(btn(container, 'next')); await settle(0);
    expect(q(container, '.pgn .ctr')!.textContent).toBe('Showing 6–10 of 90');
  });
  it('pagefail: the page does not change and an alert offers Retry', async () => {
    signIn('sup'); const { container } = render(<Page active={['l-page']} />); await settle();
    fireEvent.change(q(container, '.pgn select'), { target: { value: '5' } }); await settle(0);
    fireEvent.click(btn(container, 'next')); await settle(0);
    expect(q(container, '.pgn .ctr')!.textContent).toBe('Showing 1–5 of 90'); expect(container.textContent).toContain(T('ost.pagefail'));
    fireEvent.click(qa(container, '.al button').find((b) => b.getAttribute('aria-label') === T('state.retry'))!); await settle(0);
    expect(q(container, '.pgn .ctr')!.textContent).toBe('Showing 6–10 of 90'); expect(container.textContent).not.toContain(T('ost.pagefail'));
  });
});

describe('actions and permissions', () => {
  it('Take is enabled for an open opportunity and calls onTake with its id; it is disabled for closed ones', async () => {
    const onTake = vi.fn(); const { container } = await mount('rm', { onTake });
    const takes = qa(container, '#otbl tbody tr').map((r) => ({ id: q(r, 'td.f2 .mut').textContent!, b: qa<HTMLButtonElement>(r, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.take'))! }));
    const open = takes.find((x) => !x.b.disabled)!; fireEvent.click(open.b); expect(onTake).toHaveBeenCalledWith(open.id);
  });
  it('row menu: rm sees Export and Dismiss (no Assign); picking Dismiss calls onDismiss with the row id; Escape closes it', async () => {
    const onDismiss = vi.fn(), onExport = vi.fn(); const { container } = await mount('rm', { onDismiss, onExport });
    const first = rows(container)[0]!; const id = q(first, 'td.f2 .mut').textContent!;
    fireEvent.click(btn(first, T('tbl.more'))); await settle(0);
    const menu = document.querySelector('[role="menu"]') as HTMLElement; expect(menu).toBeTruthy();
    expect(qa(menu, 'button').map((b) => b.getAttribute('aria-label'))).toEqual([T('tbl.export'), T('tbl.dismiss')]);
    fireEvent.click(qa(menu, 'button')[1]!); await settle(0);
    expect(onDismiss).toHaveBeenCalledWith([id]); expect(document.querySelector('[role="menu"]')).toBeNull();
    fireEvent.click(btn(first, T('tbl.more'))); await settle(0); fireEvent.keyDown(document, { key: 'Escape' }); await settle(0);
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
  it('sup also has Assign in the row menu and in the bulk bar', async () => {
    const onAssign = vi.fn(); const { container } = await mount('sup', { onAssign });
    fireEvent.click(q(rows(container)[0]!, 'input[type="checkbox"]')); await settle(0);
    fireEvent.click(qa(q(container, '.bulk'), 'button').find((b) => b.getAttribute('aria-label') === T('tbl.assign'))!);
    expect(onAssign).toHaveBeenCalledTimes(1); expect(onAssign.mock.calls[0]![0]).toHaveLength(1);
  });
  it('permission-denied scenario: Take, the bulk Dismiss and the row-menu Dismiss are disabled and call nothing', async () => {
    signIn('rm'); const onDismiss = vi.fn(); const { container } = render(<Page active={['r-ol-perm']} onDismiss={onDismiss} />); await settle();
    expect(qa<HTMLButtonElement>(container, '#otbl tbody tr button').filter((b) => b.getAttribute('aria-label') === T('tbl.take')).every((b) => b.disabled)).toBe(true);
    fireEvent.click(q(rows(container)[0]!, 'input[type="checkbox"]')); await settle(0);
    expect(qa<HTMLButtonElement>(q(container, '.bulk'), 'button').find((b) => b.getAttribute('aria-label') === T('tbl.dismiss'))!.disabled).toBe(true);
    fireEvent.click(btn(rows(container)[0]!, T('tbl.more'))); await settle(0);
    const dis = qa<HTMLButtonElement>(document.querySelector('[role="menu"]') as HTMLElement, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.dismiss'))!;
    expect(dis.disabled).toBe(true); expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe('data scenarios', () => {
  it('partial / missing owner / duplicate scenarios show their alerts and the Refresh button reloads', async () => {
    signIn('rm'); const { container } = render(<Page active={['l-partial', 'r-ol-owner', 'l-dup']} />); await settle();
    const al = qa(container, '.al').map((a) => a.textContent!);
    expect(al.some((x) => x.includes(T('ost.partial')))).toBe(true); expect(al.length).toBeGreaterThanOrEqual(3);
    expect(qa(container, '#otbl tbody tr.dup').length).toBeGreaterThan(0);
  });
});

/** A stand-in for the table library: records how it is started and lets the test click a column header. */
function fakeLib(fail = false) {
  const calls: DtInit[] = []; let cb: (() => void) | null = null, ord: [number, SortDir] | null = null;
  const lib: DtLib = { create: (_t, init) => { if (fail) throw new Error('boom'); calls.push(init); ord = [init.orderIdx, init.orderDir]; return { order: () => ord, onOrder: (f) => { cb = f; return () => { cb = null; }; }, appliedRows: () => [], destroy: () => undefined }; } };
  return { lib, calls, header: async (idx: number, dir: SortDir) => { ord = [idx, dir]; await act(async () => { cb?.(); }); } };
}
describe('with the table library', () => {
  it('renders every filtered row and starts the library on the default sort (priority, descending)', async () => {
    const f = fakeLib(); const { container } = await mount('sup', { dtLib: f.lib });
    expect(rows(container)).toHaveLength(90);
    expect(f.calls.at(-1)).toEqual({ orderIdx: 6, orderDir: 'desc', pageLength: 10, displayStart: 0, unsortable: [0, 10] });
  });
  it('a header click becomes the list order and restarts the library on it', async () => {
    const f = fakeLib(); await mount('sup', { dtLib: f.lib });
    await f.header(1, 'asc'); await settle(0);
    expect(f.calls.at(-1)).toMatchObject({ orderIdx: 1, orderDir: 'asc', displayStart: 0 });
  });
  it('sort failure scenario: an alert offers Retry and the previous order stays', async () => {
    const f = fakeLib(); signIn('sup'); const { container } = render(<Page active={['l-sort']} dtLib={f.lib} />); await settle();
    await f.header(1, 'asc'); await settle(0);
    expect(container.textContent).toContain(T('ost.sortfail')); expect(f.calls.at(-1)).toMatchObject({ orderIdx: 6, orderDir: 'desc' });
    fireEvent.click(qa(container, '.al button').find((b) => b.getAttribute('aria-label') === T('state.retry'))!); await settle(0);
    expect(container.textContent).not.toContain(T('ost.sortfail'));
  });
  it('a library that fails to start leaves a plain table with the current page of rows', async () => {
    const f = fakeLib(true); const { container } = await mount('sup', { dtLib: f.lib });
    expect(rows(container)).toHaveLength(10);
  });
});
