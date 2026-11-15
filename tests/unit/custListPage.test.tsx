// M8 slice 8.1: behaviour of the Customers list page (loading through the scenario API, search, stat cards, filter / column drawers, selection, paging,
// row menu, Opportunities hand-off, scenarios). Markup parity with the prototype is in custListView.test.tsx; the table library is off here (dtLib null) unless a test supplies one.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { loadCustRows } from '../../src/domain/custList';
import { createHomeData } from '../../src/domain/home/data';
import { clearOppSeed, peekOppSeed } from '../../src/domain/opportunities';
import { CustListPage, type CustListPageProps } from '../../src/features/customers/CustListPage';
import type { DtInit, DtLib, SortDir } from '../../src/design-system/adapters/dtTypes';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
/** Turns a scenario on the way the QA panel does (activate runs the screen hooks). */
function Trigger({ id }: { id: string }) { const sc = useScenarioOptional(); return <button data-testid="trig" onClick={() => { void sc?.activate(id); }}>go</button>; }
function Page({ active = [], trigger, ...p }: { active?: string[]; trigger?: string } & CustListPageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider>{trigger ? <Trigger id={trigger} /> : null}<CustListPage dtLib={null} {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); clearOppSeed(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Parameters<typeof Page>[0] = {}) => { signIn(role); const r = render(<Page {...props} />); await settle(); return r; };
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const btn = (c: HTMLElement | Document, label: string) => c.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
const rows = (c: HTMLElement) => qa(c, '#ktbl-c tbody tr');
const N = createHomeData().seed.CUS.length;
const rmRows = loadCustRows(createHomeData().seed.CUS, 'rm', NAME.rm!, {}).length;

describe('loading', () => {
  it('shows the loading state, then the customers in scope of the signed-in role', async () => {
    signIn('rm'); const { container } = render(<Page />);
    expect(q(container, '.state')).toBeTruthy(); expect(q(container, '#ktbl-c')).toBeNull();
    await settle();
    expect(rows(container)).toHaveLength(Math.min(10, rmRows)); expect(qa(container, '.stats .stat')).toHaveLength(5);
    cleanup(); const m = await mount('mkt');
    expect(q(m.container, '.pgn .ctr')!.textContent).toBe(`Showing 1–10 of ${N}`);
  });
  it('a role without customers sees the empty state and no table', async () => {
    const { container } = await mount('adm');
    expect(q(container, '#ktbl-c')).toBeNull(); expect(container.textContent).toContain(T('cu.none'));
  });
  it('error scenario: error state, Retry heals and loads', async () => {
    signIn('mkt'); const { container } = render(<Page active={['cl-error']} />);
    await settle(700); expect(q(container, '#ktbl-c')).toBeNull(); expect(container.textContent).toContain(T('err.error.t'));
    fireEvent.click(btn(container, T('state.retry'))); await settle();
    expect(rows(container).length).toBeGreaterThan(0);
  });
  it('forbidden scenario: the error links back to Home and has no Retry', async () => {
    signIn('mkt'); const { container } = render(<Page active={['cl-forbidden']} />); await settle();
    expect(container.textContent).toContain(T('err.forbidden.t')); expect(q<HTMLAnchorElement>(container, 'a[href="#/home"]')).toBeTruthy();
  });
});

describe('search, stat cards and the filter drawer', () => {
  it('search narrows the list; no match gives the no-result state; Clear filters restores', async () => {
    const { container } = await mount('mkt');
    fireEvent.change(q(container, '#kq-c'), { target: { value: 'zzzz' } }); await settle(0);
    expect(q(container, '#ktbl-c')).toBeNull(); expect(container.textContent).toContain('No results for "zzzz"');
    fireEvent.click(btn(container, T('tbl.clearF'))); await settle(0);
    expect(q(container, '.pgn .ctr')!.textContent).toBe(`Showing 1–10 of ${N}`);
  });
  it('the search field switches what is searched', async () => {
    const { container } = await mount('mkt');
    fireEvent.change(q(container, 'select[aria-label="Search by"]'), { target: { value: 'id' } }); await settle(0);
    fireEvent.change(q(container, '#kq-c'), { target: { value: 'CUS-0001' } }); await settle(0);
    expect(rows(container)).toHaveLength(1); expect(rows(container)[0]!.textContent).toContain('CUS-0001');
  });
  it('a stat card filters, is pressed while on, and toggles off again', async () => {
    const { container } = await mount('mkt');
    const card = () => qa(container, '.stats .stat')[3]!; // Priority segment
    fireEvent.click(card()); await settle(0);
    expect(card().getAttribute('aria-pressed')).toBe('true'); expect(btn(container, T('tbl.adv') + ' (1)')).toBeTruthy();
    expect(qa(container, '#ktbl-c tbody tr').every((r) => r.textContent!.includes('Priority'))).toBe(true);
    fireEvent.click(card()); await settle(0);
    expect(card().getAttribute('aria-pressed')).toBe('false'); expect(q(container, '.pgn .ctr')!.textContent).toBe(`Showing 1–10 of ${N}`);
  });
  it('the With-opportunity card is a quick filter and the filter drawer filters by status, then Reset clears', async () => {
    const { container } = await mount('mkt');
    fireEvent.click(qa(container, '.stats .stat')[4]!); await settle(0);
    expect(qa(container, '.stats .stat')[4]!.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(qa(container, '.stats .stat')[0]!); await settle(0);
    fireEvent.click(btn(container, T('tbl.adv'))); await settle(0);
    const dlg = document.querySelector('[role="dialog"]') as HTMLElement;
    fireEvent.change(q(dlg, `select[aria-label="${T('tbl.status')}"]`), { target: { value: 'inactive' } }); await settle(0);
    expect(qa(container, '#ktbl-c tbody tr').every((r) => r.textContent!.includes(T('cst.inactive')))).toBe(true);
    fireEvent.click(qa(dlg, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.reset'))!); await settle(0);
    expect(q(container, '.pgn .ctr')!.textContent).toBe(`Showing 1–10 of ${N}`);
  });
  it('conflict scenario: Re-engagement with Status = Inactive gives the conflict state; Reset restores the list', async () => {
    signIn('mkt'); const { container } = render(<Page trigger="cl-conflict" />); await settle();
    expect(rows(container).length).toBeGreaterThan(0);
    fireEvent.click(q(container, '[data-testid="trig"]')); await settle();
    expect(q(container, '#ktbl-c')).toBeNull(); expect(container.textContent).toContain(T('cl.cfT'));
    fireEvent.click(btn(container, T('tbl.reset'))); await settle(0);
    expect(rows(container).length).toBeGreaterThan(0);
  });
});

describe('columns, selection, paging', () => {
  it('the columns drawer hides and restores a column', async () => {
    const { container } = await mount('mkt');
    const heads = () => qa(container, '#ktbl-c thead th').map((h) => h.textContent);
    expect(heads()).toContain(T('det.aum'));
    fireEvent.click(btn(container, T('tbl.colsT'))); await settle(0);
    const dlg = document.querySelector('[role="dialog"]') as HTMLElement;
    fireEvent.click(qa(dlg, 'label.chk').find((l) => l.textContent === T('det.aum'))!.querySelector('input') as HTMLInputElement); await settle(0);
    expect(heads()).not.toContain(T('det.aum'));
    fireEvent.click(qa(dlg, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.reset'))!); await settle(0); expect(heads()).toContain(T('det.aum'));
  });
  it('selecting rows shows the bulk bar with the count; select all marks every filtered row; clear removes the bar', async () => {
    const { container } = await mount('mkt');
    expect(q(container, '.bulk')).toBeNull();
    fireEvent.click(q(rows(container)[0]!, 'input[type="checkbox"]')); await settle(0);
    expect(q(container, '.bulk')!.textContent).toContain('1 selected'); expect((q(container, '#kselall-c') as HTMLInputElement).indeterminate).toBe(true);
    fireEvent.click(q(container, '#kselall-c')); await settle(0);
    expect(q(container, '.bulk')!.textContent).toContain(`${N} selected`);
    fireEvent.click(btn(container, T('tbl.clear'))); await settle(0); expect(q(container, '.bulk')).toBeNull();
  });
  it('page size and page buttons move through the list', async () => {
    const { container } = await mount('mkt');
    fireEvent.change(q(container, '.pgn select'), { target: { value: '5' } }); await settle(0);
    expect(rows(container)).toHaveLength(5);
    fireEvent.click(btn(container, 'next')); await settle(0);
    expect(q(container, '.pgn .ctr')!.textContent).toBe(`Showing 6–10 of ${N}`);
  });
});

describe('actions', () => {
  it('bulk Add to audience and Export call the hooks with the selected ids; a role without segment access has no audience action', async () => {
    const onAudience = vi.fn(), onExport = vi.fn(); const { container } = await mount('mkt', { onAudience, onExport });
    fireEvent.click(q(rows(container)[0]!, 'input[type="checkbox"]')); fireEvent.click(q(rows(container)[1]!, 'input[type="checkbox"]')); await settle(0);
    const bulk = q(container, '.bulk');
    fireEvent.click(qa(bulk, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.audience'))!);
    expect(onAudience).toHaveBeenCalledWith(['CUS-0001', 'CUS-0002']);
    fireEvent.click(qa(bulk, 'button').find((b) => b.getAttribute('aria-label') === T('tbl.export'))!);
    expect(onExport).toHaveBeenCalledWith(['CUS-0001', 'CUS-0002']);
    cleanup(); const rm = await mount('rm');
    fireEvent.click(q(rows(rm.container)[0]!, 'input[type="checkbox"]')); await settle(0);
    expect(qa(q(rm.container, '.bulk'), 'button').find((b) => b.getAttribute('aria-label') === T('tbl.audience'))).toBe(undefined);
  });
  it('the toolbar Export calls onExportAll', async () => {
    const onExportAll = vi.fn(); const { container } = await mount('mkt', { onExportAll });
    fireEvent.click(qa(q(container, '.tb'), 'button').find((b) => b.getAttribute('aria-label') === T('tbl.export'))!);
    expect(onExportAll).toHaveBeenCalledTimes(1);
  });
  it('row menu: Add to audience calls onAudience with the row id; Escape closes it', async () => {
    const onAudience = vi.fn(), onExport = vi.fn(); const { container } = await mount('mkt', { onAudience, onExport });
    const first = rows(container)[0]!;
    fireEvent.click(btn(first, T('tbl.more'))); await settle(0);
    const menu = document.querySelector('[role="menu"]') as HTMLElement;
    expect(qa(menu, 'button').map((b) => b.getAttribute('aria-label'))).toEqual([T('tbl.audience'), T('tbl.export')]);
    fireEvent.click(qa(menu, 'button')[0]!); await settle(0);
    expect(onAudience).toHaveBeenCalledWith(['CUS-0001']); expect(document.querySelector('[role="menu"]')).toBeNull();
    fireEvent.click(btn(first, T('tbl.more'))); await settle(0); fireEvent.keyDown(document, { key: 'Escape' }); await settle(0);
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
  it('the row Opportunities button hands the customer name to the Opportunities list and navigates there', async () => {
    const { container } = await mount('mkt');
    const first = rows(container)[0]!, name = q(first, 'td.f2 div')!.textContent!;
    fireEvent.click(qa(first, 'button').find((b) => b.textContent === T('nav.opportunities'))!);
    expect(location.hash).toBe('#/opportunities'); expect(peekOppSeed()).toEqual({ q: name, field: 'cust', page: 1 });
  });
  it('the View link points at the Customer 360 route', async () => {
    const { container } = await mount('mkt');
    expect(q<HTMLAnchorElement>(rows(container)[0]!, 'a')!.getAttribute('href')).toBe('#/customers/CUS-0001');
  });
});

describe('data scenarios', () => {
  it('missing owner / duplicate scenarios show their alerts and the Refresh button reloads', async () => {
    signIn('mkt'); const { container } = render(<Page active={['r-cl-owner', 'cl-dup']} />); await settle();
    const al = qa(container, '.al').map((a) => a.textContent!);
    expect(al.some((x) => x.includes('have no assigned RM'))).toBe(true); expect(al.some((x) => x.includes('duplicate customers'))).toBe(true);
    expect(qa(container, '#ktbl-c tbody tr.dup').length).toBeGreaterThan(0);
    fireEvent.click(qa(container, '.al button').find((b) => b.getAttribute('aria-label') === T('det.refresh'))!); await settle();
    expect(rows(container).length).toBeGreaterThan(0);
  });
  it('no-result scenario shows the empty search state', async () => {
    signIn('mkt'); const { container } = render(<Page active={['cl-noresult']} />); await settle();
    expect(q(container, '#ktbl-c')).toBeNull(); expect(container.textContent).toContain('No results');
  });
});

/** A stand-in for the table library: records how it is started and lets the test click a column header. */
function fakeLib() {
  const calls: DtInit[] = []; let cb: (() => void) | null = null, ord: [number, SortDir] | null = null;
  const lib: DtLib = { create: (_t, init) => { calls.push(init); ord = [init.orderIdx, init.orderDir]; return { order: () => ord, onOrder: (f) => { cb = f; return () => { cb = null; }; }, appliedRows: () => [], destroy: () => undefined }; } };
  return { lib, calls, header: async (idx: number, dir: SortDir) => { ord = [idx, dir]; await act(async () => { cb?.(); }); } };
}
describe('with the table library', () => {
  it('renders every filtered row and starts the library on the default sort (name, ascending)', async () => {
    const f = fakeLib(); const { container } = await mount('mkt', { dtLib: f.lib });
    expect(rows(container)).toHaveLength(N);
    expect(f.calls.at(-1)).toEqual({ orderIdx: 1, orderDir: 'asc', pageLength: 10, displayStart: 0, unsortable: [0, 8] });
  });
  it('a header click becomes the list order and restarts the library on it', async () => {
    const f = fakeLib(); await mount('mkt', { dtLib: f.lib });
    await f.header(3, 'desc'); await settle(0);
    expect(f.calls.at(-1)).toMatchObject({ orderIdx: 3, orderDir: 'desc', displayStart: 0 });
  });
});
