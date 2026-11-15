// The DataTables adapter is told which columns are sortable and which one to sort by, by index. The caller has to say whether its table has a selection column (noSel).
// The Signal-rules tables have none; when this was missing DataTables got a target one past the last column and raised
// "DataTables warning: table id=ktbl-sr - Requested unknown parameter '8' for row 0, column 8", and the initial sort used the next column.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import type { DtInit, DtLib } from '../../src/design-system/adapters/dtTypes';
import { srKitInit, srKitList, SR_NOFX, srSeed, type SrKitPre, type SrListCtx } from '../../src/domain/rules';
import { createSeed } from '../../src/domain/data/seed.ts';
import { RulesKitTable, type RulesKitActions } from '../../src/features/rules/RulesKitTable';

afterEach(cleanup);
const noop = () => undefined;
const AC: RulesKitActions = { onField: noop, onQuery: noop, onClearQuery: noop, onFilters: noop, onCols: noop, onPage: noop, onRpp: noop, onOrder: noop, onClear: noop, onMenu: noop, onDtFail: noop, onResult: noop, onGo: noop };
const S0 = createSeed();

function mountKit(pre: SrKitPre, role: 'adm' = 'adm', hideCols: string[] = []) {
  const inits: DtInit[] = [];
  const lib: DtLib = { create: (_t, init) => { inits.push(init); return { order: () => [init.orderIdx, init.orderDir], onOrder: () => () => undefined, appliedRows: () => [], destroy: noop }; } };
  const ctx: SrListCtx = { rules: srSeed(), role, actor: 'Fikri Ramadhan', fx: SR_NOFX, d: { CUS: S0.CUS, OPPS: S0.OPPS, TXN: S0.TXN }, lang: 'en' };
  const state = srKitInit(pre); hideCols.forEach((k) => { (state.cols as Record<string, boolean>)[k] = false; });
  const rows = srKitList(pre, state, ctx);
  const r = render(<PrefsProvider><RulesKitTable pre={pre} rows={rows} state={state} ctx={ctx} dtFail={false} rebuild={0} dtLib={lib} actions={AC} /></PrefsProvider>);
  return { inits, heads: Array.from(r.container.querySelectorAll('thead th')), state };
}

describe('Signal-rules tables tell the adapter the right column indexes', () => {
  for (const pre of ['sr'] as const) {   // the review queue table 'srq' was removed with the maker-checker (RL-02)
    it(`${pre}: the only unsortable column is the last one (actions) and nothing points past the last column`, () => {
      const { inits, heads } = mountKit(pre);
      expect(heads.length).toBeGreaterThan(2);
      expect(inits).toHaveLength(1);
      expect(inits[0]!.unsortable).toEqual([heads.length - 1]);
      expect(heads[heads.length - 1]!.className).toContain('fr');
    });
    it(`${pre}: the initial sort column is the header of the ordered key (no off-by-one)`, () => {
      const { inits, heads, state } = mountKit(pre);
      const i = inits[0]!.orderIdx;
      expect(i).toBeGreaterThanOrEqual(0); expect(i).toBeLessThan(heads.length - 1);
      expect(state.order[0]).toBeTruthy();
    });
    it(`${pre}: with fewer columns shown the targets still fit the table`, () => {
      const hide = ['hit', 'updated', 'ver'];
      const { inits, heads } = mountKit(pre, 'adm', hide);
      expect(inits.at(-1)!.unsortable).toEqual([heads.length - 1]);
    });
  }
});
