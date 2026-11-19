// Opportunity list (prototype listView / oRow): stat cards, toolbar, alerts, table, pagination. Presentational: every piece of state and every action comes in as props.
// Without the table library the visible rows are the current page of the filtered rows; with it, all filtered rows are rendered and the library sorts and pages them.
import { Fragment, useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { dtKey, hasDT, useDataTable } from '../../design-system/adapters/useDataTable';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { SearchBar } from '../../design-system/components/Controls';
import { PriBadge, StBadge } from '../../design-system/components/DomainBadges';
import { Pagination } from '../../design-system/components/Pagination';
import { AlertAction, EmptyState, LoadingState } from '../../design-system/components/States';
import { RANK, SORD } from '../../domain/data/derive.ts';
import { dfmt, dueLabel, oReason, oTitle } from '../../domain/data/format.ts';
import type { Customer } from '../../domain/data/types.ts';
import { oFc, OCOLS, pageOf, type OppListEnv, type OppListState, type OppRow } from '../../domain/opportunities';
import type { PgTarget } from '../../domain/nav';
import { rxListModel } from '../../domain/rx/present.ts';
import type { RxResult } from '../../domain/rx';
import { rxTitle } from '../../domain/rx/title.ts';
import { fill } from '../../i18n/fill.ts';
import { StateErr } from '../home/HomeParts';
import { OppKanbanView } from './OppKanbanView';
import { Stars } from '../rx/RxParts';
import { CustomerName, UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';
import { keepScrollX } from '../shared/keepScrollX';

export type ListStatus = 'idle' | 'loading' | 'ok' | 'error';
export interface OppListPerms { take: boolean; canTake: boolean; assign: boolean; canAssign: boolean; dismiss: boolean; canDismiss: boolean; export: boolean; canExport: boolean }
export interface OppListFx { noresult?: boolean; conflict?: boolean; dup?: boolean }
export interface OppListActions {
  onField(v: string): void; onQuery(v: string): void; onClearQuery(): void;
  onFilters(): void; onCols(): void; onExport(): void; onBulk(a: 'assign' | 'export' | 'dismiss' | 'clear'): void;
  onSel(id: string, on: boolean): void; onSelAll(on: boolean): void; onTake(id: string): void; onMenu(id: string, el: HTMLElement): void;
  onPage(v: PgTarget): void; onRpp(n: number): void; onOrder(k: string, d: 'asc' | 'desc'): void;
  onClear(): void; onRefresh(): void; onRetryLoad(): void; onRetryPage(): void; onRetrySort(): void; onDtFail(e: unknown): void;
}
export interface OppListViewProps {
  state: OppListState; status: ListStatus; err: string; rows: readonly OppRow[]; all: readonly OppRow[]; env: OppListEnv; fx: OppListFx; perms: OppListPerms;
  rx: (o: OppRow) => RxResult; pgErr: string | null; sortErr: boolean; dtFail: boolean; rebuild: number; dtLib?: DtLib | null; actions: OppListActions;
}

const DASH = '—';

function RowCells({ o, state, env, size, rx }: { o: OppRow; state: OppListState; env: OppListEnv; size: string; rx: (o: OppRow) => RxResult }): ReactNode {
  const { t } = usePrefs(), lang = env.lang, pt = !!o.partial;
  const m = state.cols.top || state.cols.value ? rxListModel(rx(o).ranked, lang) : null;
  const cell: Record<string, ReactNode> = {
    opp: <td data-order={oTitle(o, lang)}><div>{oTitle(o, lang)}</div><div className="mut">{t('type.' + o.type)}</div></td>,
    reason: <td data-order={pt ? '' : oReason(o, lang)} style={{ whiteSpace: 'normal', minWidth: 220 }}>{pt ? DASH : oReason(o, lang)}</td>,
    pri: <td data-order={RANK[o.pri]! * 1000 + o.score}><PriBadge pri={o.pri} size={size} /> <span className="mut">{o.score}</span></td>,
    rm: <td data-order={pt ? '' : o.rm}>{o.noowner ? <Badge label={t('own.missing')} {...badgeProps('fixed', 'own.missing')} /> : pt ? DASH : <UserName name={o.rm} />}</td>,
    due: <td data-order={o.due}>{dueLabel(o.due, lang)}<div className="mut">{dfmt(o.due, lang)}</div></td>,
    status: <td data-order={SORD[o.status]}><StBadge st={o.status} size={size} /></td>,
  };
  if (m) {
    const top = m.top;
    cell.top = top
      ? <td data-order={m.topOrder} style={{ whiteSpace: 'normal', minWidth: 220 }}><div className="rw" style={{ flexWrap: 'nowrap' }}>{top.score == null ? <Badge label={t('rx.scoreNa')} {...badgeProps('fixed', 'rx.scoreNa')} /> : <Stars n={top.stars} sm />}<span className="mut">{fill(t('rx.optsN'), { n: m.n })}</span></div><div className="mut">{rxTitle(top, env.opps, env.catalog, lang)}</div></td>
      : <td data-order={-1}><span className="mut">{t('rx.noneS')}</span></td>;
    cell.value = <td data-order={m.valueOrder} style={{ whiteSpace: 'normal', minWidth: 160 }}>{m.value ? <><div>{m.value.amt}</div><div className="mut">{m.value.note}</div></> : <span className="mut">{t('rx.notEst')}</span>}</td>;
  }
  return <>{OCOLS.filter((k) => state.cols[k]).map((k) => <Fragment key={k}>{cell[k]}</Fragment>)}</>;
}

export function OppListView(p: OppListViewProps) {
  const { t, prefs } = usePrefs(), { state: O, actions: A, env, perms } = p, size = 'md', tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md';
  const kanban = O.view === 'kanban';
  const lib = p.dtLib, useDT = hasDT(lib === undefined ? undefined : lib) && !p.dtFail && !kanban;
  const ns = O.sel.size, fc = oFc(O), all = p.status === 'ok' ? p.all : [], pg = pageOf(all, O.page, O.rpp), cols = OCOLS.filter((k) => O.cols[k]);
  const shown = useDT ? all : pg.rows, ids = shown.map((o) => o.id);
  const dtKeys = ['cust', ...cols]; // prototype initDT keys: the first column is the customer (the selection and action columns are not keys)
  const tableRef = useRef<HTMLTableElement>(null), allRef = useRef<HTMLInputElement>(null);
  const allOn = all.length > 0 && all.every((o) => O.sel.has(o.id)), indet = ns > 0 && !all.every((o) => O.sel.has(o.id));
  useEffect(() => { if (allRef.current) allRef.current.indeterminate = indet; });
  useDataTable(tableRef, { keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids, lib: useDT ? lib : null, onFail: A.onDtFail, onOrder: (k, d) => A.onOrder(k, d) });
  const cus = (id: string) => env.customers.find((c) => c.id === id) as Customer;
  const fields = [['cust', t('f.customer')], ['opp', t('f.opp')], ['id', t('f.oid')], ['rm', t('f.rm')], ['product', t('f.product')]] as const;

  const bulk = ns && !kanban ? (
    <div className="bulk" role="region"><span>{fill(t('ost.selected'), { n: ns })}</span><span className="sp"></span>
      {perms.assign ? <Button label={t('tbl.assign')} icon="person_add" type="transparent" size={size} disabled={!perms.canAssign} onClick={() => A.onBulk('assign')} /> : null}
      <Button label={t('tbl.export')} icon="file_download" type="transparent" size={size} onClick={() => A.onBulk('export')} />
      {perms.dismiss ? <Button label={t('tbl.dismiss')} icon="block" type="transparent" intent="danger" size={size} disabled={!perms.canDismiss} onClick={() => A.onBulk('dismiss')} /> : null}
      <Button icon="close" type="transparent" intent="neutral" size={size} aria={t('tbl.clear')} onClick={() => A.onBulk('clear')} />
    </div>) : null;
  const tb = (
    <div className={kanban ? 'tb tb-stk' : 'tb'}>
      <SearchBar fields={fields} size={size} fv={O.field} q={O.q} id="oq" onField={A.onField} onQuery={A.onQuery} onClear={A.onClearQuery} />
      <Button label={t('tbl.adv')} count={fc} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={A.onFilters} />
      <span className="sp"></span>
      {perms.export ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" size={size} disabled={!perms.canExport} onClick={A.onExport} /> : null}
      {kanban ? null : <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={A.onCols} />}
      {bulk}
    </div>);

  let body: ReactNode;
  const clearBtn = (label: string) => <div style={{ textAlign: 'center' }}><Button label={label} type="outlined" intent="neutral" size={size} onClick={A.onClear} /></div>;
  if (p.status === 'loading' || p.status === 'idle') body = <LoadingState size="lg" />;
  else if (p.status === 'error') body = <StateErr code={p.err} onAction={A.onRetryLoad as never} />;
  else if (!p.rows.length) body = <EmptyState size="lg" icon="inbox" title={t('ost.noData')} desc={t('ost.noDataD')} />;
  else if (!all.length) {
    const srch = O.q.trim() || p.fx.noresult;
    body = p.fx.conflict
      ? <><EmptyState size="lg" icon="rule" title={t('ost.cfT')} desc={t('ost.cfD')} />{clearBtn(t('tbl.reset'))}</>
      : <><EmptyState size="lg" icon="search_off" title={srch ? fill(t('ost.noResT'), { q: O.q.trim() || '…' }) : t('ost.noFilT')} desc={srch ? t('ost.noResD') : t('ost.noFilD')} />{clearBtn(t('tbl.clearF'))}</>;
  } else {
    const partial = p.rows.some((o) => o.partial), nd = p.rows.filter((o) => o.dupe).length, no = p.rows.filter((o) => o.noowner).length;
    const refresh = <AlertAction k="det.refresh" onClick={A.onRefresh as never} />;
    const holderKey = useDT ? dtKey({ keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids }) + '#' + p.rebuild : 'plain#' + p.rebuild;
    body = (
      <>
        {['noacthi', 'rxdec'].includes(O.sf) ? <Alert intent="info" text={t('pm.sf.' + O.sf)} extra={<Button label={t('tbl.clearF')} type="transparent" intent="neutral" size="sm" onClick={A.onClear} />} /> : null}
        {no ? <Alert intent="warning" text={fill(t('own.alert'), { n: no })} extra={refresh} /> : null}
        {partial ? <Alert intent="warning" text={t('ost.partial')} extra={refresh} /> : null}
        {nd && p.fx.dup ? <Alert intent="warning" text={fill(t('ost.dup'), { n: nd })} extra={<Button label={t('ost.dupBtn')} type="transparent" intent="neutral" size="sm" onClick={A.onRefresh} />} /> : null}
        {p.pgErr ? <Alert intent="danger" text={t('ost.pagefail')} extra={<AlertAction k="state.retry" onClick={A.onRetryPage as never} />} /> : null}
        {p.sortErr ? <Alert intent="danger" text={t('ost.sortfail')} extra={<AlertAction k="state.retry" onClick={A.onRetrySort as never} />} /> : null}
        {kanban ? <OppKanbanView rows={all} env={env} perms={perms} actions={A} /> : <>
        <div className={`tw t-${tsz}`} key={holderKey} ref={keepScrollX('opp')}>
          <table id="otbl" className="dtbl" ref={tableRef}>
            <thead><tr>
              <th className="ck"><input ref={allRef} type="checkbox" id="oselall" checked={allOn} aria-label="Select all" onChange={(e) => A.onSelAll(e.target.checked)} /></th>
              <th className="fl f2">{t('tbl.customer')}</th>{cols.map((k) => <th key={k}>{t(k === 'status' ? 'tbl.status' : 'col.' + k)}</th>)}
              <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th>
            </tr></thead>
            <tbody>
              {shown.map((o, i) => {
                const c = cus(o.cid);
                return (
                  <tr key={o.id + (o.dupe ? '#d' + i : '')} className={o.dupe ? 'dup' : undefined}>
                    <td className="ck"><input type="checkbox" data-id={o.id} checked={O.sel.has(o.id)} aria-label={o.id} onChange={(e) => A.onSel(o.id, e.target.checked)} /></td>
                    <td className="fl f2" data-order={c.name.toLowerCase()}><div><CustomerName name={c.name} id={c.id} /></div><div className="mut" style={{ fontWeight: 'calc(400 + var(--fw-shift,0))' }}>{o.id}</div></td>
                    <RowCells o={o} state={O} env={env} size={tsz} rx={p.rx} />
                    <td className="fr"><div className="acts">
                      <LinkButton label={t('tbl.view')} href={'#/opportunities/' + o.id} type="transparent" size={tsz} />
                      {perms.take ? <Button label={t('tbl.take')} type="transparent" size={tsz} disabled={['completed', 'dismissed', 'expired'].includes(o.status) || !!o.noowner || !perms.canTake} onClick={() => A.onTake(o.id)} /> : null}
                      <Button icon="more_vert" type="transparent" intent="neutral" size={tsz} aria={t('tbl.more')} onClick={(e: MouseEvent<HTMLButtonElement>) => A.onMenu(o.id, e.currentTarget)} />
                    </div></td>
                  </tr>);
              })}
            </tbody>
          </table>
        </div>
        <Pagination total={all.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={O.rpp} size={size} onPage={A.onPage} onRpp={A.onRpp} />
        </>}
      </>);
  }
  return <><Card body={<>{tb}{body}</>} /></>;
}
