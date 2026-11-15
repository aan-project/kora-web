// M5 slice 5.3: the adapter demo page. DataTables is the REAL library (jsdom); the chart library is a fake (real ApexCharts needs a real browser: slice 5.4).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { AdaptersDemo } from '../../src/demo/adapters/AdaptersDemo';
import { ROWS, sortRows } from '../../src/demo/adapters/demoData';
import type { ChartHandle, ChartOptions } from '../../src/design-system/adapters/chartTypes';
import { adapterStats } from '../../src/design-system/adapters/lifecycle';

interface Rec { id: string; opts: ChartOptions; updates: number; destroyed: number }
let charts: Rec[] = [];
class FakeChart implements ChartHandle {
  rec: Rec;
  constructor(el: HTMLElement, opts: ChartOptions) { this.rec = { id: el.dataset.chart ?? '', opts, updates: 0, destroyed: 0 }; charts.push(this.rec); }
  render() {} updateOptions() { this.rec.updates++; } destroy() { this.rec.destroyed++; }
}

beforeEach(() => { localStorage.clear(); charts = []; adapterStats.reset(); });
afterEach(() => cleanup());

const mount = (path = '/table') => render(<PrefsProvider><MemoryRouter initialEntries={[path]}><AdaptersDemo chartLib={FakeChart} /></MemoryRouter></PrefsProvider>);
type R = ReturnType<typeof mount>;
const shownIds = (r: R) => Array.from(r.container.querySelectorAll<HTMLInputElement>('#demo-tbl tbody input[data-id]')).map((i) => i.dataset.id);
const expectIds = (key: 'name' | 'segment' | 'value', dir: 'asc' | 'desc', from = 0, n = 10) => sortRows(ROWS, key, dir).slice(from, from + n).map((x) => x.id);
const out = (r: R, id: string) => r.getByTestId(id);
const sortBy = async (r: R, key: string, state: string) => {
  act(() => { fireEvent.click(r.container.querySelector(`th[data-k="${key}"]`) as HTMLElement); });
  await waitFor(() => expect(out(r, 'order-state').textContent).toBe(state));
};

describe('table demo (real DataTables)', () => {
  it('starts with the library active, the first page in the app sort order', () => {
    const r = mount();
    expect(out(r, 'mode').dataset.mode).toBe('library');
    expect(shownIds(r)).toEqual(expectIds('name', 'asc'));
    expect(adapterStats.snapshot.tablesLive).toBe(1);
  });

  it('a header click sorts: the app state follows, the page resets, the table is rebuilt in that order', async () => {
    const r = mount();
    await sortBy(r, 'value', 'value:asc');
    expect(shownIds(r)).toEqual(expectIds('value', 'asc'));
    await sortBy(r, 'value', 'value:desc');
    expect(shownIds(r)).toEqual(expectIds('value', 'desc'));
    expect(adapterStats.snapshot.tablesLive).toBe(1);
  });

  it('paging moves through the sorted rows and keeps exactly one library instance', () => {
    const r = mount();
    act(() => { fireEvent.click(r.getByRole('button', { name: 'next' })); });
    expect(shownIds(r)).toEqual(expectIds('name', 'asc', 10));
    act(() => { fireEvent.click(r.getByRole('button', { name: '4' })); });   // DS 2.92 (TB-27): the last page is a number, there is no "last" icon button
    expect(shownIds(r)).toEqual(expectIds('name', 'asc', 30));
    expect(adapterStats.snapshot.tablesLive).toBe(1);
  });

  it('the selection survives paging and sorting, and select-all covers every page', async () => {
    const r = mount();
    const first = shownIds(r)[0] as string;
    act(() => { fireEvent.click(r.container.querySelector(`input[data-id="${first}"]`) as HTMLElement); });
    expect(out(r, 'selected').textContent).toBe('1 selected');
    expect((r.container.querySelector('#demo-selall') as HTMLInputElement).indeterminate).toBe(true);
    act(() => { fireEvent.click(r.getByRole('button', { name: 'next' })); });
    await sortBy(r, 'segment', 'segment:asc');
    expect(out(r, 'selected').textContent).toBe('1 selected');
    act(() => { fireEvent.click(r.container.querySelector('#demo-selall') as HTMLElement); });
    expect(out(r, 'selected').textContent).toBe('40 selected');
    expect(shownIds(r).every((id) => (r.container.querySelector(`input[data-id="${id}"]`) as HTMLInputElement).checked)).toBe(true);
  });

  it('export reads the library applied order (all 40 rows), not the 10 on screen', async () => {
    const r = mount();
    await sortBy(r, 'value', 'value:asc');
    await sortBy(r, 'value', 'value:desc');
    act(() => { fireEvent.click(r.getByTestId('export')); });
    expect(out(r, 'export-out').dataset.source).toBe('library');
    expect(out(r, 'export-out').textContent).toBe(expectIds('value', 'desc', 0, 40).join(','));
  });

  it('a library failure falls back to a plain paged table; export then uses the app order; Retry brings the library back', () => {
    const r = mount();
    act(() => { fireEvent.click(r.getByTestId('force-fail')); });
    expect(out(r, 'mode').dataset.mode).toBe('plain');
    expect(shownIds(r)).toEqual(expectIds('name', 'asc'));
    expect(adapterStats.snapshot.tablesLive).toBe(0);
    act(() => { fireEvent.click(r.getByRole('button', { name: 'next' })); });
    expect(shownIds(r)).toEqual(expectIds('name', 'asc', 10));
    act(() => { fireEvent.click(r.getByTestId('export')); });
    expect(out(r, 'export-out').dataset.source).toBe('app');
    act(() => { fireEvent.click(r.getByTestId('dt-retry')); });
    expect(out(r, 'mode').dataset.mode).toBe('library');
    expect(adapterStats.snapshot.tablesLive).toBe(1);
  });
});

describe('chart demo (fake chart library)', () => {
  it('draws two charts; Change data updates both in place', () => {
    const r = mount('/chart');
    expect(charts.map((c) => c.id)).toEqual(['dist', 'trend']);
    act(() => { fireEvent.click(r.getByTestId('chart-data')); });
    expect(charts).toHaveLength(2); expect(charts.map((c) => c.updates)).toEqual([1, 1]);
  });

  it('switching to dark recreates both charts, and the new ones are built dark', () => {
    const r = mount('/chart');
    act(() => { fireEvent.click(r.getByTestId('mode-dark')); });
    expect(charts).toHaveLength(4); expect(charts.slice(0, 2).every((c) => c.destroyed === 1)).toBe(true);
    expect(charts.slice(2).every((c) => (c.opts as { theme: ChartOptions }).theme.mode === 'dark')).toBe(true);
    expect(adapterStats.snapshot.chartsLive).toBe(2);
  });

  it('a failing build shows the error state in both cards; Retry heals them', () => {
    const r = mount('/chart');
    act(() => { fireEvent.click(r.getByTestId('chart-fail')); });
    act(() => { fireEvent.click(r.getByTestId('chart-data')); });
    expect(r.getAllByText('Chart unavailable')).toHaveLength(2);
    expect(adapterStats.snapshot.chartsLive).toBe(0);
    act(() => { fireEvent.click(r.getAllByRole('button', { name: /retry/i })[0] as HTMLElement); });
    expect(r.queryAllByText('Chart unavailable')).toHaveLength(0);
    expect(adapterStats.snapshot.chartsLive).toBe(2);
  });
});

describe('navigation leaves nothing behind', () => {
  it('table → chart → blank, 50 times: no live table or chart at the end', () => {
    const r = mount('/table');
    const go = (name: string) => act(() => { fireEvent.click(r.getByRole('link', { name })); });
    for (let i = 0; i < 50; i++) { go('Chart'); go('Table'); go('Blank'); go('Table'); }
    expect(adapterStats.snapshot.tablesLive).toBe(1);
    go('Blank');
    const s = adapterStats.snapshot;
    expect(s.tablesLive).toBe(0); expect(s.chartsLive).toBe(0);
    expect(s.tablesCreated).toBe(101); expect(s.chartsCreated).toBe(100);
  }, 60_000);
});
