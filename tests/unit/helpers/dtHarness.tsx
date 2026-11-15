// Shared test table for the DataTable adapter: select column, two data columns (a = id, b), action column. The element that holds the table is keyed, like a feature must (rule 3): DataTables moves the table into its own wrapper div, so React must never remove the <table> node itself.
import { useRef } from 'react';
import { dtKey, useDataTable, type DtLib, type SortDir } from '../../../src/design-system/adapters/useDataTable';

export interface HarnessProps {
  ids: string[]; order: [string, SortDir]; page: number; rpp: number; lib?: DtLib | null;
  onOrder?: (k: string, d: SortDir) => void; onFail?: (e: unknown) => void; hasA?: boolean; noSel?: boolean;
}
export const KEYS = ['a', 'b'];

export function Harness(p: HarnessProps) {
  const ref = useRef<HTMLTableElement>(null);
  useDataTable(ref, { keys: KEYS, order: p.order, page: p.page, rpp: p.rpp, ids: p.ids, onOrder: p.onOrder ?? (() => {}), onFail: p.onFail, lib: p.lib, hasA: p.hasA, noSel: p.noSel });
  return (
    <div className="tw" key={dtKey({ keys: KEYS, order: p.order, page: p.page, rpp: p.rpp, ids: p.ids })}>
    <table id="t" ref={ref}>
      <thead><tr><th className="ck"><span className="dt-column-order" /></th><th>A</th><th>B</th><th className="fr"><span className="dt-column-order" /></th></tr></thead>
      <tbody>{p.ids.map((id) => <tr key={id}><td><input type="checkbox" data-id={id} /></td><td>{id}</td><td>{id.slice(-1)}</td><td /></tr>)}</tbody>
    </table>
    </div>
  );
}
export const ids = (n: number) => Array.from({ length: n }, (_, i) => 'r' + String(i + 1).padStart(2, '0'));
