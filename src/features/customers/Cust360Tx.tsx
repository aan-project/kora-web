// Customer 360 Transactions tab (prototype txTab / txStats / Kit('x') and the `kfilter-x` / `kcols-x` drawers). Presentational: state and actions come in as props.
// Without the table library the visible rows are the current page of the filtered rows; with it, all filtered rows are rendered and the library sorts and pages them.
import { useEffect, useRef } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { dtKey, hasDT, useDataTable } from '../../design-system/adapters/useDataTable';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { Card, PlainSection } from '../../design-system/components/Card';
import { SearchBar, Select, Switch } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { Pagination } from '../../design-system/components/Pagination';
import { EmptyState } from '../../design-system/components/States';
import { StatCards } from '../../design-system/components/Widgets';
import { CATOF, TX_STATUS, TX_TYPES, txFc, txStatItems, XCOLS, type TxFilters, type TxFx, type TxState } from '../../domain/cust360Tabs.ts';
import { dfmt, idr } from '../../domain/data/format.ts';
import type { Transaction } from '../../domain/data/types.ts';
import type { PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { fill } from '../../i18n/fill.ts';
import { badgeProps } from '../../domain/badgeIcons';
import { keepScrollX } from '../shared/keepScrollX';
import { Fld } from '../shared/Fld';
import { useToolbarMore } from '../shared/useToolbarMore';

export interface TxPerms { export: boolean; canExport: boolean }
export interface TxActions {
  onField(v: string): void; onQuery(v: string): void; onClearQuery(): void; onStat(k: string): void; onFilters(): void; onCols(): void; onExport(): void;
  onBulk(a: 'export' | 'clear'): void; onSel(id: string, on: boolean): void; onSelAll(on: boolean): void; onPage(v: PgTarget): void; onRpp(n: number): void; onOrder(k: string, d: 'asc' | 'desc'): void;
  onClear(): void; onDtFail(e: unknown): void;
}
export interface TxTabProps { base: readonly Transaction[]; all: readonly Transaction[]; state: TxState; fx: TxFx; perms: TxPerms; dtFail: boolean; rebuild: number; dtLib?: DtLib | null; actions: TxActions }
const HEAD: Record<string, string> = { product: 'tx.product', cat: 'tx.cat', type: 'tx.type', amt: 'tx.amount', cur: 'tx.cur', st: 'tbl.status' };

export function TxTab(p: TxTabProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { state: O, actions: A, perms } = p, size = 'md', tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md';
  const lib = p.dtLib, useDT = hasDT(lib === undefined ? undefined : lib) && !p.dtFail;
  const ns = O.sel.size, fc = txFc(O), all = p.all, pg = pageOf(all, O.page, O.rpp), cols = XCOLS.filter((k) => O.cols[k]);
  const shown = useDT ? all : pg.rows, ids = shown.map((r) => r.id), dtKeys = ['date', ...cols];
  const tableRef = useRef<HTMLTableElement>(null), allRef = useRef<HTMLInputElement>(null);
  const allOn = all.length > 0 && all.every((r) => O.sel.has(r.id)), indet = ns > 0 && !allOn;
  useEffect(() => { if (allRef.current) allRef.current.indeterminate = indet; });
  // no action column (prototype KT.x hasA:false): without it the adapter makes the last column unsortable by index keys.length + 1, a 9th column that does not exist, and DataTables alerts "Requested unknown parameter '8'" (rule TB-14)
  useDataTable(tableRef, { keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids, hasA: false, lib: useDT ? lib : null, onFail: A.onDtFail, onOrder: (k, d) => A.onOrder(k, d) });
  if (!p.base.length) return <PlainSection title={t('ct.transactions')} body={<Card title="" body={<EmptyState size="lg" icon="receipt_long" title={t('tx.noneT')} desc={t('tx.noneD')} />} />} />;
  const fields = [['product', t('f.product')], ['type', t('tx.type')], ['id', t('tx.id')]] as const;

  const bulk = ns ? (
    <div className="bulk" role="region"><span>{fill(t('ost.selected'), { n: ns })}</span><span className="sp"></span>
      {perms.export ? <Button label={t('tbl.export')} icon="file_download" type="transparent" size={size} disabled={!perms.canExport} onClick={() => A.onBulk('export')} /> : null}
      <Button icon="close" type="transparent" intent="neutral" size={size} aria={t('tbl.clear')} onClick={() => A.onBulk('clear')} />
    </div>) : null;
  const mo = useToolbarMore(), moreItems: readonly (readonly [string, string])[] = [...(perms.export ? [['export', 'file_download'] as const] : []), ['colsT', 'view_column']];
  const tb = (
    <div className="tb" ref={mo.ref}>
      <SearchBar fields={fields} size={size} fv={O.field} q={O.q} id="kq-x" onField={A.onField} onQuery={A.onQuery} onClear={A.onClearQuery} />
      <Button label={mo.narrow ? '' : t('tbl.adv')} aria={mo.narrow ? t('tbl.adv') : undefined} count={fc} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={A.onFilters} />
      <span className="sp"></span>
      {mo.narrow ? <><Button icon="more_vert" type="outlined" intent="neutral" size={size} aria={t('tbl.more')} onClick={(e) => mo.open(e, moreItems.length)} />{mo.menu(moreItems, (a) => (a === 'export' ? A.onExport() : A.onCols()), (a) => a !== 'export' || perms.canExport)}</> : <>
        {perms.export ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" size={size} disabled={!perms.canExport} onClick={A.onExport} /> : null}
        <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={A.onCols} /></>}
      {bulk}
    </div>);
  let kit;
  if (!all.length) {
    const srch = O.q.trim() || p.fx.noresult;
    kit = <>{tb}<EmptyState size="lg" icon="search_off" title={srch ? fill(t('ost.noResT'), { q: O.q.trim() || '…' }) : t('ost.noFilT')} desc={srch ? t('ost.noResD') : t('ost.noFilD')} /><div style={{ textAlign: 'center' }}><Button label={t('tbl.clearF')} type="outlined" intent="neutral" size={size} onClick={A.onClear} /></div></>;
  } else {
    const holderKey = useDT ? dtKey({ keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids }) + '#' + p.rebuild : 'plain#' + p.rebuild;
    kit = (
      <>
        {tb}
        <div className={`tw t-${tsz}`} key={holderKey} ref={keepScrollX('tx')}>
          <table id="ktbl-x" className="dtbl" ref={tableRef}>
            <thead><tr>
              <th className="ck"><input ref={allRef} type="checkbox" id="kselall-x" checked={allOn} aria-label="Select all" onChange={(e) => A.onSelAll(e.target.checked)} /></th>
              <th className="fl f2">{t('tx.date')}</th>{cols.map((k) => <th key={k} className={k === 'amt' ? 'num' : ''}>{t(HEAD[k]!)}</th>)}
            </tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className="ck"><input type="checkbox" data-id={r.id} checked={O.sel.has(r.id)} aria-label={r.id} onChange={(e) => A.onSel(r.id, e.target.checked)} /></td>
                  <td className="fl f2" data-order={r.date}><div>{dfmt(r.date, lang)}</div><div className="mut" style={{ fontWeight: 'calc(400 + var(--fw-shift,0))' }}>{r.id}</div></td>
                  {cols.map((k) => {
                    switch (k) {
                      case 'product': return <td key={k} className="" data-order={r.product}>{r.product}</td>;
                      case 'cat': return <td key={k} className="" data-order={t(r.cat)}>{t(r.cat)}</td>;
                      case 'type': return <td key={k} className="" data-order={r.type}>{t('txn.' + r.type)}</td>;
                      case 'amt': return <td key={k} className="num" data-order={r.amt}>{idr(r.amt, lang)}</td>;
                      case 'cur': return <td key={k} className="" data-order={r.cur}>{r.cur}</td>;
                      default: return <td key={k} className="" data-order={r.st}><Badge label={t('txs.' + r.st)} {...badgeProps('txStatus', r.st)} /></td>;
                    }
                  })}
                </tr>))}
            </tbody>
          </table>
        </div>
        <Pagination total={all.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={O.rpp} size={size} onPage={A.onPage} onRpp={A.onRpp} />
      </>);
  }
  const stats = <StatCards slot="statDetail" items={txStatItems(p.base, O).map((s) => ({ k: s.k, on: s.on, icon: s.icon, intent: s.intent, n: s.n, label: t(s.labelKey), pct: s.pct }))} size={size} onStat={(k) => A.onStat(k.slice(2))} />;
  return <>{stats}<Card body={kit} /></>;
}

export function TxFilterDrawer({ f, onChange, onReset, onClose }: { f: TxFilters; onChange: (k: keyof TxFilters, v: string) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  const fs = (k: keyof TxFilters, labelKey: string, opts: readonly (readonly [string, string])[]) => (
    <Fld key={k} label={t(labelKey)} req={false}><Select opts={[['', t('tbl.all')], ...opts]} val={f[k]} size="md" aria={t(labelKey)} onChange={(v) => onChange(k, v)} /></Fld>);
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {fs('type', 'tx.type', TX_TYPES.map((k) => [k, t('txn.' + k)] as const))}
      {fs('cat', 'tx.cat', Object.keys(CATOF).map((k) => [CATOF[k]!, t(CATOF[k]!)] as const))}
      {fs('status', 'tbl.status', TX_STATUS.map((k) => [k, t('txs.' + k)] as const))}
    </Drawer>);
}
export function TxColsDrawer({ cols, onToggle, onReset, onClose }: { cols: TxState['cols']; onToggle: (k: (typeof XCOLS)[number], on: boolean) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs();
  return (
    <Drawer title={t('tbl.colsT')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      <Switch id="colfix-1" label={t('tx.date')} checked dis />
      {XCOLS.map((k) => <Switch key={k} id={'col-' + k} label={t(HEAD[k]!)} checked={!!cols[k]} onChange={(v) => onToggle(k, v)} />)}
    </Drawer>);
}
