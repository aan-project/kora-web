// The table of the List pattern (rules TB-06, TB-07, TB-11, TB-17, DK-08, DK-11) for a feature whose rows are in memory and short: the toolbar (search combo, Advanced filter with the count of the filters in use,
// Show / hide columns as the right-most control), the table with a frozen first and action column, the standard Pagination, and the two drawers (Advanced filter, Show / hide columns, size sm).
// Made of existing parts only (SearchBar, Button, Select, ColumnsDrawer, Drawer, Pagination, EmptyState), like FormShell; the first column, the columns and their cells come from the page that uses it.
// The choice of columns is remembered per table (`kora.react.cols.<id>`, TB-11).
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Button } from '../../design-system/components/Button';
import { SearchBar, Select } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { Pagination } from '../../design-system/components/Pagination';
import { EmptyState } from '../../design-system/components/States';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { fill } from '../../i18n/fill';
import { loadCols, saveCols, type ColState } from '../../lib/colPrefs';
import { ColumnsDrawer } from './ColumnsDrawer';
import { useTableSort, type SortKeys } from './tableSort';
import { Fld } from './Fld';
import { useRowSummary } from './useRowSummary';
import { useToolbarMore } from './useToolbarMore';
import { RowSummaryLayout } from '../../design-system/components/RowSummary';

/** A column: its key, its header (already translated), the cell and the plain text the search looks in. */
export interface LtCol<R> { k: string; h: string; cell: (r: R) => ReactNode; text: (r: R) => string; num?: boolean; /** a class of the header and of the cells (the columns of the permission matrix are centred: `pmc`) */ cls?: string; min?: number; /** the value the column sorts by when it is not its text (a number, a date); `false`: the column is not sortable */ sort?: ((r: R) => string | number) | false }
/** A filter of the Advanced filter drawer: a choice among `opts` ([value, label]); `pick` gives the value of a row (an empty choice means no filter). */
export interface LtFilter<R> { k: string; label: string; opts: readonly (readonly [string, string])[]; pick: (r: R) => string }
/** What the person sees now: the rows that pass the search and the filters, in the order of the sort (all pages), and the visible columns after the first one. */
export interface ListTableView<R> { rows: readonly R[]; cols: readonly LtCol<R>[] }
export interface ListTableProps<R> {
  /** the table id (`ktbl-<id>`) and the key of the remembered columns */
  id: string; rows: readonly R[]; rowKey: (r: R) => string; first: LtCol<R>; cols: readonly LtCol<R>[];
  /** the cell of the action column (at most three buttons, TB-09); without it the table has none */
  action?: (r: R) => ReactNode; filters?: readonly LtFilter<R>[]; minW?: number; rpp?: number;
  /** buttons of the page for this table, in the toolbar to the left of Show / hide columns (for example Re-export on the exported problem reports) */ tools?: ReactNode | ((view: ListTableView<R>) => ReactNode);
  /** the Row summary of a row (rules RSM-01 to RSM-04): a `RowSummaryPanel` for the clicked row; with it, and the person's preference on, the action column is not drawn and the panel holds the actions. `close` closes the panel. */
  summary?: (r: R, close: () => void) => ReactNode;
  /** 'l2' when the table is inside a drawer: its own drawers (Advanced filter, Show / hide columns) then open over it */ layer?: string;
}

const cc = <R,>(c: LtCol<R>): string => [c.num ? 'num' : '', c.cls ?? ''].filter(Boolean).join(' ');
export const sizeOf = (v: string) => (['sm', 'md', 'lg'].includes(v) ? v : 'md');

export function ListTable<R>({ id, rows, rowKey, first, cols, action, filters = [], minW = 720, rpp: rpp0 = 5, tools: toolsProp, summary, layer = '' }: ListTableProps<R>) {
  const { t, prefs } = usePrefs(), ts = sizeOf(prefs.table), size = 'md';
  const defs = useMemo(() => Object.fromEntries(cols.map((c) => [c.k, true])) as ColState, [cols]);
  const [q, setQ] = useState(''), [qf, setQf] = useState('all'), [f, setF] = useState<Record<string, string>>({}), [page, setPage] = useState(1), [rpp, setRpp] = useState(rpp0);
  const [vis, setVis] = useState<ColState>(() => loadCols(id, defs)), [filtOpen, setFiltOpen] = useState(false), [colsOpen, setColsOpen] = useState(false);
  useEffect(() => { saveCols(id, vis); }, [id, vis]);
  const fc = filters.filter((x) => f[x.k]).length;
  const list = useMemo(() => {
    const s = q.trim().toLowerCase(), all = [first, ...cols];
    return rows.filter((r) => filters.every((x) => !f[x.k] || x.pick(r) === f[x.k]) && (!s || (qf === 'all' ? all : all.filter((c) => c.k === qf)).some((c) => c.text(r).toLowerCase().includes(s))));
  }, [rows, q, qf, f, filters, first, cols]);
  const keys = useMemo<SortKeys<R>>(() => Object.fromEntries([first, ...cols].filter((c) => c.sort !== false).map((c) => [c.k, (c.sort ? c.sort : c.text) as (r: R) => string | number])), [first, cols]);
  const { rows: sorted, head } = useTableSort(list, keys, () => setPage(1));
  const pg = pageOf(sorted, page, rpp), shown = cols.filter((c) => vis[c.k] !== false);
  const tools = typeof toolsProp === 'function' ? toolsProp({ rows: sorted, cols: shown }) : toolsProp;   // the buttons of the page may need what the person sees (an export)
  const reset = () => { setQ(''); setQf('all'); setF({}); setPage(1); };
  const mo0 = useToolbarMore(), R = useRowSummary(!!summary, mo0), rs = R.rs, mo = { ...mo0, narrow: R.cmp }, picked = R.pickOf(sorted.map((r) => ({ id: rowKey(r), r })))?.r, moreItems: readonly (readonly [string, string])[] = [['colsT', 'view_column']];
  const tb = (
    <div className="tb" {...R.tb}>
      <SearchBar fields={[['all', t('tbl.all')], [first.k, first.h], ...cols.map((c) => [c.k, c.h] as const)]} size={size} fv={qf} q={q} id={'q-' + id} onField={(v) => { setQf(v); setPage(1); }} onQuery={(v) => { setQ(v); setPage(1); }} onClear={() => { setQ(''); setPage(1); }} />
      {filters.length ? <Button label={mo.narrow ? '' : t('tbl.adv')} aria={mo.narrow ? t('tbl.adv') : undefined} count={fc} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={() => setFiltOpen(true)} /> : null}
      <span className="sp"></span>
      {tools}
      {mo.narrow ? <><Button icon="more_vert" type="outlined" intent="neutral" size={size} aria={t('tbl.more')} onClick={(e) => mo.open(e, moreItems.length)} />{mo.menu(moreItems, () => setColsOpen(true))}</> : <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={() => setColsOpen(true)} />}
    </div>);
  const body = list.length ? (
    <>
      <div className={`tw t-${ts}`}>
        <table id={'ktbl-' + id} className="dtbl nosel" style={{ minWidth: minW }}>
          <thead><tr>
            {head(first.k, first.h, 'fl f2')}{shown.map((c) => head(c.k, c.h, cc(c), c.min ? { minWidth: c.min } : undefined))}
            {action && !rs ? <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th> : null}
          </tr></thead>
          <tbody>
            {pg.rows.map((r) => (
              <tr key={rowKey(r)} {...R.tr(rowKey(r))}>
                <td className="fl f2">{first.cell(r)}</td>{shown.map((c) => <td key={c.k} className={cc(c)}>{c.cell(r)}</td>)}
                {action && !rs ? <td className="fr"><div className="acts">{action(r)}</div></td> : null}
              </tr>))}
          </tbody>
        </table>
      </div>
      <Pagination total={list.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={rpp} size={size} onPage={(v: PgTarget) => setPage(pgTarget(v, pg.page, pg.pages))} onRpp={(n) => { setRpp(n); setPage(1); }} />
    </>
  ) : (
    <>
      <EmptyState size="lg" icon="search_off" title={q.trim() ? fill(t('ost.noResT'), { q: q.trim() }) : t('lt.noFilT')} desc={q.trim() ? t('ost.noResD') : t('ost.noFilD')} />
      <div style={{ textAlign: 'center' }}><Button label={t('tbl.clearF')} type="outlined" intent="neutral" size={size} onClick={reset} /></div>
    </>);
  return (
    <RowSummaryLayout on={rs} panel={picked && summary ? summary(picked, R.close) : null}>
      {tb}
      {body}
      {filtOpen ? (
        <Drawer title={t('tbl.adv')} size="sm" layer={layer} closeLabel="Close" onClose={() => setFiltOpen(false)}
          footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={() => { setF({}); setPage(1); }} /><Button label={t('tbl.done')} onClick={() => setFiltOpen(false)} /></>}>
          {filters.map((x) => <Fld key={x.k} label={x.label} req={false}><Select opts={[['', t('tbl.all')], ...x.opts]} val={f[x.k] ?? ''} size="md" aria={x.label} onChange={(v) => { setF((o) => ({ ...o, [x.k]: v })); setPage(1); }} /></Fld>)}
        </Drawer>) : null}
      {colsOpen ? <ColumnsDrawer layer={layer} first={first.h} last={action ? t('tbl.action') : undefined} cols={cols.map((c) => ({ k: c.k, label: c.h }))} state={vis} onToggle={(k, on) => setVis((o) => ({ ...o, [k]: on }))} onReset={() => setVis(defs)} onClose={() => setColsOpen(false)} /> : null}
    </RowSummaryLayout>);
}
