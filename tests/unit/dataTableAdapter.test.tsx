// M5 slice 5.2: DataTable adapter rules, with an injected fake library (the real DataTables is in dataTableReal.test.tsx).
// Source-derived from the prototype's initDT() / dtOrder() and the blueprint's adapter rules.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { dtKey, dtOrder, hasDT, type DtLib } from '../../src/design-system/adapters/useDataTable';
import type { DtHandle, DtInit } from '../../src/design-system/adapters/dtTypes';
import { adapterStats } from '../../src/design-system/adapters/lifecycle';
import { Harness, ids } from './helpers/dtHarness';

interface Made { table: HTMLTableElement; init: DtInit; sort: [number, 'asc' | 'desc'] | null; subs: Set<() => void>; destroyed: number }
let made: Made[] = [];
const fake: DtLib = {
  create(table, init) {
    const m: Made = { table, init, sort: [init.orderIdx, init.orderDir], subs: new Set(), destroyed: 0 };
    made.push(m);
    const h: DtHandle = {
      order: () => m.sort,
      onOrder: (cb) => { m.subs.add(cb); return () => { m.subs.delete(cb); }; },
      appliedRows: () => Array.from(table.tBodies[0].rows).reverse(),
      destroy: () => { m.destroyed++; },
    };
    return h;
  },
};
const click = (m: Made, idx: number, dir: 'asc' | 'desc') => { m.sort = [idx, dir]; [...m.subs].forEach((f) => f()); };
const base = { ids: ids(5), order: ['b', 'desc'] as ['b', 'desc'], page: 3, rpp: 10, lib: fake };

beforeEach(() => { made = []; adapterStats.reset(); });
afterEach(() => cleanup());

describe('initDT options', () => {
  it('maps order key, page and page size like the prototype (selection column offsets the index by one)', () => {
    render(<Harness {...base} />);
    expect(made).toHaveLength(1);
    expect(made[0].init).toEqual({ orderIdx: 2, orderDir: 'desc', pageLength: 10, displayStart: 20, unsortable: [0, 3] });
  });
  it('unsortable targets follow hasA / noSel', () => {
    const t = (p: { hasA?: boolean; noSel?: boolean }) => { made = []; const r = render(<Harness {...base} {...p} />); const i = made[0].init; r.unmount(); return i; };
    expect(t({ hasA: true, noSel: true })).toMatchObject({ orderIdx: 1, unsortable: [2] });
    expect(t({ hasA: false })).toMatchObject({ orderIdx: 2, unsortable: [0] });
    expect(t({ hasA: false, noSel: true })).toMatchObject({ orderIdx: 1, unsortable: [] });
  });
  it('an order key that is not a column falls back to the first data column', () => {
    render(<Harness {...base} order={['zzz', 'asc']} />);
    expect(made[0].init).toMatchObject({ orderIdx: 1, orderDir: 'asc' });
  });
  it('removes the sort arrows of the selection and action headers only', () => {
    const { container } = render(<Harness {...base} />);
    expect(container.querySelectorAll('.dt-column-order')).toHaveLength(0);
  });
});

describe('order.dt handling (controlled order)', () => {
  it('a different column or direction calls onOrder with the key and direction', () => {
    const onOrder = vi.fn();
    render(<Harness {...base} onOrder={onOrder} />);
    click(made[0], 1, 'asc'); expect(onOrder).toHaveBeenLastCalledWith('a', 'asc');
    click(made[0], 2, 'asc'); expect(onOrder).toHaveBeenLastCalledWith('b', 'asc');
  });
  it('the current order, or a column that is not a data column, is ignored', () => {
    const onOrder = vi.fn();
    render(<Harness {...base} onOrder={onOrder} />);
    click(made[0], 2, 'desc'); click(made[0], 0, 'asc'); click(made[0], 9, 'asc');
    expect(onOrder).not.toHaveBeenCalled();
  });
  it('an empty sort is ignored', () => {
    const onOrder = vi.fn();
    render(<Harness {...base} onOrder={onOrder} />);
    made[0].sort = null; [...made[0].subs].forEach((f) => f());
    expect(onOrder).not.toHaveBeenCalled();
  });
});

describe('lifecycle', () => {
  it('rebuilds on every controlled change, destroying the previous instance first', () => {
    const { rerender } = render(<Harness {...base} />);
    rerender(<Harness {...base} page={4} />);
    rerender(<Harness {...base} page={4} order={['a', 'asc']} />);
    rerender(<Harness {...base} page={4} order={['a', 'asc']} rpp={20} />);
    expect(made).toHaveLength(4); expect(made.slice(0, 3).every((m) => m.destroyed === 1)).toBe(true); expect(made[3].destroyed).toBe(0);
    expect(adapterStats.snapshot).toMatchObject({ tablesCreated: 4, tablesDestroyed: 3, tablesLive: 1 });
  });
  it('a re-render with the same inputs keeps the instance (a selection toggle must not rebuild)', () => {
    const { rerender } = render(<Harness {...base} />);
    rerender(<Harness {...base} />);
    expect(made).toHaveLength(1); expect(made[0].destroyed).toBe(0);
  });
  it('new rows (different ids) rebuild the library on the NEW table element', () => {
    const { rerender } = render(<Harness {...base} />);
    rerender(<Harness {...base} ids={ids(6)} />);
    expect(made).toHaveLength(2); expect(made[1].table).not.toBe(made[0].table); expect(made[1].table.tBodies[0].rows).toHaveLength(6);
    expect(made[0].destroyed).toBe(1);
  });
  it('the old instance stops listening once destroyed', () => {
    const onOrder = vi.fn();
    const { rerender } = render(<Harness {...base} onOrder={onOrder} />);
    rerender(<Harness {...base} onOrder={onOrder} page={1} />);
    expect(made[0].subs.size).toBe(0); expect(made[1].subs.size).toBe(1);
  });
  it('unmount destroys the instance; 50 mount / unmount cycles leave nothing live', () => {
    for (let i = 0; i < 50; i++) render(<Harness {...base} />).unmount();
    expect(made).toHaveLength(50); expect(made.every((m) => m.destroyed === 1 && m.subs.size === 0)).toBe(true);
    expect(adapterStats.snapshot).toMatchObject({ tablesCreated: 50, tablesDestroyed: 50, tablesLive: 0 });
  });
  it('a destroy() that throws is swallowed and still counted', () => {
    const bad: DtLib = { create: (t, i) => { const h = fake.create(t, i); return { ...h, destroy: () => { throw new Error('x'); } }; } };
    const r = render(<Harness {...base} lib={bad} />);
    expect(() => r.unmount()).not.toThrow(); expect(adapterStats.snapshot.tablesLive).toBe(0);
  });
});

describe('library that wraps the table (DataTables does: div.dt-container)', () => {
  const wrapping: DtLib = {
    create(table, init) {
      const h = fake.create(table, init);
      const box = document.createElement('div'); box.className = 'dt-container';
      table.parentNode!.insertBefore(box, table); box.appendChild(table);
      return { ...h, destroy: () => { h.destroy(); box.parentNode?.insertBefore(table, box); box.remove(); } };
    },
  };
  it('a controlled change does not make React remove a node it no longer owns (the keyed holder is replaced, not the table)', () => {
    const { rerender, container } = render(<Harness {...base} lib={wrapping} />);
    expect(container.querySelector('.dt-container > table')).not.toBeNull();
    expect(() => rerender(<Harness {...base} lib={wrapping} page={4} />)).not.toThrow();
    expect(() => rerender(<Harness {...base} lib={wrapping} ids={ids(7)} />)).not.toThrow();
    expect(container.querySelectorAll('table')).toHaveLength(1);
    expect(adapterStats.snapshot.tablesLive).toBe(1);
  });
  it('unmount is clean too', () => {
    const r = render(<Harness {...base} lib={wrapping} />);
    expect(() => r.unmount()).not.toThrow();
  });
});

describe('failure and absence', () => {
  it('a throwing create reports onFail once and leaves no instance (prototype ui.dtFail)', () => {
    const onFail = vi.fn();
    const bad: DtLib = { create: () => { throw new Error('boom'); } };
    render(<Harness {...base} lib={bad} onFail={onFail} />);
    expect(onFail).toHaveBeenCalledTimes(1); expect(adapterStats.snapshot.tablesLive).toBe(0);
  });
  it('no library: nothing happens and onFail is not called (prototype: hasDT() false renders a plain table)', () => {
    const onFail = vi.fn();
    render(<Harness {...base} lib={null} onFail={onFail} />);
    expect(onFail).not.toHaveBeenCalled(); expect(adapterStats.snapshot.tablesCreated).toBe(0);
    expect(hasDT(null)).toBe(false); expect(hasDT(fake)).toBe(true);
  });
});

describe('dtOrder (export order)', () => {
  it('returns the ids in the library applied order, not the DOM order React rendered', () => {
    const { container } = render(<Harness {...base} ids={ids(4)} />);
    expect(dtOrder(container.querySelector('table'))).toEqual(['r04', 'r03', 'r02', 'r01']);
  });
  it('is null without a live instance (after unmount, with no library, or without a table)', () => {
    const r = render(<Harness {...base} />);
    const table = r.container.querySelector('table');
    r.unmount();
    expect(dtOrder(table)).toBeNull(); expect(dtOrder(null)).toBeNull();
    const r2 = render(<Harness {...base} lib={null} />);
    expect(dtOrder(r2.container.querySelector('table'))).toBeNull();
  });
  it('rows without a checkbox id are skipped', () => {
    const { container } = render(<Harness {...base} ids={ids(3)} />);
    container.querySelector('tbody tr')?.querySelector('input')?.removeAttribute('data-id');
    expect(dtOrder(container.querySelector('table'))).toHaveLength(2);
  });
});

describe('dtKey', () => {
  const k = { keys: ['a', 'b'], order: ['a', 'asc'] as ['a', 'asc'], page: 1, rpp: 10, ids: ['x', 'y'] };
  it('changes with every input and is stable for equal inputs', () => {
    const s = dtKey(k);
    expect(dtKey({ ...k })).toBe(s);
    for (const v of [{ keys: ['a'] }, { order: ['a', 'desc'] as ['a', 'desc'] }, { order: ['b', 'asc'] as ['b', 'asc'] }, { page: 2 }, { rpp: 20 }, { ids: ['y', 'x'] }]) expect(dtKey({ ...k, ...v })).not.toBe(s);
  });
});
