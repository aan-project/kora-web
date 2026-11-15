// The generic table kit of the Marketing Workspace (prototype Kit('sg' | 'br' | 'rq') + KT.sg / KT.br / KT.rq cell and action definitions + kitDrawer):
// search, filters, export, columns, bulk bar, table, pagination, and the filter / columns drawers. Presentational: state and actions come in as props.
// Without the table library the visible rows are the current page; with it all rows are rendered and the library sorts and pages them (same as the Analytics team table).
import { useEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { dtKey, hasDT, useDataTable } from '../../design-system/adapters/useDataTable';
import type { DtLib } from '../../design-system/adapters/dtTypes';
import { Badge } from '../../design-system/components/Badge';
import { Button } from '../../design-system/components/Button';
import { SearchBar, Select } from '../../design-system/components/Controls';
import { BStBadge } from '../../design-system/components/DomainBadges';
import { Drawer } from '../../design-system/components/Drawer';
import { Pagination } from '../../design-system/components/Pagination';
import { EmptyState } from '../../design-system/components/States';
import type { PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { audMatch, critSummary, kitFc, kitSpec, segName, type Brief, type KitPre, type KitState, type MktStore, type Request, type Segment } from '../../domain/marketing';
import { can, roleHas } from '../../domain/roles/access.ts';
import type { RoleKey } from '../../domain/roles/roles.ts';
import type { SeedData } from '../../domain/data/types.ts';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { UserName } from '../shared/UserName';
import { badgeProps } from '../../domain/badgeIcons';

export interface KitActions {
  onField(v: string): void; onQuery(v: string): void; onClearQuery(): void; onFilters(): void; onCols(): void; onExport(): void; onBulk(a: 'export' | 'clear'): void;
  onSel(id: string, on: boolean): void; onSelAll(on: boolean): void; onPage(v: PgTarget): void; onRpp(n: number): void; onOrder(k: string, d: 'asc' | 'desc'): void;
  onClear(): void; onMenu(id: string, el: HTMLElement): void; onDtFail(e: unknown): void;
  onEditSeg(id: string): void; onBriefFromSeg(id: string): void; onOpenBrief(id: string): void; onOpenReq(id: string): void;
}
export interface KitTableProps {
  pre: KitPre; rows: readonly { id: string }[]; state: KitState; role: RoleKey; lang: 'en' | 'id'; seed: SeedData; mkt: MktStore; statusDown: boolean;
  dtFail: boolean; rebuild: number; dtLib?: DtLib | null; actions: KitActions;
}
const mutStyle: CSSProperties = { fontWeight: 'calc(400 + var(--fw-shift,0))' };

export function KitTable(p: KitTableProps) {
  const { t, prefs } = usePrefs(), { pre, state: O, actions: A, role, lang, seed, mkt } = p, size = 'md', tsz = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md';
  const spec = kitSpec(pre, { lang, seed, mkt }), lib = p.dtLib, useDT = hasDT(lib === undefined ? undefined : lib) && !p.dtFail;
  const all = p.rows, ns = O.sel.size, pg = pageOf(all, O.page, O.rpp), vis = spec.cols.filter((c) => O.cols[c.k]);
  const shown = useDT ? all : pg.rows, ids = shown.map((r) => r.id), dtKeys = [spec.first.k, ...vis.map((c) => c.k)];
  const tableRef = useRef<HTMLTableElement>(null), allRef = useRef<HTMLInputElement>(null);
  const allOn = all.length > 0 && all.every((r) => O.sel.has(r.id)), indet = ns > 0 && !allOn;
  useEffect(() => { if (allRef.current) allRef.current.indeterminate = indet; });
  useDataTable(tableRef, { keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids, lib: useDT ? lib : null, onFail: A.onDtFail, onOrder: (k, d) => A.onOrder(k, d) });
  const exp = roleHas(role, 'export'), fc = kitFc(O);
  const bulk = ns ? (
    <div className="bulk" role="region"><span>{fill(t('ost.selected'), { n: ns })}</span><span className="sp"></span>
      {roleHas(role, 'export') ? <Button label={t('tbl.export')} icon="file_download" type="transparent" size={size} disabled={!can(role, 'export')} onClick={() => A.onBulk('export')} /> : null}
      <Button icon="close" type="transparent" intent="neutral" size={size} aria={t('tbl.clear')} onClick={() => A.onBulk('clear')} />
    </div>) : null;
  const tb = (
    <div className="tb">
      <SearchBar fields={spec.fields} size={size} fv={O.field} q={O.q} id={'kq-' + pre} onField={A.onField} onQuery={A.onQuery} onClear={A.onClearQuery} />
      <Button label={t('tbl.adv')} count={fc} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={A.onFilters} />
      <span className="sp"></span>
      {exp ? <Button label={t('tbl.export')} icon="file_download" type="outlined" intent="neutral" size={size} disabled={!can(role, 'export')} onClick={A.onExport} /> : null}
      <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={A.onCols} />
      {bulk}
    </div>);
  if (!all.length) {
    const srch = O.q.trim();
    return <>{tb}<EmptyState size="lg" icon="search_off" title={srch ? fill(t('ost.noResT'), { q: srch }) : t('ost.noFilT')} desc={srch ? t('ost.noResD') : t('ost.noFilD')} /><div style={{ textAlign: 'center' }}><Button label={t('tbl.clearF')} type="outlined" intent="neutral" size={size} onClick={A.onClear} /></div></>;
  }
  const holderKey = useDT ? dtKey({ keys: dtKeys, order: O.order, page: pg.page, rpp: O.rpp, ids }) + '#' + p.rebuild : 'plain#' + p.rebuild;
  const more = (id: string) => <Button icon="more_vert" type="transparent" intent="neutral" size={tsz} aria={t('tbl.more')} onClick={(e: MouseEvent<HTMLButtonElement>) => A.onMenu(id, e.currentTarget)} />;
  const sub = (a: string, b: string): ReactNode => <><div>{a}</div><div className="mut" style={mutStyle}>{b}</div></>;
  const dash = '—';

  const firstCell = (r: any): ReactNode => (pre === 'sg' ? sub((r as Segment).name, r.id) : pre === 'br' ? sub((r as Brief).name, r.id) : sub(r.id, (() => { const b = mkt.briefs.find((z) => z.id === (r as Request).briefId); return b ? b.name : (r as Request).briefId; })()));
  const colCell = (k: string, r: any): ReactNode => {
    if (pre === 'sg') {
      const s = r as Segment;
      switch (k) {
        case 'crit': return <span style={{ whiteSpace: 'normal', display: 'block', minWidth: 240 }}>{critSummary(s.crit, s.inc, lang)}</span>;
        case 'n': return audMatch(s.crit, s.inc, seed, lang).length;
        case 'owner': return <UserName name={s.owner} />;
        case 'upd': return dfmt(s.updated, lang);
        default: return <Badge label={t('sgs.' + s.status)} {...badgeProps('personStatus', s.status)} />;
      }
    }
    if (pre === 'br') {
      const b = r as Brief;
      switch (k) {
        case 'obj': return b.obj ? t('brf.obj.' + b.obj) : dash;
        case 'seg': return segName(mkt.segs, b.seg);
        case 'ch': return b.ch ? t('brf.ch.' + b.ch) : dash;
        case 'period': return b.start ? <>{dfmt(b.start, lang)}<div className="mut">{b.end ? dfmt(b.end, lang) : dash}</div></> : dash;
        case 'status': return <BStBadge st={b.status} size={tsz} />;
        default: return b.reqId || dash;
      }
    }
    const q = r as Request;
    switch (k) {
      case 'seg': return segName(mkt.segs, q.seg);
      case 'otype': return q.otype ? t('type.' + q.otype) : dash;
      case 'pri': return <Badge label={t('pri.' + q.pri)} {...badgeProps('priority', q.pri)} />;
      case 'due': return dfmt(q.due, lang);
      case 'status': return p.statusDown ? dash : <BStBadge st={q.status} size={tsz} />;
      default: return q.reviewer ? <UserName name={q.reviewer} /> : dash;
    }
  };
  const actCell = (r: any): ReactNode => {
    if (pre === 'sg') {
      const s = r as Segment;
      return <div className="acts">
        {roleHas(role, 'segment.update') ? <Button label={t('mw.edit')} type="transparent" size={tsz} disabled={!can(role, 'segment.update') || s.status === 'archived'} onClick={() => A.onEditSeg(s.id)} /> : null}
        {roleHas(role, 'engagementBrief.create') ? <Button label={t('mw.brief')} type="transparent" size={tsz} disabled={!can(role, 'engagementBrief.create') || s.status === 'archived'} onClick={() => A.onBriefFromSeg(s.id)} /> : null}
        {more(s.id)}</div>;
    }
    if (pre === 'br') {
      const b = r as Brief, ed = ['draft', 'rejected'].includes(b.status) && roleHas(role, 'engagementBrief.update');
      return <div className="acts">
        <Button label={t(ed ? 'mw.edit' : 'tbl.view')} type="transparent" size={tsz} disabled={ed && !can(role, 'engagementBrief.update')} onClick={() => A.onOpenBrief(b.id)} />
        {b.reqId ? <Button label={t('mw.req')} type="transparent" size={tsz} onClick={() => A.onOpenReq(b.reqId as string)} /> : null}
        {more(b.id)}</div>;
    }
    const q = r as Request;
    return <div className="acts"><Button label={t('tbl.view')} type="transparent" size={tsz} onClick={() => A.onOpenReq(q.id)} /><Button label={t('rq.brief')} type="transparent" size={tsz} onClick={() => A.onOpenBrief(q.briefId)} />{more(q.id)}</div>;
  };

  return (
    <>
      {tb}
      <div className={`tw t-${tsz}`} key={holderKey}>
        <table id={'ktbl-' + pre} className="dtbl" ref={tableRef}>
          <thead><tr>
            <th className="ck"><input ref={allRef} type="checkbox" id={'kselall-' + pre} checked={allOn} aria-label="Select all" onChange={(e) => A.onSelAll(e.target.checked)} /></th>
            <th className="fl f2">{t(spec.first.h)}</th>{vis.map((c) => <th key={c.k} className={c.num ? 'num' : ''}>{t(c.h)}</th>)}
            <th className="fr"><span className="sr-only">{t('tbl.action')}</span></th>
          </tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                <td className="ck"><input type="checkbox" data-id={r.id} checked={O.sel.has(r.id)} aria-label={r.id} onChange={(e) => A.onSel(r.id, e.target.checked)} /></td>
                <td className="fl f2" data-order={String(spec.first.o(r))}>{firstCell(r)}</td>
                {vis.map((c) => <td key={c.k} className={c.num ? 'num' : ''} data-order={String(c.o(r))}>{colCell(c.k, r)}</td>)}
                <td className="fr">{actCell(r)}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
      <Pagination total={all.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={O.rpp} size={size} onPage={A.onPage} onRpp={A.onRpp} />
    </>);
}

/** kitDrawer('kfilter'). */
export function KitFilterDrawer({ pre, state: O, lang, seed, mkt, onFilter, onReset, onClose }: { pre: KitPre; state: KitState; lang: 'en' | 'id'; seed: SeedData; mkt: MktStore; onFilter: (k: string, v: string) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs(), spec = kitSpec(pre, { lang, seed, mkt });
  return (
    <Drawer title={t('tbl.adv')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      {spec.filters.map((f) => <div className="sec" key={f[0]}><span className="fw6">{t(f[1])}</span><Select opts={[['', t('tbl.all')], ...f[2]]} val={O.f[f[0]] ?? ''} size="md" aria={t(f[1])} onChange={(v) => onFilter(f[0], v)} /></div>)}
    </Drawer>);
}

/** kitDrawer('kcols'). */
export function KitColsDrawer({ pre, state: O, lang, seed, mkt, onToggle, onReset, onClose }: { pre: KitPre; state: KitState; lang: 'en' | 'id'; seed: SeedData; mkt: MktStore; onToggle: (k: string, on: boolean) => void; onReset: () => void; onClose: () => void }) {
  const { t } = usePrefs(), spec = kitSpec(pre, { lang, seed, mkt });
  return (
    <Drawer title={t('tbl.colsT')} size="sm" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('tbl.reset')} type="transparent" intent="neutral" onClick={onReset} /><Button label={t('tbl.done')} onClick={onClose} /></>}>
      <label className="chk"><input type="checkbox" checked disabled />{t(spec.first.h)}</label>
      {spec.cols.map((c) => <label className="chk" key={c.k}><input type="checkbox" checked={!!O.cols[c.k]} onChange={(e) => onToggle(c.k, e.target.checked)} />{t(c.h)}</label>)}
      <label className="chk"><input type="checkbox" checked disabled />{t('tbl.action')}</label>
    </Drawer>);
}
