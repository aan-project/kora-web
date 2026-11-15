// Demo of the DataTable adapter: sort, page, selection that survives both, export in the applied order, and the failure fallback.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pagination } from '../../design-system/components/Pagination.tsx';
import { pgTarget } from '../../domain/nav';
import { dtKey, dtOrder, hasDT, useDataTable, type DtLib, type SortDir } from '../../design-system/adapters/useDataTable.ts';
import { defaultDtLib } from '../../design-system/adapters/dtLib.ts';
import { KEYS, ROWS, sortRows, type DemoKey } from './demoData.ts';

const throwingLib: DtLib = { create: () => { throw new Error('simulated library failure'); } };
const HEAD: Record<DemoKey, string> = { name: 'Customer', segment: 'Segment', value: 'Value' };

export function TableDemo({ dtLib = defaultDtLib }: { dtLib?: DtLib | null }) {
  const [order, setOrder] = useState<[DemoKey, SortDir]>(['name', 'asc']);
  const [page, setPage] = useState(1);
  const [rpp, setRpp] = useState(10);
  const [sel, setSel] = useState<ReadonlySet<string>>(new Set());
  const [force, setForce] = useState(false);
  const [failed, setFailed] = useState(false);
  const [exp, setExp] = useState<{ src: 'library' | 'app'; ids: string[] } | null>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const allRef = useRef<HTMLInputElement>(null);

  const lib = force ? throwingLib : dtLib;
  const useDT = hasDT(lib) && !failed;
  const sorted = useMemo(() => sortRows(ROWS, order[0], order[1]), [order]);
  const pages = Math.max(1, Math.ceil(sorted.length / rpp));
  const pg = Math.min(page, pages);
  const start = (pg - 1) * rpp;
  const shownRows = useDT ? sorted : sorted.slice(start, start + rpp);
  const ids = shownRows.map((r) => r.id);

  useDataTable(tableRef, { keys: KEYS, order, page: pg, rpp, ids, hasA: false, lib: useDT ? lib : null, onFail: () => setFailed(true),
    onOrder: (k, d) => { setOrder([k as DemoKey, d]); setPage(1); setExp(null); } });

  const n = sel.size, total = ROWS.length;
  useEffect(() => { if (allRef.current) allRef.current.indeterminate = n > 0 && n < total; }, [n, total]);
  const toggle = (id: string) => setSel((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const toggleAll = () => setSel((s) => (s.size === total ? new Set() : new Set(ROWS.map((r) => r.id))));
  const doExport = () => { const lo = dtOrder(tableRef.current); setExp(lo ? { src: 'library', ids: lo } : { src: 'app', ids: sorted.map((r) => r.id) }); };
  const holderKey = useDT ? dtKey({ keys: KEYS, order, page: pg, rpp, ids }) : 'plain';

  return (
    <section data-testid="table-demo">
      <div className="tb">
        <label><input type="checkbox" data-testid="force-fail" checked={force} onChange={(e) => { setForce(e.target.checked); setFailed(false); }} /> Simulate library failure</label>
        <button type="button" data-testid="dt-retry" onClick={() => { setForce(false); setFailed(false); }}>Retry library</button>
        <button type="button" data-testid="export" onClick={doExport}>Export in applied order</button>
        <span data-testid="mode" data-mode={useDT ? 'library' : 'plain'}>{useDT ? 'DataTables active' : 'Plain table (library unavailable)'}</span>
        <span data-testid="selected">{n} selected</span>
      </div>
      <div className="tw" key={holderKey}>
        <table id="demo-tbl" ref={tableRef}>
          <thead><tr>
            <th className="ck"><input ref={allRef} type="checkbox" id="demo-selall" aria-label="Select all" checked={n === total} onChange={toggleAll} /></th>
            {KEYS.map((k) => <th key={k} data-k={k}>{HEAD[k]}</th>)}
          </tr></thead>
          <tbody>
            {shownRows.map((r) => (
              <tr key={r.id}>
                <td className="ck"><input type="checkbox" data-id={r.id} aria-label={'Select ' + r.id} checked={sel.has(r.id)} onChange={() => toggle(r.id)} /></td>
                <td>{r.name}</td><td>{r.segment}</td><td>{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination total={total} start={start} shown={Math.min(rpp, total - start)} pages={pages} page={pg} rpp={rpp} size="md"
        onPage={(v) => setPage(pgTarget(v, pg, pages))} onRpp={(r) => { setRpp(r); setPage(1); }} />
      <output data-testid="export-out" data-source={exp?.src ?? ''}>{exp ? exp.ids.join(',') : ''}</output>
      <output data-testid="order-state">{order[0] + ':' + order[1]}</output>
    </section>
  );
}
