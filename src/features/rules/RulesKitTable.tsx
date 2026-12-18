// The table kit of the Signal-rules list (prototype Kit('sr') with KT.sr: search, filters, columns, table, pagination, and the filter / columns drawers; the review queue Kit('srq') is gone, rule RL-02).
// No selection column and no export (noSel, noEx). Presentational: state and actions come in as props.
import { DotText } from '../../design-system/components/DotText';
import { PerfFlagBadge } from './PerfCard';
import { useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { dtKey, hasDT, useDataTable } from '../../design-system/adapters/useDataTable';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { SearchBar, Select, Switch } from '../../design-system/components/Controls';
import { Drawer } from '../../design-system/components/Drawer';
import { Pagination } from '../../design-system/components/Pagination';
import { EmptyState } from '../../design-system/components/States';
import type { PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { kitFc } from '../../domain/kitState.ts';
import type { KitState } from '../../domain/kitState.ts';
import { srAreasOf } from '../../domain/rules/workflow.ts';
import { AreaLabels } from './AreaLabels';
import { srAction, srEval, srKitOrder, srKitSpec, srReady, type SrKitPre, type SrListCtx, type SrRule } from '../../domain/rules';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';
import { keepScrollX } from '../shared/keepScrollX';
import { Fld } from '../shared/Fld';
import { useRowSummary } from '../shared/useRowSummary';
import { RowSummaryLayout, RowSummaryPanel } from '../../design-system/components/RowSummary';

/** Minimum widths (px) of the columns of the library, so the status, the data readiness and the counts are not squeezed (the table scrolls sideways on a narrow screen). */
const COL_MIN: Record<string, number> = { type: 220, status: 200, ver: 80, ready: 144, hit: 96, upd: 136 };

export interface RulesKitActions {
  onField(v: string): void; onQuery(v: string): void; onClearQuery(): void; onFilters(): void; onCols(): void;
  onPage(v: PgTarget): void; onRpp(n: number): void; onOrder(k: string, d: 'asc' | 'desc'): void; onClear(): void;
  onMenu(id: string, el: HTMLElement): void; onDtFail(e: unknown): void; onResult(id: string): void; onGo(id: string, tab: string): void;
  /** the Row summary (RSM-02): the menu items of a rule (action, icon) and the pick of one; without them the panel has View and View result only */
  menuOf?(id: string): readonly (readonly [string, string])[]; onRow?(a: string, id: string): void;
}
const DANGER_ACTS = ['dismiss', 'archive', 'cancelBrief', 'srDiscard', 'srDelete', 'srArchive', 'srReject'];
export interface RulesKitProps { pre: SrKitPre; rows: readonly SrRule[]; state: KitState; ctx: SrListCtx; dtFail: boolean; rebuild: number; dtLib?: DtLib | null; actions: RulesKitActions }
const mutStyle: CSSProperties = { fontWeight: 'calc(400 + var(--fw-shift,0))' };

/** srStBadge / srRdBadge / srScoreBadge. */
export function SrStBadge({ s }: { s: string; size?: string }) { const { t } = usePrefs(); return <Badge label={t('sr.st.' + s)} {...badgeProps('ruleStatus', s)} />; }
export function SrRdBadge({ s }: { s: string; size?: string }) { const { t } = usePrefs(); return <Badge label={t('sr.rd.' + s)} {...badgeProps('ruleReady', s)} />; }
export function SrScoreBadge(_p: { size?: string }) { const { t } = usePrefs(); return <Badge label={t('sr.scoreChanged')} {...badgeProps('fixed', 'sr.scoreChanged')} />; }

export function RulesKitTable(p: RulesKitProps) {
  const { t, prefs } = usePrefs(), { pre, state: O, actions: A, ctx: c } = p, size = 'md', tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md';
  const spec = srKitSpec(pre, t), lib = p.dtLib, useDT = hasDT(lib === undefined ? undefined : lib) && !p.dtFail;
  const all = p.rows, pg = pageOf(all, O.page, O.rpp), vis = spec.cols.filter((x) => O.cols[x.k]);
  const shown = useDT ? all : pg.rows, ids = shown.map((r) => r.id), dtKeys = [spec.first.k, ...vis.map((x) => x.k)];
  const R = useRowSummary(), { rs } = R, picked = R.pickOf(p.rows);
  const tableRef = useRef<HTMLTableElement>(null);
  // no selection column here: without noSel the adapter counts one column too many (unsortable target past the last column, sort on the wrong column)
  useDataTable(tableRef, { hasA: !rs, keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids, noSel: true, lib: useDT ? lib : null, onFail: A.onDtFail, onOrder: (k, d) => A.onOrder(k, d) });
  const fc = kitFc(O);
  const tb = (
    <div className="tb" {...R.tb}>
      <SearchBar fields={spec.fields} size={size} fv={O.field} q={O.q} id={'kq-' + pre} onField={A.onField} onQuery={A.onQuery} onClear={A.onClearQuery} />
      <Button label={R.cmp ? '' : t('tbl.adv')} aria={R.cmp ? t('tbl.adv') : undefined} count={fc} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={A.onFilters} />
      <span className="sp"></span>
      {R.cmp ? <><Button icon="more_vert" type="outlined" intent="neutral" size={size} aria={t('tbl.more')} testid="tb-more" onClick={(e) => R.mo.open(e, 1)} />{R.mo.menu([['colsT', 'view_column']], () => A.onCols())}</>
        : <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={A.onCols} />}
    </div>);
  if (!all.length) {
    const srch = O.q.trim() || c.fx('srempty');
    return <>{tb}<EmptyState size="lg" icon="search_off" title={srch ? fill(t('ost.noResT'), { q: O.q.trim() || '…' }) : t('ost.noFilT')} desc={srch ? t('ost.noResD') : t('ost.noFilD')} /><div style={{ textAlign: 'center' }}><Button label={t('tbl.clearF')} type="outlined" intent="neutral" size={size} onClick={A.onClear} /></div></>;
  }
  const holderKey = (useDT ? dtKey({ keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids }) + '#' + p.rebuild : 'plain#' + p.rebuild) + (rs ? '#rs' : '');
  const more = (id: string) => <Button icon="more_vert" type="transparent" intent="neutral" size={tsz} aria={t('tbl.more')} onClick={(e: MouseEvent<HTMLButtonElement>) => A.onMenu(id, e.currentTarget)} />;
  const run = c.fx('srrun');
  const firstCell = (r: SrRule): ReactNode => <><div>{r.name}</div><div className="mut" style={mutStyle}><DotText>{r.id} · <UserName name={r.owner} /></DotText></div>{r.w ? <div style={{ marginTop: 4 }}><SrScoreBadge size="sm" /></div> : null}</>;
  const act = (r: SrRule) => srAction(r, c.role, c.actor);   // rule AC-02
  const colCell = (k: string, r: SrRule): ReactNode => {
    switch (k) {
      case 'area': return <AreaLabels areas={srAreasOf(r)} />;
      case 'type': return <Badge label={t('sig.' + r.type)} {...badgeProps('signalType', r.type)} />;
      case 'status': return <><SrStBadge s={r.status} size={tsz} />{act(r) ? <div className="srna" data-testid="sr-action">{t('sr.act.' + act(r))}</div> : null}{r.rev ? <div className="mut" style={{ fontWeight: 'calc(400 + var(--fw-shift,0))', marginTop: 4 }}>{fill(t('sr.revLine'), { v: r.rev.n, s: t('sr.st.' + r.rev.status) })}</div> : null}{r.status === 'active' ? <PerfFlagBadge rule={r.id} ver={r.ver} block /> : null}</>;
      case 'ver': return r.ver ? 'v' + r.ver : '—';
      case 'ready': return <SrRdBadge s={srReady(r, c.d, c.fx, c.lang).st} size={tsz} />;
      case 'hit': return run ? '—' : srEval(r, c.d, {}, c.fx).matched;
      default: return dfmt(r.updated, c.lang);
    }
  };
  const actCell = (r: SrRule): ReactNode => <div className="acts"><LinkButton label={t('tbl.view')} href={'#/rules/' + r.id} type="transparent" size={tsz} /><Button label={t('sr.viewRes')} type="transparent" size={tsz} onClick={() => A.onResult(r.id)} />{more(r.id)}</div>;
  /** The Row summary of a rule (RSM-02): the columns of the table and every action of the row, those of the row menu too. */
  const rowItems = picked && p.actions.menuOf ? p.actions.menuOf(picked.id) : [];
  const panel = picked ? (
    <RowSummaryPanel reveal title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={R.close} name={picked.name} sub={<DotText>{picked.id}{' · '}<UserName name={picked.owner} /></DotText>}
      badges={<><SrStBadge s={picked.status} size={tsz} />{picked.w ? <SrScoreBadge size="sm" /> : null}</>}
      items={[[t('rules.type'), <Badge key="ty" label={t('sig.' + picked.type)} {...badgeProps('signalType', picked.type)} />], [t('tbl.status'), <SrStBadge key="st" s={picked.status} size={tsz} />],
        [t('sr.th.area'), <AreaLabels key="ar" areas={srAreasOf(picked)} />], [t('sr.th.ver'), picked.ver ? 'v' + picked.ver : '—'], [t('sr.th.ready'), <SrRdBadge key="rd" s={srReady(picked, c.d, c.fx, c.lang).st} size={tsz} />],
        [t('sr.th.upd'), dfmt(picked.updated, c.lang)]]}
      actions={<>
        <LinkButton label={t('tbl.view')} href={'#/rules/' + picked.id} size={tsz} cls="full" />
        <Button label={t('sr.viewRes')} type="outlined" intent="neutral" full size={tsz} onClick={() => A.onResult(picked.id)} testid="rs-result" />
        {rowItems.map(([a, ic]) => <Button key={a} label={t('tbl.' + a)} icon={ic} type="outlined" intent={DANGER_ACTS.includes(a) ? 'danger' : 'neutral'} full size={size} onClick={() => A.onRow?.(a, picked.id)} testid={'rs-' + a} />)}
      </>} />) : null;
  return (
    <RowSummaryLayout on={rs} panel={panel}>
      {tb}
      <div className={`tw t-${tsz}`} key={holderKey} ref={keepScrollX('rules')}>
        <table id={'ktbl-' + pre} className="dtbl nosel" ref={tableRef} style={{ minWidth: 1280 }}>
          <thead><tr>
            <th className="fl f2">{t(spec.first.h)}</th>{vis.map((x) => <th key={x.k} className={x.num ? 'num' : ''} style={COL_MIN[x.k] ? { minWidth: COL_MIN[x.k] } : undefined}>{t(x.h)}</th>)}
            {rs ? null : <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th>}
          </tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} {...R.tr(r.id)} className={[srAction(r, c.role, c.actor) ? 'tr-act' : '', rs && R.pick === r.id ? 'rs-on' : ''].filter(Boolean).join(' ') || undefined}>
                <td className="fl f2" data-order={String(srKitOrder(pre, spec.first.k, r, c, t))}>{firstCell(r)}</td>
                {vis.map((x) => <td key={x.k} className={x.num ? 'num' : ''} data-order={String(srKitOrder(pre, x.k, r, c, t))}>{colCell(x.k, r)}</td>)}
                {rs ? null : <td className="fr">{actCell(r)}</td>}
              </tr>))}
          </tbody>
        </table>
      </div>
      <Pagination total={all.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={O.rpp} size={size} onPage={A.onPage} onRpp={A.onRpp} />
    </RowSummaryLayout>);
}

/** kitDrawer('kfilter', 'sr' | 'srq'). */
export function RulesFilterDrawer({ pre, state: O, onFilter, onReset, onClose }: { pre: SrKitPre; state: KitState; onFilter: (k: string, v: string) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs(), spec = srKitSpec(pre, t);
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {spec.filters.map((f) => <Fld key={f[0]} label={t(f[1])} req={false}><Select opts={[['', t('tbl.all')], ...f[2]]} val={O.f[f[0]] ?? ''} size="md" aria={t(f[1])} onChange={(v) => onFilter(f[0], v)} /></Fld>)}
    </Drawer>);
}
/** kitDrawer('kcols', 'sr' | 'srq'). */
export function RulesColsDrawer({ pre, state: O, onToggle, onReset, onClose }: { pre: SrKitPre; state: KitState; onToggle: (k: string, on: boolean) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs(), spec = srKitSpec(pre, t);
  return (
    <Drawer title={t('tbl.colsT')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      <Switch id="colfix-1" label={t(spec.first.h)} checked dis />
      {spec.cols.map((x) => <Switch key={x.k} id={'col-' + x.k} label={t(x.h)} checked={!!O.cols[x.k]} onChange={(v) => onToggle(x.k, v)} />)}
      <Switch id="colfix-2" label={t('tbl.action')} checked dis />
    </Drawer>);
}
