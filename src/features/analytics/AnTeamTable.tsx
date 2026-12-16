// The team table of Analytics (prototype Kit('r') / KT.r): search, filters, export, columns, bulk bar, table, pagination, and the `kcols-r` drawer.
// Without the table library the visible rows are the current page of the rows; with it, all rows are rendered and the library sorts and pages them.
import { useEffect, useRef, type MouseEvent } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { dtKey, hasDT, useDataTable } from '../../design-system/adapters/useDataTable';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Button } from '../../design-system/components/Button';
import { SearchBar, Switch } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { Pagination } from '../../design-system/components/Pagination';
import { EmptyState } from '../../design-system/components/States';
import { RM_COLS, RM_HEAD, type RmCol, type RmRow, type RmTableState } from '../../domain/analytics/anState.ts';
import type { PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { navOk, roleHas } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';
import { fill } from '../../i18n/fill.ts';
import { idr } from '../../domain/data/format.ts';
import { sheetMoney } from '../../domain/sheet/sheet.ts';
import { UserName } from '../shared/UserName';
import { keepScrollX } from '../shared/keepScrollX';
import { useRowSummary } from '../shared/useRowSummary';
import { RowSummaryLayout, RowSummaryPanel } from '../../design-system/components/RowSummary';

export interface TeamActions {
  onField(v: string): void; onQuery(v: string): void; onClearQuery(): void; onFilters(): void; onCols(): void; onExport(): void; onBulk(a: 'export' | 'clear'): void;
  onSel(id: string, on: boolean): void; onSelAll(on: boolean): void; onPage(v: PgTarget): void; onRpp(n: number): void; onOrder(k: string, d: 'asc' | 'desc'): void;
  onClear(): void; onOpps(rm: string): void; onCust(rm: string): void; onMenu(rm: string, el: HTMLElement): void; onDtFail(e: unknown): void;
  /** the Row summary (RSM-02): the export of one RM from the panel */ onRow?(a: 'export', rm: string): void;
}
export interface TeamTableProps { rows: readonly RmRow[]; state: RmTableState; fc: number; role: RoleKey; canExport: boolean; dtFail: boolean; rebuild: number; dtLib?: DtLib | null; actions: TeamActions }

export function TeamTable(p: TeamTableProps) {
  const { t, prefs } = usePrefs(), { state: O, actions: A, role } = p, size = 'md', tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md';
  const lib = p.dtLib, useDT = hasDT(lib === undefined ? undefined : lib) && !p.dtFail;
  const ns = O.sel.size, all = p.rows, pg = pageOf(all, O.page, O.rpp), cols = RM_COLS.filter((k) => O.cols[k]);
  const shown = useDT ? all : pg.rows, ids = shown.map((r) => r.rm), dtKeys = ['rm', ...cols];
  const R = useRowSummary(), { rs } = R, picked = R.pickOf(all.map((r) => ({ ...r, id: r.rm })));
  const tableRef = useRef<HTMLTableElement>(null), allRef = useRef<HTMLInputElement>(null);
  const allOn = all.length > 0 && all.every((r) => O.sel.has(r.rm)), indet = ns > 0 && !allOn;
  useEffect(() => { if (allRef.current) allRef.current.indeterminate = indet; });
  useDataTable(tableRef, { hasA: !rs, keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids, lib: useDT ? lib : null, onFail: A.onDtFail, onOrder: (k, d) => A.onOrder(k, d) });
  const exp = roleHas(role, 'export');
  const bulk = ns ? (
    <div className="bulk" role="region"><span>{fill(t('ost.selected'), { n: ns })}</span><span className="sp"></span>
      {exp ? <Button label={t('tbl.export')} icon="file_download" type="transparent" size={size} disabled={!p.canExport} onClick={() => A.onBulk('export')} /> : null}
      <Button icon="close" type="transparent" intent="neutral" size={size} aria={t('tbl.clear')} onClick={() => A.onBulk('clear')} />
    </div>) : null;
  const moreItems: readonly (readonly [string, string])[] = [...(exp ? [['export', 'file_download'] as const] : []), ['colsT', 'view_column']];   // RSM-03, DT-23
  const tb = (
    <div className="tb" {...R.tb}>
      <SearchBar fields={[['rm', t('f.rm')]] as const} size={size} fv={O.field} q={O.q} id="kq-r" onField={A.onField} onQuery={A.onQuery} onClear={A.onClearQuery} />
      <Button label={R.cmp ? '' : t('tbl.adv')} aria={R.cmp ? t('tbl.adv') : undefined} count={p.fc} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={A.onFilters} />
      <span className="sp"></span>
      {R.cmp ? <><Button icon="more_vert" type="outlined" intent="neutral" size={size} aria={t('tbl.more')} testid="tb-more" onClick={(e) => R.mo.open(e, moreItems.length)} />{R.mo.menu(moreItems, (a) => (a === 'export' ? A.onExport() : A.onCols()))}</> : <>
        {exp ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" size={size} disabled={!p.canExport} onClick={A.onExport} /> : null}
        <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={A.onCols} /></>}
      {bulk}
    </div>);
  if (!all.length) {
    const srch = O.q.trim();
    return <>{tb}<EmptyState size="lg" icon="search_off" title={srch ? fill(t('ost.noResT'), { q: srch }) : t('ost.noFilT')} desc={srch ? t('ost.noResD') : t('ost.noFilD')} /><div style={{ textAlign: 'center' }}><Button label={t('tbl.clearF')} type="outlined" intent="neutral" size={size} onClick={A.onClear} /></div></>;
  }
  const holderKey = (useDT ? dtKey({ keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids }) + '#' + p.rebuild : 'plain#' + p.rebuild) + (rs ? '#rs' : '');
  const lang = prefs.lang, val = (r: RmRow, k: RmCol) => (k === 'rate' || k === 'kora' || k === 'other' ? r[k] + '%' : k === 'aum' ? idr(r.aum, lang) : k === 'est' || k === 'bank' ? sheetMoney(r[k], lang) : r[k]);   // rules RV-01
  /** The Row summary of an RM (RSM-02): the visible columns of the table, each with its own name, and every action of the row. */
  const panel = picked ? (
    <RowSummaryPanel reveal title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={R.close} name={<UserName name={picked.rm} />}
      items={cols.map((k) => [t(RM_HEAD[k]), val(picked, k)] as [string, string | number])}
      actions={<>
        {navOk(role, 'opportunities') ? <Button label={t('nav.opportunities')} full size={size} onClick={() => A.onOpps(picked.rm)} testid="rs-opps" /> : null}
        {navOk(role, 'customers') ? <Button label={t('nav.customers')} type="outlined" intent="neutral" full size={size} onClick={() => A.onCust(picked.rm)} testid="rs-cust" /> : null}
        {exp ? <Button label={t('tbl.export')} type="outlined" intent="neutral" full size={size} disabled={!p.canExport} onClick={() => A.onRow?.('export', picked.rm)} testid="rs-export" /> : null}
      </>} />) : null;
  return (
    <RowSummaryLayout on={rs} panel={panel}>
      {tb}
      <div className={`tw t-${tsz}`} key={holderKey} ref={keepScrollX('team')}>
        <table id="ktbl-r" className="dtbl" ref={tableRef}>
          <thead><tr>
            <th className="ck"><input ref={allRef} type="checkbox" id="kselall-r" checked={allOn} aria-label="Select all" onChange={(e) => A.onSelAll(e.target.checked)} /></th>
            <th className="fl f2">{t('f.rm')}</th>{cols.map((k) => <th key={k} className="num">{t(RM_HEAD[k])}</th>)}
            {rs ? null : <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th>}
          </tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.rm} {...R.tr(r.rm)}>
                <td className="ck"><input type="checkbox" data-id={r.rm} checked={O.sel.has(r.rm)} aria-label={r.rm} onChange={(e) => A.onSel(r.rm, e.target.checked)} /></td>
                <td className="fl f2" data-order={r.rm.toLowerCase()}><div><UserName name={r.rm} /></div></td>
                {cols.map((k) => <td key={k} className="num" data-order={r[k]}>{val(r, k)}</td>)}
                {rs ? null : <td className="fr"><div className="acts">
                  {navOk(role, 'opportunities') ? <Button label={t('nav.opportunities')} type="transparent" size={tsz} onClick={() => A.onOpps(r.rm)} /> : null}
                  {navOk(role, 'customers') ? <Button label={t('nav.customers')} type="transparent" size={tsz} onClick={() => A.onCust(r.rm)} /> : null}
                  <Button icon="more_vert" type="transparent" intent="neutral" size={tsz} aria={t('tbl.more')} onClick={(e: MouseEvent<HTMLButtonElement>) => A.onMenu(r.rm, e.currentTarget)} />
                </div></td>}
              </tr>))}
          </tbody>
        </table>
      </div>
      <Pagination total={all.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={O.rpp} size={size} onPage={A.onPage} onRpp={A.onRpp} />
    </RowSummaryLayout>);
}

export function TeamColsDrawer({ cols, onToggle, onReset, onClose }: { cols: RmTableState['cols']; onToggle: (k: RmCol, on: boolean) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('tbl.colsT')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      <Switch id="colfix-1" label={t('f.rm')} checked dis />
      {RM_COLS.map((k) => <Switch key={k} id={'col-' + k} label={t(RM_HEAD[k])} checked={!!cols[k]} onChange={(v) => onToggle(k, v)} />)}
      <Switch id="colfix-2" label={t('tbl.action')} checked dis />
    </Drawer>);
}
