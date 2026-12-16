// Activities list (prototype actView / aRow): stat cards, tabs, toolbar, alerts, table, pagination. Presentational: every piece of state and every action comes in as props.
// Without the table library the visible rows are the current page of the filtered rows; with it, all filtered rows are rendered and the library sorts and pages them.
import { DotText } from '../../design-system/components/DotText';
import { midText } from '../shared/midText';
import { Fragment, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { dtKey, hasDT, useDataTable } from '../../design-system/adapters/useDataTable';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card } from '../../design-system/components/Card';
import { SearchBar } from '../../design-system/components/Controls';
import { WeekTimeline, type WeekBlock } from '../../design-system/components/WeekTimeline';
import { AStBadge, OutBadge } from '../../design-system/components/DomainBadges';
import { Pagination } from '../../design-system/components/Pagination';
import { AlertAction, EmptyState, LoadingState } from '../../design-system/components/States';
import { StatCards } from '../../design-system/components/Widgets';
import { ABORD, ACH, ACOLS, actStatItems, aBadge, aConf, aFc, actOutcome, type ActListEnv, type ActListState } from '../../domain/activities';
import { dAdd, TODAY } from '../../domain/data/dates.ts';
import { actSpan, overlap } from '../../domain/schedule/schedule';
import { dfmt, dueLabel, oTitle } from '../../domain/data/format.ts';
import type { Activity, Customer } from '../../domain/data/types.ts';
import { aTitle } from '../../domain/home/util.ts';
import { pageOf } from '../../domain/opportunities';
import type { PgTarget } from '../../domain/nav';
import { ROLES, type RoleKey } from '../../domain/roles/roles.ts';
import { fill } from '../../i18n/fill.ts';
import { StateErr } from '../home/HomeParts';
import { CustomerName, UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';
import { keepScrollX } from '../shared/keepScrollX';
import { useRowSummary } from '../shared/useRowSummary';
import { RowSummaryLayout, RowSummaryPanel } from '../../design-system/components/RowSummary';

export type ActStatus = 'idle' | 'loading' | 'ok' | 'error';
export interface ActListPerms { complete: boolean; canComplete: boolean; manage: boolean; canManage: boolean; export: boolean; canExport: boolean }
export interface ActListFx { stale: boolean; conflict: boolean; noteam: boolean; noresult?: boolean }
export interface ActListActions {
  onField(v: string): void; onQuery(v: string): void; onClearQuery(): void; onStat(k: string): void;
  onFilters(): void; onCols(): void; onExport(): void; onBulk(a: 'reschedule' | 'export' | 'clear'): void;
  onSel(id: string, on: boolean): void; onSelAll(on: boolean): void; onComplete(id: string): void; onViewOutcome(id: string): void; onRejectHandover?(id: string): void; onMenu(id: string, el: HTMLElement): void; onRow(a: 'reschedule' | 'export', id: string): void;
  onPage(v: PgTarget): void; onRpp(n: number): void; onOrder(k: string, d: 'asc' | 'desc'): void;
  onClear(): void; onRefresh(): void; onResolve(): void; onRetryLoad(): void; onRetryPage(): void; onDtFail(e: unknown): void;
}
export interface ActListViewProps {
  state: ActListState; status: ActStatus; err: string; base: readonly Activity[]; all: readonly Activity[]; env: ActListEnv; role: RoleKey; /** the name of the RM who is signed in: the week view shows only their activities (rule SM-06) */ me?: string; /** table or week; the switch is in the page head (rule SM-06) */ view?: 'table' | 'week'; fx: ActListFx; perms: ActListPerms;
  /** rows that glow for a moment (rule MO-06) */ /** rules HO-06, HO-07: what each handed task shows, by activity id */ handed?: Readonly<Record<string, { from: string; canReject: boolean; waiting: boolean }>>; fresh?: readonly string[]; pgErr: string | null; dtFail: boolean; rebuild: number; dtLib?: DtLib | null; actions: ActListActions;
}

const DASH = '—';
/** the Row summary is for the table, not for the week view */
const view0 = (p: ActListViewProps): boolean => (p.view ?? 'table') === 'table';
export function ActListView(p: ActListViewProps) {
  const { t, prefs } = usePrefs(), { state: A, actions: X, env, perms } = p, size = 'md', tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md', lang = env.lang;
  const lib = p.dtLib, useDT = hasDT(lib === undefined ? undefined : lib) && !p.dtFail;
  const ok = p.status === 'ok', base = ok ? p.base : [], all = ok ? p.all : [];
  const ns = A.sel.size, fc = aFc(A), pg = pageOf(all, A.page, A.rpp), cols = ACOLS.filter((k) => A.cols[k]);
  const shown = useDT ? all : pg.rows, ids = shown.map((a) => a.id), dtKeys = ['act', ...cols];
  const R = useRowSummary(view0(p)), { rs } = R, picked = R.pickOf(all);
  const tableRef = useRef<HTMLTableElement>(null), allRef = useRef<HTMLInputElement>(null);
  const allOn = all.length > 0 && all.every((a) => A.sel.has(a.id)), indet = ns > 0 && !all.every((a) => A.sel.has(a.id));
  useEffect(() => { if (allRef.current) allRef.current.indeterminate = indet; });
  useDataTable(tableRef, { hasA: !rs, keys: dtKeys, order: A.order, page: pg.page, rpp: A.rpp, ids, lib: useDT ? lib : null, onFail: X.onDtFail, onOrder: (k, d) => X.onOrder(k, d) });
  const conf = aConf(base, p.fx.conflict), cus = (a: Activity) => env.customers.find((c) => c.id === env.opps[a.oi]!.cid) as Customer;
  const team = ROLES[p.role].scope === 'team';
  const view = p.view ?? 'table', [wk, setWk] = useState(0), wide = view === 'week' && ok && !!base.length;
  const mon = (() => { const d = new Date(TODAY + 'T00:00:00Z'); return dAdd(-((d.getUTCDay() + 6) % 7) + wk * 7); })();
  const days = Array.from({ length: 7 }, (_, i) => { const date = dAdd(Math.round((Date.parse(mon) - Date.parse(TODAY)) / 864e5) + i); return { date, label: new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z')), today: date === TODAY }; });
  const mine = all.filter((a) => a.rm === p.me && a.state !== 'done' && a.at && days.some((d) => d.date === a.due));
  const wblocks: WeekBlock[] = mine.map((a) => {
    const s = actSpan(a), clash = mine.some((z) => z.id !== a.id && z.due === a.due && overlap(s, actSpan(z)));
    return { id: a.id, date: a.due, start: s.start, end: s.end, title: aTitle(a, lang), tone: clash ? 'conflict' : 'busy', href: '#/opportunities/' + env.opps[a.oi]!.id };
  });
  const fields = [['act', t('f.act')], ['cust', t('f.customer')], ['opp', t('f.opp')], ['id', t('f.aid')]] as const;

  const bulk = ns ? (
    <div className="bulk" role="region"><span>{fill(t('ost.selected'), { n: ns })}</span><span className="sp"></span>
      {perms.manage ? <Button label={t('tbl.reschedule')} icon="event" type="transparent" size={size} disabled={!perms.canManage} onClick={() => X.onBulk('reschedule')} /> : null}
      <Button label={t('tbl.export')} icon="file_download" type="transparent" size={size} onClick={() => X.onBulk('export')} />
      <Button icon="close" type="transparent" intent="neutral" size={size} aria={t('tbl.clear')} onClick={() => X.onBulk('clear')} />
    </div>) : null;
  const moreItems: readonly (readonly [string, string])[] = [...(perms.export ? [['export', 'file_download'] as const] : []), ['colsT', 'view_column']];   // RSM-03, DT-23
  const tb = (
    <div className="tb" {...R.tb}>
      <SearchBar fields={fields} size={size} fv={A.field} q={A.q} id="aq" onField={X.onField} onQuery={X.onQuery} onClear={X.onClearQuery} />
      <Button label={R.cmp ? '' : t('tbl.adv')} aria={R.cmp ? t('tbl.adv') : undefined} count={fc} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={X.onFilters} />
      <span className="sp"></span>
      {R.cmp ? <><Button icon="more_vert" type="outlined" intent="neutral" size={size} aria={t('tbl.more')} testid="tb-more" onClick={(e) => R.mo.open(e, moreItems.length)} />{R.mo.menu(moreItems, (a) => (a === 'export' ? X.onExport() : X.onCols()))}</> : <>
        {perms.export ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" size={size} disabled={!perms.canExport} onClick={X.onExport} /> : null}
        <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={X.onCols} /></>}
      {bulk}
    </div>);
  const alerts = (
    <>
      {team && p.fx.noteam ? <Alert intent="warning" text={t('team.alert')} /> : null}
      {p.fx.stale ? <Alert intent="warning" text={t('act.stale')} extra={<AlertAction k="det.refresh" onClick={X.onRefresh as never} />} /> : null}
      {conf.length ? <Alert intent="warning" text={fill(t('act.conflict'), { n: conf.length })} extra={<Button label={t('act.resolve')} type="transparent" intent="neutral" size="sm" onClick={X.onResolve} />} /> : null}
      {p.pgErr ? <Alert intent="danger" text={t('act.pagefail')} extra={<AlertAction k="state.retry" onClick={X.onRetryPage as never} />} /> : null}
    </>);

  let body: ReactNode;
  if (wide) body = (
    <>
      <div className="tb"><Button icon="chevron_left" type="outlined" intent="neutral" size={size} aria={t('act.wk.prev')} onClick={() => setWk(wk - 1)} /><Button label={t('act.wk.now')} type="outlined" intent="neutral" size={size} disabled={wk === 0} onClick={() => setWk(0)} /><Button icon="chevron_right" type="outlined" intent="neutral" size={size} aria={t('act.wk.next')} onClick={() => setWk(wk + 1)} /><strong>{dfmt(days[0]!.date, lang)} – {dfmt(days[6]!.date, lang)}</strong></div>
      <WeekTimeline days={days} blocks={wblocks} label={t('act.view.week')} />
      {mine.length ? null : <p className="mut">{t('act.wk.none')}</p>}
    </>);
  else if (p.status === 'loading' || p.status === 'idle') body = <LoadingState size="lg" />;
  else if (p.status === 'error') body = <StateErr code={p.err} onAction={X.onRetryLoad as never} />;
  else if (!base.length) body = <EmptyState size="lg" icon="task_alt" title={t('act.noData')} desc={t('act.noDataD')} />;
  else if (!all.length) {
    const srch = A.q.trim() || p.fx.noresult, flt = fc > 0;
    body = srch || flt
      ? <><EmptyState size="lg" icon="search_off" title={srch ? fill(t('ost.noResT'), { q: A.q.trim() || '…' }) : t('ost.noFilT')} desc={srch ? t('ost.noResD') : t('ost.noFilD')} /><div style={{ textAlign: 'center' }}><Button label={t('tbl.clearF')} type="outlined" intent="neutral" size={size} onClick={X.onClear} /></div></>
      : <EmptyState size="lg" icon="inbox" title={t('act.noTab')} desc={t('act.noTabD')} />;
  } else {
    const holderKey = (useDT ? dtKey({ keys: dtKeys, order: A.order, page: pg.page, rpp: A.rpp, ids }) : 'plain') + '#' + p.rebuild + (rs ? '#rs' : '');
    body = (
      <>
        <div className={`tw t-${tsz}`} key={holderKey} ref={keepScrollX('act')}>
          <table id="atbl" className="dtbl" ref={tableRef}>
            <thead><tr>
              <th className="ck"><input ref={allRef} type="checkbox" id="aselall" checked={allOn} aria-label="Select all" onChange={(e) => X.onSelAll(e.target.checked)} /></th>
              <th className="fl f2">{t('col.act')}</th>{cols.map((k) => <th key={k}>{t(ACH[k])}</th>)}
              {rs ? null : <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th>}
            </tr></thead>
            <tbody>
              {shown.map((a) => {
                const o = env.opps[a.oi]!, c = cus(a), xb = aBadge(a), done = a.state === 'done';
                const cell: Record<string, ReactNode> = {
                  cust: <td data-order={c.name.toLowerCase()}><CustomerName name={c.name} id={c.id} />{team ? <div className="mut"><UserName name={a.rm} /></div> : null}</td>,
                  opp: <td data-order={oTitle(o, lang)}><div className="tcl"><span><LinkButton label={midText(oTitle(o, lang))} title={oTitle(o, lang)} href={'#/opportunities/' + o.id} type="link" size={tsz} /></span></div><div className="mut">{o.id}</div></td>,
                  ch: <td data-order={a.ch}><Badge label={t('ch.' + a.ch)} {...badgeProps('channel', a.ch)} /></td>,
                  due: <td data-order={a.due + 'T' + (a.at || '00:00')}>{dueLabel(a.due, lang)}<div className="mut"><DotText>{dfmt(a.due, lang)}{a.at ? ' · ' + a.at : ''}</DotText></div></td>,
                  status: <td data-order={ABORD[xb]}><AStBadge st={xb} size={tsz} /></td>,
                  out: <td data-order={actOutcome(a, env.outs) ? t('out.' + actOutcome(a, env.outs)).toLowerCase() : '~'}>{actOutcome(a, env.outs) ? <OutBadge k={actOutcome(a, env.outs)} size={tsz} /> : <span className="mut">—</span>}</td>,
                };
                return (
                  <tr key={a.id} {...R.tr(a.id)} className={[p.fresh?.includes(a.id) ? 'mo-new' : '', rs && R.pick === a.id ? 'rs-on' : ''].filter(Boolean).join(' ') || undefined}>
                    <td className="ck"><input type="checkbox" data-id={a.id} checked={A.sel.has(a.id)} aria-label={a.id} onChange={(e) => X.onSel(a.id, e.target.checked)} /></td>
                    <td className="fl f2" data-order={aTitle(a, lang).toLowerCase()}><div className="tcl"><span title={aTitle(a, lang)}>{midText(aTitle(a, lang))}</span></div><div className="mut" style={{ fontWeight: 'calc(400 + var(--fw-shift,0))' }}><DotText>{a.id}{a.reqId ? ' · ' + a.reqId : ''}{a.recIds ? ' · ' + a.recIds.join(', ') : ''}{conf.includes(a.id) ? <> <Badge label={t('act.conflictB')} {...badgeProps('fixed', 'act.conflictB')} /></> : null}</DotText></div>{p.handed?.[a.id] ? <div className="mut"><Badge label={t('ho.mark')} intent="info" tip={t('ho.markTip')} /> {t('ho.fromL')} <UserName name={p.handed[a.id]!.from} /></div> : null}{p.handed?.[a.id]?.waiting ? <div><Badge label={t('ho.wait')} intent="warning" tip={t('ho.waitTip')} /></div> : null}{p.handed?.[a.id]?.canReject ? <div><Button label={t('ho.reject')} type="link" size="sm" onClick={() => X.onRejectHandover?.(a.id)} /></div> : null}</td>
                    {cols.map((k) => <Fragment key={k}>{cell[k]}</Fragment>)}
                    {rs ? null : <td className="fr"><div className="acts">
                      {done ? <Button label={t('act.viewOut')} type="transparent" size={tsz} onClick={() => X.onViewOutcome(a.id)} /> : perms.complete ? <Button label={t('act.complete')} type="transparent" size={tsz} disabled={!perms.canComplete} onClick={() => X.onComplete(a.id)} /> : null}
                      <LinkButton label={t('act.opp')} href={'#/opportunities/' + o.id} type="transparent" intent="neutral" size={tsz} />
                      <Button icon="more_vert" type="transparent" intent="neutral" size={tsz} aria={t('tbl.more')} onClick={(e: MouseEvent<HTMLButtonElement>) => X.onMenu(a.id, e.currentTarget)} />
                    </div></td>}
                  </tr>);
              })}
            </tbody>
          </table>
        </div>
        <Pagination total={all.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={A.rpp} size={size} onPage={X.onPage} onRpp={X.onRpp} />
      </>);
  }
  const stats = ok && base.length ? <StatCards items={actStatItems(base, A).map((s) => ({ k: s.k, on: s.on, icon: s.icon, intent: s.intent, n: s.n, label: t(s.labelKey), pct: s.pct }))} size={size} onStat={(k) => X.onStat(k.slice(2))} /> : null;
  /** The Row summary of a task (RSM-02): the columns of the table and every action of the row. */
  const pa = picked, po = pa ? env.opps[pa.oi]! : null, pc = pa ? cus(pa) : null, pxb = pa ? aBadge(pa) : null, pout = pa ? actOutcome(pa, env.outs) : null, pdone = pa?.state === 'done';
  const panel = pa && po && pc && pxb ? (
    <RowSummaryPanel reveal title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={R.close} name={aTitle(pa, lang)} sub={pa.id + (pa.reqId ? ' · ' + pa.reqId : '')} badges={<AStBadge st={pxb} size={size} />}
      items={[[t('tbl.customer'), <CustomerName key="c" name={pc.name} id={pc.id} />], [t('col.opp'), oTitle(po, lang)], [t('col.ch'), <Badge key="ch" label={t('ch.' + pa.ch)} {...badgeProps('channel', pa.ch)} />],
        [t('rsm.dueDate'), dfmt(pa.due, lang) + (pa.at ? ' · ' + pa.at : '')], [t('rsm.left'), dueLabel(pa.due, lang)], [t('col.rm'), <UserName key="u" name={pa.rm} />],
        [t('out.outcome'), pout ? <OutBadge key="o" k={pout} size={size} /> : DASH],
        ...(p.handed?.[pa.id] ? [[t('ho.fromL'), <UserName key="h" name={p.handed[pa.id]!.from} />] as [string, ReactNode]] : [])]}
      actions={<>
        {pdone ? <Button label={t('act.viewOut')} full size={size} onClick={() => X.onViewOutcome(pa.id)} testid="rs-outcome" /> : perms.complete ? <Button label={t('act.complete')} full size={size} disabled={!perms.canComplete} onClick={() => X.onComplete(pa.id)} testid="rs-complete" /> : null}
        <LinkButton label={t('act.opp')} href={'#/opportunities/' + po.id} type="outlined" intent="neutral" size={size} cls="full" />
        {perms.manage ? <Button label={t('tbl.reschedule')} type="outlined" intent="neutral" full size={size} disabled={!perms.canManage} onClick={() => X.onRow('reschedule', pa.id)} testid="rs-reschedule" /> : null}
        {perms.export ? <Button label={t('tbl.export')} type="outlined" intent="neutral" full size={size} disabled={!perms.canExport} onClick={() => X.onRow('export', pa.id)} testid="rs-export" /> : null}
        {p.handed?.[pa.id]?.canReject ? <Button label={t('ho.reject')} type="outlined" intent="danger" full size={size} onClick={() => X.onRejectHandover?.(pa.id)} testid="rs-reject" /> : null}
      </>} />) : null;
  return <>{stats}<RowSummaryLayout on={rs} panel={panel}><Card body={<>{tb}{alerts}{body}</>} /></RowSummaryLayout></>;
}
