// Customer list (prototype custListView / cStats / Kit('c')): stat cards, toolbar, alerts, table, pagination. Presentational: state and actions come in as props.
// Without the table library the visible rows are the current page of the filtered rows; with it, all filtered rows are rendered and the library sorts and pages them.
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { dtKey, hasDT, useDataTable } from '../../design-system/adapters/useDataTable';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { SearchBar } from '../../design-system/components/Controls';
import { CStBadge, SegBadge } from '../../design-system/components/DomainBadges';
import { Pagination } from '../../design-system/components/Pagination';
import { AlertAction, EmptyState, LoadingState } from '../../design-system/components/States';
import { StatCards } from '../../design-system/components/Widgets';
import { cFc, cOpps, cStatItems, CCOLS, type CustListFx, type CustListState, type CustRow } from '../../domain/custList.ts';
import { idr } from '../../domain/data/format.ts';
import type { Opportunity } from '../../domain/data/types.ts';
import type { PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import type { Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { StateErr } from '../home/HomeParts';
import { CustomerName, UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';
import { keepScrollX } from '../shared/keepScrollX';
import { useRowSummary } from '../shared/useRowSummary';
import { RowSummaryLayout, RowSummaryPanel } from '../../design-system/components/RowSummary';

export type CustListStatus = 'idle' | 'loading' | 'ok' | 'error';
export interface CustListPerms { export: boolean; canExport: boolean }
export interface CustListActions {
  onField(v: string): void; onQuery(v: string): void; onClearQuery(): void; onStat(k: string): void;
  onFilters(): void; onCols(): void; onExport(): void; onBulk(a: 'export' | 'clear'): void;
  onSel(id: string, on: boolean): void; onSelAll(on: boolean): void; onOpps(id: string): void; onMenu(id: string, el: HTMLElement): void; onRow(a: 'export', id: string): void;
  onPage(v: PgTarget): void; onRpp(n: number): void; onOrder(k: string, d: 'asc' | 'desc'): void;
  onClear(): void; onReset(): void; onRefresh(): void; onRetryLoad(): void; onDtFail(e: unknown): void;
}
export interface CustListViewProps {
  state: CustListState; status: CustListStatus; err: string; rows: readonly CustRow[]; all: readonly CustRow[]; opps: readonly Opportunity[]; lang: Lang; fx: CustListFx;
  perms: CustListPerms; dtFail: boolean; rebuild: number; dtLib?: DtLib | null; actions: CustListActions;
}

const DASH = '—';
function Cells({ c, state, opps, lang, size }: { c: CustRow; state: CustListState; opps: readonly Opportunity[]; lang: Lang; size: string }): ReactNode {
  const { t } = usePrefs(), pt = !!c.partial, no = (k: string) => state.cols[k as keyof CustListState['cols']];
  return (
    <>
      {no('seg') ? <td className="" data-order={pt ? '' : c.seg}>{pt ? DASH : <SegBadge seg={c.seg} size={size} />}</td> : null}
      {no('aum') ? <td className="num" data-order={c.aum}>{idr(c.aum, lang)}</td> : null}
      {no('risk') ? <td className="" data-order={c.risk}>{t('risk.' + c.risk)}</td> : null}
      {no('opps') ? <td className="num" data-order={cOpps(c, opps).length}>{cOpps(c, opps).length}</td> : null}
      {no('rm') ? <td className="" data-order={pt ? '' : c.rm}>{c.noowner ? <Badge label={t('own.missing')} {...badgeProps('fixed', 'own.missing')} /> : pt ? DASH : <UserName name={c.rm} />}</td> : null}
      {no('status') ? <td className="" data-order={c.status}><CStBadge st={c.status} size={size} /></td> : null}
    </>);
}
const HEAD: Record<string, string> = { seg: 'tbl.segment', aum: 'det.aum', risk: 'tbl.risk', opps: 'cu.opps', rm: 'f.rm', status: 'tbl.status' };

export function CustListView(p: CustListViewProps) {
  const { t, prefs } = usePrefs(), { state: O, actions: A, perms, opps, lang } = p, size = 'md', tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md';
  const lib = p.dtLib, useDT = hasDT(lib === undefined ? undefined : lib) && !p.dtFail;
  const ns = O.sel.size, fc = cFc(O), all = p.status === 'ok' ? p.all : [], pg = pageOf(all, O.page, O.rpp), cols = CCOLS.filter((k) => O.cols[k]);
  const shown = useDT ? all : pg.rows, ids = shown.map((c) => c.id), dtKeys = ['name', ...cols];
  const R = useRowSummary(), { rs } = R, picked = R.pickOf(all);
  const tableRef = useRef<HTMLTableElement>(null), allRef = useRef<HTMLInputElement>(null);
  const allOn = all.length > 0 && all.every((c) => O.sel.has(c.id)), indet = ns > 0 && !allOn;
  useEffect(() => { if (allRef.current) allRef.current.indeterminate = indet; });
  useDataTable(tableRef, { hasA: !rs, keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids, lib: useDT ? lib : null, onFail: A.onDtFail, onOrder: (k, d) => A.onOrder(k, d) });
  const fields = [['name', t('f.customer')], ['id', t('f.cid')], ['seg', t('f.segment')], ['rm', t('f.rm')]] as const;

  const bulk = ns ? (
    <div className="bulk" role="region"><span>{fill(t('ost.selected'), { n: ns })}</span><span className="sp"></span>
      {perms.export ? <Button label={t('tbl.export')} icon="file_download" type="transparent" size={size} disabled={!perms.canExport} onClick={() => A.onBulk('export')} /> : null}
      <Button icon="close" type="transparent" intent="neutral" size={size} aria={t('tbl.clear')} onClick={() => A.onBulk('clear')} />
    </div>) : null;
  const moreItems: readonly (readonly [string, string])[] = [...(perms.export ? [['export', 'file_download'] as const] : []), ['colsT', 'view_column']];   // RSM-03, DT-23
  const tb = (
    <div className="tb" {...R.tb}>
      <SearchBar fields={fields} size={size} fv={O.field} q={O.q} id="kq-c" onField={A.onField} onQuery={A.onQuery} onClear={A.onClearQuery} />
      <Button label={R.cmp ? '' : t('tbl.adv')} aria={R.cmp ? t('tbl.adv') : undefined} count={fc} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={A.onFilters} />
      <span className="sp"></span>
      {R.cmp ? <><Button icon="more_vert" type="outlined" intent="neutral" size={size} aria={t('tbl.more')} testid="tb-more" onClick={(e) => R.mo.open(e, moreItems.length)} />{R.mo.menu(moreItems, (a) => (a === 'export' ? A.onExport() : A.onCols()))}</> : <>
        {perms.export ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" size={size} disabled={!perms.canExport} onClick={A.onExport} /> : null}
        <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={A.onCols} /></>}
      {bulk}
    </div>);

  const kit = (): ReactNode => {
    const clearBtn = (label: string, f: () => void) => <div style={{ textAlign: 'center' }}><Button label={label} type="outlined" intent="neutral" size={size} onClick={f} /></div>;
    if (!all.length) {
      const srch = O.q.trim() || p.fx.noresult;
      return p.fx.conflict
        ? <>{tb}<EmptyState size="lg" icon="rule" title={t('cl.cfT')} desc={t('cl.cfD')} />{clearBtn(t('tbl.reset'), A.onClear)}</>
        : <>{tb}<EmptyState size="lg" icon="search_off" title={srch ? fill(t('ost.noResT'), { q: O.q.trim() || '…' }) : t('ost.noFilT')} desc={srch ? t('ost.noResD') : t('ost.noFilD')} />{clearBtn(t('tbl.clearF'), A.onClear)}</>;
    }
    const nd = all.filter((r) => r.dupe).length;
    const holderKey = (useDT ? dtKey({ keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids }) + '#' + p.rebuild : 'plain#' + p.rebuild) + (rs ? '#rs' : '');
    return (
      <>
        {tb}
        {nd && p.fx.dup ? <Alert intent="warning" text={fill(t('cl.dup'), { n: nd })} extra={<Button label={t('ost.dupBtn')} type="transparent" intent="neutral" size="sm" onClick={A.onRefresh} />} /> : null}
        <div className={`tw t-${tsz}`} key={holderKey} ref={keepScrollX('cust')}>
          <table id="ktbl-c" className="dtbl" ref={tableRef}>
            <thead><tr>
              <th className="ck"><input ref={allRef} type="checkbox" id="kselall-c" checked={allOn} aria-label="Select all" onChange={(e) => A.onSelAll(e.target.checked)} /></th>
              <th className="fl f2">{t('tbl.customer')}</th>{cols.map((k) => <th key={k} className={k === 'aum' || k === 'opps' ? 'num' : ''}>{t(HEAD[k]!)}</th>)}
              {rs ? null : <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th>}
            </tr></thead>
            <tbody>
              {shown.map((c, i) => (
                <tr key={c.id + (c.dupe ? '#d' + i : '')} {...R.tr(c.id)} className={[c.dupe ? 'dup' : '', rs && R.pick === c.id ? 'rs-on' : ''].filter(Boolean).join(' ') || undefined}>
                  <td className="ck"><input type="checkbox" data-id={c.id} checked={O.sel.has(c.id)} aria-label={c.id} onChange={(e) => A.onSel(c.id, e.target.checked)} /></td>
                  <td className="fl f2" data-order={c.name.toLowerCase()}><div><CustomerName name={c.name} id={c.id} /></div><div className="mut" style={{ fontWeight: 'calc(400 + var(--fw-shift,0))' }}>{c.id}</div></td>
                  <Cells c={c} state={O} opps={opps} lang={lang} size={tsz} />
                  {rs ? null : <td className="fr"><div className="acts">
                    <LinkButton label={t('tbl.view')} href={'#/customers/' + c.id} type="transparent" size={tsz} />
                    <Button label={t('nav.opportunities')} type="transparent" size={tsz} onClick={() => A.onOpps(c.id)} />
                    <Button icon="more_vert" type="transparent" intent="neutral" size={tsz} aria={t('tbl.more')} onClick={(e: MouseEvent<HTMLButtonElement>) => A.onMenu(c.id, e.currentTarget)} />
                  </div></td>}
                </tr>))}
            </tbody>
          </table>
        </div>
        <Pagination total={all.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={O.rpp} size={size} onPage={A.onPage} onRpp={A.onRpp} />
      </>);
  };

  let body: ReactNode;
  if (p.status === 'loading' || p.status === 'idle') body = <LoadingState size="lg" />;
  else if (p.status === 'error') body = <StateErr code={p.err} back={['#/home', t('nav.home')]} onAction={A.onRetryLoad as never} />;
  else if (!p.rows.length) body = <EmptyState size="lg" icon="groups" title={t('cu.none')} desc={t('cu.noneD')} />;
  else {
    const no = p.rows.filter((c) => c.noowner).length;
    body = <>{no ? <Alert intent="warning" text={fill(t('own.alertC'), { n: no })} extra={<AlertAction k="det.refresh" onClick={A.onRefresh as never} />} /> : null}{p.rows.some((c) => c.partial) ? <Alert intent="warning" text={t('cu.partial')} /> : null}{kit()}</>;
  }
  const stats = p.status === 'ok' && p.rows.length ? (
    <StatCards items={cStatItems(p.rows, O, opps).map((s) => ({ k: s.k, on: s.on, icon: s.icon, intent: s.intent, n: s.n, label: t(s.labelKey), pct: s.pct }))} size={size} onStat={(k) => A.onStat(k.slice(2))} />) : null;
  /** The Row summary of a customer (RSM-02): the columns of the table and every action of the row. */
  const panel = picked ? (
    <RowSummaryPanel reveal title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={R.close} name={<CustomerName name={picked.name} id={picked.id} />} sub={picked.id}
      badges={<><CStBadge st={picked.status} size={size} />{picked.partial ? null : <SegBadge seg={picked.seg} size={size} />}</>}
      items={[[t('tbl.segment'), picked.partial ? DASH : <SegBadge key="s" seg={picked.seg} size={size} />], [t('det.aum'), idr(picked.aum, lang)], [t('tbl.risk'), t('risk.' + picked.risk)],
        [t('cu.opps'), String(cOpps(picked, opps).length)], [t('f.rm'), picked.noowner ? t('own.missing') : picked.partial ? DASH : <UserName key="u" name={picked.rm} />], [t('tbl.status'), <CStBadge key="st" st={picked.status} size={size} />]]}
      actions={<>
        <LinkButton label={t('tbl.view')} href={'#/customers/' + picked.id} size={size} cls="full" />
        <Button label={t('nav.opportunities')} type="outlined" intent="neutral" full size={size} onClick={() => A.onOpps(picked.id)} testid="rs-opps" />
        {perms.export ? <Button label={t('tbl.export')} type="outlined" intent="neutral" full size={size} disabled={!perms.canExport} onClick={() => A.onRow('export', picked.id)} testid="rs-export" /> : null}
      </>} />) : null;
  return <>{stats}<RowSummaryLayout on={rs} panel={panel}><Card body={body} /></RowSummaryLayout></>;
}
