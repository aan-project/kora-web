// Rule guard: a table's column definitions match its cells (TB-14; owner decision 2026-10-24). A fake table library records the options the adapter gives it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import type { DtHandle, DtInit, DtLib } from '../../../src/design-system/adapters/dtTypes';
import { initialTx, txList } from '../../../src/domain/cust360Tabs';
import { createSeed, txOf } from '../../../src/domain/data/seed';
import { roleHas, can } from '../../../src/domain/roles/access';
import { TxTab } from '../../../src/features/customers/Cust360Tx';

afterEach(cleanup);
const noop = () => undefined;
const A = { onField: noop, onQuery: noop, onClearQuery: noop, onStat: noop, onFilters: noop, onCols: noop, onExport: noop, onBulk: noop, onSel: noop, onSelAll: noop, onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onDtFail: noop };

describe('table columns match the data [TB-14]', () => {
  it('[TB-14] Customer 360 Transactions: every column index given to the library exists in the table (8 columns, no action column)', () => {
    const seen: DtInit[] = [];
    const lib: DtLib = { create: (_t: HTMLTableElement, init: DtInit): DtHandle => { seen.push(init); return { order: () => null, onOrder: () => noop, appliedRows: () => [], destroy: noop }; } };
    const D = createSeed(), base = txOf(D.TXN, D.CUS[0]!.id), O = initialTx();
    const { container } = render(<PrefsProvider><TxTab base={base} all={txList(base, O, 'en', {})} state={O} fx={{}} perms={{ export: roleHas('rm', 'export'), canExport: can('rm', 'export') }} dtFail={false} rebuild={0} dtLib={lib} actions={A} /></PrefsProvider>);
    const th = container.querySelectorAll('#ktbl-x thead th').length; expect(th).toBe(8); expect(seen.length).toBe(1);
    for (const tr of Array.from(container.querySelectorAll('#ktbl-x tbody tr'))) expect(tr.children.length).toBe(th);
    expect(Math.max(...seen[0]!.unsortable), `unsortable ${seen[0]!.unsortable} in a table of ${th} columns`).toBeLessThan(th);
    expect(seen[0]!.orderIdx).toBeLessThan(th);
  });
});
