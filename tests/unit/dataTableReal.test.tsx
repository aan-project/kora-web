// M5 slice 5.2: the REAL jQuery + DataTables 2.1.8 (npm) driving the adapter in jsdom. First run on the Mac; the sandbox has no copy of the library.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { defaultDtLib } from '../../src/design-system/adapters/dtLib';
import { dtOrder } from '../../src/design-system/adapters/useDataTable';
import type { SortDir } from '../../src/design-system/adapters/dtTypes';
import { adapterStats } from '../../src/design-system/adapters/lifecycle';
import { Harness, ids } from './helpers/dtHarness';

afterEach(() => { cleanup(); adapterStats.reset(); });
const rowIds = (t: HTMLTableElement) => Array.from(t.tBodies[0].rows).map((r) => r.cells[1].textContent);

function Stateful({ n, initial }: { n: number; initial: [string, SortDir] }) {
  const [order, setOrder] = useState<[string, SortDir]>(initial);
  const [page, setPage] = useState(1);
  return <div><button onClick={() => setPage(2)}>p2</button><Harness ids={ids(n)} order={order} page={page} rpp={10} onOrder={(k, d) => { setOrder([k, d]); setPage(1); }} /></div>;
}

describe('real DataTables through the adapter', () => {
  it('the library initialises from npm (hasDT is true)', () => { expect(defaultDtLib).not.toBeNull(); });

  it('pages 25 rows into 10, sorted by the controlled order, and exposes the applied order', () => {
    const { container } = render(<Harness ids={ids(25)} order={['a', 'desc']} page={1} rpp={10} />);
    const t = container.querySelector('table') as HTMLTableElement;
    expect(t.tBodies[0].rows).toHaveLength(10);
    expect(rowIds(t)[0]).toBe('r25');
    const order = dtOrder(t) as string[];
    expect(order).toHaveLength(25); expect(order[0]).toBe('r25'); expect(order[24]).toBe('r01');
  });

  it('displayStart follows the controlled page', () => {
    const { container } = render(<Harness ids={ids(25)} order={['a', 'asc']} page={2} rpp={10} />);
    const t = container.querySelector('table') as HTMLTableElement;
    expect(rowIds(t)[0]).toBe('r11'); expect(t.tBodies[0].rows).toHaveLength(10);
  });

  it('destroy() puts every row back, so the detached table is whole again', () => {
    const r = render(<Harness ids={ids(25)} order={['a', 'asc']} page={1} rpp={10} />);
    const t = r.container.querySelector('table') as HTMLTableElement;
    r.unmount();
    expect(t.tBodies[0].rows).toHaveLength(25);
    expect(adapterStats.snapshot.tablesLive).toBe(0);
  });

  it('clicking a sortable header reports the new order once; React then rebuilds the table in that order', async () => {
    const onOrder = vi.fn();
    function Wrap() { const [o, setO] = useState<[string, SortDir]>(['b', 'asc']); return <Harness ids={ids(12)} order={o} page={1} rpp={10} onOrder={(k, d) => { onOrder(k, d); setO([k, d]); }} />; }
    const { container } = render(<Wrap />);
    const before = container.querySelector('table') as HTMLTableElement;
    const th = before.tHead!.rows[0].cells[1];
    act(() => { fireEvent.click(th); });
    // DataTables sorts on a zero-delay timer after the click, so the event arrives asynchronously (as in the browser).
    await waitFor(() => expect(onOrder).toHaveBeenCalledTimes(1));
    expect(onOrder).toHaveBeenCalledWith('a', 'asc');
    const after = container.querySelector('table') as HTMLTableElement;
    expect(after).not.toBe(before);
    expect(rowIds(after)[0]).toBe('r01');
    expect(adapterStats.snapshot.tablesLive).toBe(1);
  });

  it('the select and action headers do not sort', async () => {
    const onOrder = vi.fn();
    const { container } = render(<Harness ids={ids(12)} order={['a', 'asc']} page={1} rpp={10} onOrder={onOrder} />);
    const t = container.querySelector('table') as HTMLTableElement;
    act(() => { fireEvent.click(t.tHead!.rows[0].cells[0]); fireEvent.click(t.tHead!.rows[0].cells[3]); });
    await new Promise((r) => setTimeout(r, 60));
    expect(onOrder).not.toHaveBeenCalled();
  });

  it('changing the page while rows are paged out does not make React fail (rule 3: the table is keyed)', () => {
    const { container, getByText } = render(<Stateful n={25} initial={['a', 'asc']} />);
    expect(() => act(() => { fireEvent.click(getByText('p2')); })).not.toThrow();
    const t = container.querySelector('table') as HTMLTableElement;
    expect(rowIds(t)[0]).toBe('r11');
  });

  it('50 build / tear-down cycles leave no live table', () => {
    for (let i = 0; i < 50; i++) render(<Harness ids={ids(15)} order={['a', i % 2 ? 'asc' : 'desc']} page={1 + (i % 2)} rpp={10} />).unmount();
    expect(adapterStats.snapshot).toMatchObject({ tablesCreated: 50, tablesDestroyed: 50, tablesLive: 0 });
  });

  it('rows toggled in place (checkbox) keep the instance and the applied order', () => {
    const { container } = render(<Harness ids={ids(12)} order={['a', 'desc']} page={1} rpp={10} />);
    const t = container.querySelector('table') as HTMLTableElement;
    const first = t.tBodies[0].querySelector('input') as HTMLInputElement;
    act(() => { fireEvent.click(first); });
    expect(first.checked).toBe(true); expect(dtOrder(t)?.[0]).toBe('r12'); expect(adapterStats.snapshot.tablesCreated).toBe(1);
  });
});
