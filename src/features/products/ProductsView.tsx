// Products & rates, the list (rule PD-04): the List pattern WITHOUT a card: stat cards, toolbar, tabs of the eight categories, chips of the sub classes, the table with a frozen product and action column, Pagination, note.
// Presentational: the list state and the handlers come from the page. Rates and fees are shown as the source sends them; nothing here edits them (PD-02).
import { trendCls } from '../../domain/widgets';
import { riskKeyOf } from '../../domain/risk/scale.ts';
import { useEffect, useRef, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Disclaimers } from '../../design-system/components/Card';
import { Chip } from '../../design-system/components/Chip';
import { SearchBar, Switch } from '../../design-system/components/Controls';
import { ProductLogo } from '../../design-system/components/ProductLogo';
import { EmptyState } from '../../design-system/components/States';
import { Pagination } from '../../design-system/components/Pagination';
import { Tabs, type TabItem } from '../../design-system/components/Tabs';
import { StatCards, type StatItem } from '../../design-system/components/Widgets';
import { badgeProps } from '../../domain/badgeIcons';
import { LIST_COLS } from '../../domain/products/columns.ts';
import { ISSUERS, isUnmapped, type ProductInfo } from '../../domain/products/directory.ts';
import { PRODUCT_CATS, isMapped, knownSubs, subLabel, type CustomSub, type ProductCat } from '../../domain/products/taxonomy.ts';
import { pageOf } from '../../domain/opportunities';
import type { PgTarget } from '../../domain/nav';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat';
import { fmtVal } from './format';
import { sortBy, sortTh, type Sort } from './sort';
import { productLogo } from './issuerLogo';
import { ProductName } from '../shared/UserName';
import { midText } from '../shared/midText';
import { useRowSummary } from '../shared/useRowSummary';
import { RowSummaryLayout, RowSummaryPanel } from '../../design-system/components/RowSummary';

const tableSize = (v: string) => (['sm', 'md', 'lg'].includes(v) ? v : 'md');
export interface ProductFilters { risk: string; issuer: string; avail: string }
/** A long name in a table cell (rule TB-20): the cell is at most 320px wide; when the name is longer, its middle is cut with "…" and the last word stays visible. The full name is the title of the link. */
export const PRODUCT_FILTERS0: ProductFilters = { risk: '', issuer: '', avail: '' };
export interface ProductsListState { cat: ProductCat; sub: string; q: string; qf: string; f: ProductFilters; page: number; rpp: number; sort: Sort | null }
export const PRODUCTS_LIST0: ProductsListState = { cat: 'mf', sub: '', q: '', qf: 'name', f: PRODUCT_FILTERS0, page: 1, rpp: 10, sort: null };
/** Number of active Advanced filters (the search and the sub class chip are not filters). */
export const productsFc = (s: ProductsListState): number => (s.f.risk ? 1 : 0) + (s.f.issuer ? 1 : 0) + (s.f.avail ? 1 : 0);
export const NOT_MAPPED = '__nm';
/** the product column of an Administrator has a fixed width: the Available column is frozen right after it (`--f3` = 48px checkbox + this width) */
const PW = { width: 320, minWidth: 320, maxWidth: 320 };
/** Administrator: the Available column is frozen on the right, left of the action column; the action column has a fixed width so `--frozen-r` (the offset of Available) is exact (rule PD-04). */
const AC = { width: 96, minWidth: 96, maxWidth: 96 }, AW = { width: 96, minWidth: 96, maxWidth: 96 };

/** The products of the active tab that match the sub class chip, the search and the filters. */
export function filterProducts(all: readonly ProductInfo[], s: ProductsListState, custom: readonly CustomSub[], availOf: (c: string) => boolean, lang: 'en' | 'id'): ProductInfo[] {
  const q = s.q.trim().toLowerCase();
  const hay = (p: ProductInfo) => (s.qf === 'code' ? p.code : s.qf === 'issuer' ? ISSUERS[p.issuer] ?? p.issuer : lang === 'id' ? p.id : p.en).toLowerCase();
  return all.filter((p) => p.category === s.cat
    && (!s.sub || (s.sub === NOT_MAPPED ? isUnmapped(p, custom) : p.sub === s.sub))
    && (!q || hay(p).includes(q)) && (!s.f.risk || String(p.risk) === s.f.risk) && (!s.f.issuer || p.issuer === s.f.issuer)
    && (!s.f.avail || (s.f.avail === 'on') === availOf(p.code)));
}

export interface ProductsViewProps {
  admin: boolean; all: readonly ProductInfo[]; custom: readonly CustomSub[]; ls: ProductsListState; cols: Record<string, boolean>; availOf: (code: string) => boolean; holders: (p: ProductInfo) => number; tsz: string; syncAt: string;
  onCat(c: ProductCat): void; /** a press on a stat card (TB-31) */ onStat?(k: string): void; onSub(s: string): void; onField(v: string): void; onQuery(v: string): void; onClearQuery(): void; onFilters(): void; onCols(): void; onPage(v: PgTarget): void; onRpp(n: number): void; onClear(): void;
  onAvail(p: ProductInfo): void; onManageSubs(): void;
  /** the codes ticked (an Administrator) and what to do with them */ sel: ReadonlySet<string>; onSel(code: string, on: boolean): void; onSelPage(codes: readonly string[], on: boolean): void; onSelAvail(on: boolean): void; onSelClear(): void; onSort(k: string): void;
}
export function ProductsView(p: ProductsViewProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, ts = tableSize(p.tsz), size = 'md', s = p.ls, cat = s.cat, R = useRowSummary(), { rs } = R;   // the Row summary (RSM-07): the Action column moves to the panel
  const crumbs: [string, string][] = [['#/home', t('nav.home')]];
  if (p.admin) crumbs.push(['#/rules', t('nav.rules')]);
  crumbs.push(['#/catalog', t('nav.catalog')]);
  const inCat = p.all.filter((x) => x.category === cat), nOn = inCat.filter((x) => p.availOf(x.code)).length, nNm = inCat.filter((x) => isUnmapped(x, p.custom)).length;
  const pc = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
  const stats: StatItem[] = [{ k: 'all', on: false, intent: 'brand', n: inCat.length, label: t('pd.cat.' + cat), pct: pc(inCat.length, p.all.length) }, { k: 'on', on: s.f.avail === 'on', intent: 'success', n: nOn, label: t('rl.c.on'), pct: pc(nOn, inCat.length) },
    { k: 'off', on: s.f.avail === 'off', intent: 'neutral', n: inCat.length - nOn, label: t('pd.stat.off'), pct: pc(inCat.length - nOn, inCat.length) }, { k: 'nm', on: s.sub === NOT_MAPPED, intent: 'warning', n: nNm, label: t('pd.notMapped'), pct: pc(nNm, inCat.length) }];   // TB-31: a stat card above the table is a filter
  const spec = LIST_COLS[cat], isDate = (k: string) => spec.find((c) => c.k === k)?.kind === 'date';
  const subLbl = (x: ProductInfo) => subLabel(x.category, x.sub, p.custom, lang, t);
  const sortVal = (x: ProductInfo, k: string): string | number | null => {
    if (k === 'name') return lang === 'id' ? x.id : x.en; if (k === 'sub') return subLbl(x); if (k === 'issuer') return ISSUERS[x.issuer] ?? x.issuer; if (k === 'risk') return x.risk;
    if (k === 'avail') return p.availOf(x.code) ? 1 : 0; if (k === 'customers') return p.holders(x); if (k === 'ratetxt') return Number(x.m.rateMonth ?? x.m.rateYear ?? 0);
    const v = x.m[k]; return v == null ? null : isDate(k) || typeof v === 'string' ? String(v) : Number(v);
  };
  const list = sortBy(filterProducts(p.all, s, p.custom, p.availOf, lang), s.sort, sortVal, lang), pg = pageOf(list, s.page, s.rpp);
  const codes = pg.rows.map((x) => x.code), nSel = p.admin ? codes.filter((c) => p.sel.has(c)).length : 0, allOn = nSel > 0 && nSel === codes.length, allRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (allRef.current) allRef.current.indeterminate = nSel > 0 && !allOn; }, [nSel, allOn]);
  const fields: [string, string][] = [['name', t('pd.col.name')], ['code', t('pd.col.code')], ['issuer', t('pd.col.issuer')]];
  const vis = (k: string) => p.cols[k] !== false;

  const tb = (
    <div className="tb" {...R.tb}>
      {p.admin && p.sel.size ? <div className="bulk" role="region"><span>{fill(t('ost.selected'), { n: p.sel.size })}</span><span className="sp"></span>
        <Button label={t('pd.sel.on')} icon="check_circle_outline" type="transparent" size={size} onClick={() => p.onSelAvail(true)} />
        <Button label={t('pd.sel.off')} icon="block" type="transparent" intent="neutral" size={size} onClick={() => p.onSelAvail(false)} />
        <Button icon="close" type="transparent" intent="neutral" size={size} aria={t('tbl.clear')} onClick={p.onSelClear} /></div> : null}
      <SearchBar fields={fields} size={size} fv={s.qf} q={s.q} id="pq" onField={p.onField} onQuery={p.onQuery} onClear={p.onClearQuery} />
      <Button label={R.cmp ? '' : t('tbl.adv')} aria={R.cmp ? t('tbl.adv') : undefined} count={productsFc(s)} icon="filter_list" type="outlined" intent="neutral" size={size} onClick={p.onFilters} />
      <span className="sp"></span>
      {p.admin ? <Button label={R.cmp ? '' : t('pd.subs.manage')} aria={R.cmp ? t('pd.subs.manage') : undefined} icon="tune" type="outlined" intent="neutral" size={size} onClick={p.onManageSubs} /> : null}
      <Button icon="view_column" type="outlined" intent="neutral" size={size} aria={t('tbl.colsT')} onClick={p.onCols} />
    </div>);
  // the count of a tab is the number of products that pass the filters in use (search and Advanced filter; the sub class belongs to the open tab only); a tab with none has no count (rule PD-15)
  const tabN = (c: ProductCat) => filterProducts(p.all, { ...s, cat: c, sub: c === cat ? s.sub : '' }, p.custom, p.availOf, lang).length;
  const tabs = <div className="srtabs"><Tabs items={PRODUCT_CATS.map((c): TabItem => { const n = tabN(c); return n ? [c, t('pd.cat.' + c), n] : [c, t('pd.cat.' + c)]; })} active={cat} size="md" onChange={(v) => p.onCat(v as ProductCat)} /></div>;
  const chips = (
    <div className="rw" role="group" aria-label={t('pd.col.sub')}>
      <Chip label={t('pd.sub.all')} selected={!s.sub} onClick={() => p.onSub('')} />
      {knownSubs(cat, p.custom).map((k) => <Chip key={k} label={subLabel(cat, k, p.custom, lang, t)} selected={s.sub === k} onClick={() => p.onSub(k)} />)}
      <Chip label={t('pd.notMapped')} selected={s.sub === NOT_MAPPED} onClick={() => p.onSub(NOT_MAPPED)} />
    </div>);
  const risk = (x: ProductInfo): ReactNode => x.risk ? <Badge label={t('risk.' + riskKeyOf(x.risk))} {...badgeProps('risk', riskKeyOf(x.risk))} /> : '—';
  const availCell = (x: ProductInfo, cls: string) => { const on = p.availOf(x.code); return <td className={cls || undefined} style={p.admin ? AW : undefined}>{p.admin ? <Switch id={'pa-' + x.code} label={t(on ? 'rl.c.on' : 'rl.c.off')} hideLabel checked={on} onChange={() => p.onAvail(x)} /> : <Badge label={t(on ? 'rl.c.on' : 'rl.c.off')} {...badgeProps('availability', on ? 'on' : 'off')} />}</td>; };
  const numCls = (k: string) => { const kd = spec.find((c) => c.k === k)?.kind; return kd === 'text' || kd === 'ratetxt' || kd === 'date' ? '' : 'num'; };
  const row = (x: ProductInfo) => {
    const nm = isUnmapped(x, p.custom);
    return (
      <tr key={x.code} {...R.tr(x.code)}>
        {p.admin ? <td className="ck"><input type="checkbox" data-id={x.code} checked={p.sel.has(x.code)} aria-label={x.code} onChange={(e) => p.onSel(x.code, e.target.checked)} /></td> : null}
        <td className="fl f2" style={p.admin ? PW : undefined}><span className="tcl"><ProductLogo size="sm" name={ISSUERS[x.issuer] ?? x.issuer} src={productLogo(x.code, x.issuer)} /><span><span className="fw6"><ProductName code={x.code} label={midText(lang === 'id' ? x.id : x.en)} /></span><div className="mut">{x.code}</div></span></span></td>
        {vis('sub') ? <td>{nm ? <Badge label={t('pd.notMapped')} {...badgeProps('fixed', 'pd.notMapped')} /> : <Chip label={subLbl(x)} />}</td> : null}
        {vis('issuer') ? <td style={{ whiteSpace: 'normal', minWidth: '160px', overflowWrap: 'anywhere' }}>{ISSUERS[x.issuer] ?? x.issuer}</td> : null}
        {vis('risk') ? <td>{risk(x)}</td> : null}
        {!p.admin && vis('avail') ? availCell(x, '') : null}
        {spec.map((c) => (vis(c.k) ? <td key={c.k} className={numCls(c.k) + (c.kind === 'pcts' ? ' ' + trendCls(x.m[c.k]) : '')}>{fmtVal(x, c.k, c.kind, lang, t)}</td> : null))}
        {vis('customers') ? <td className="num">{p.holders(x)}</td> : null}
        {p.admin && vis('avail') ? availCell(x, 'fr fa') : null}
        {rs ? null : <td className="fr" style={p.admin ? AC : undefined}><div className="acts"><LinkButton label={t('tbl.view')} href={'#/catalog/' + x.code} type="transparent" size={ts} /></div></td>}
      </tr>);
  };
  const th = (k: string, label: string, cls = '') => sortTh(label, k, s.sort, p.onSort, cls);
  const body = list.length
    ? <>
        <div className={`tw t-${ts}`}>
          <table id="ktbl-products" className={p.admin ? 'dtbl' : 'dtbl nosel'} style={{ minWidth: 1080, ...(p.admin ? { '--frozen-r': (rs ? 0 : AC.width) + 'px' } as React.CSSProperties : {}) }}>
            <thead><tr>
              {p.admin ? <th className="ck"><input ref={allRef} type="checkbox" aria-label={t('pd.sel.all')} checked={allOn} onChange={(e) => p.onSelPage(codes, e.target.checked)} /></th> : null}
              {sortTh(t('pd.col.name'), 'name', s.sort, p.onSort, 'fl f2', p.admin ? PW : undefined)}
              {vis('sub') ? th('sub', t('pd.col.sub')) : null}{vis('issuer') ? th('issuer', t('pd.col.issuer')) : null}{vis('risk') ? th('risk', t('pd.col.risk')) : null}{!p.admin && vis('avail') ? th('avail', t('pd.col.avail')) : null}
              {spec.map((c) => (vis(c.k) ? th(c.k, t('pd.col.' + c.k), numCls(c.k)) : null))}
              {vis('customers') ? th('customers', t('pd.col.customers'), 'num') : null}
              {p.admin && vis('avail') ? sortTh(t('pd.col.avail'), 'avail', s.sort, p.onSort, 'fr fa', AW) : null}
              {rs ? null : <th className="fr" style={p.admin ? AC : undefined}><span className="sr-only">{t('tbl.action')}</span></th>}
            </tr></thead>
            <tbody>{pg.rows.map(row)}</tbody>
          </table>
        </div>
        <Pagination total={list.length} start={pg.start} shown={pg.rows.length} pages={pg.pages} page={pg.page} rpp={s.rpp} size={size} onPage={p.onPage} onRpp={p.onRpp} />
      </>
    : <><EmptyState size="lg" icon="search_off" title={s.q.trim() ? fill(t('ost.noResT'), { q: s.q.trim() }) : t('pd.noneT')} desc={s.q.trim() ? t('ost.noResD') : t('ost.noFilD')} /><div style={{ textAlign: 'center' }}><Button label={t('tbl.clearF')} type="outlined" intent="neutral" size={size} onClick={p.onClear} /></div></>;
  /** The Row summary of a product (RSM-07): the columns of the table and the action of the row. */
  const picked = rs ? list.find((x) => x.code === R.pick) : undefined;
  const panel = picked ? (
    <RowSummaryPanel reveal title={t('rsm.title')} closeLabel={t('rsm.close')} onClose={R.close} name={<ProductName code={picked.code} label={lang === 'id' ? picked.id : picked.en} />} sub={picked.code}
      badges={<>{risk(picked)}<Badge label={t(p.availOf(picked.code) ? 'rl.c.on' : 'rl.c.off')} {...badgeProps('availability', p.availOf(picked.code) ? 'on' : 'off')} /></>}
      items={[[t('pd.col.sub'), isUnmapped(picked, p.custom) ? t('pd.notMapped') : subLbl(picked)], [t('pd.col.issuer'), ISSUERS[picked.issuer] ?? picked.issuer], [t('pd.col.risk'), risk(picked)],
        ...spec.map((c): [string, ReactNode] => [t('pd.col.' + c.k), fmtVal(picked, c.k, c.kind, lang, t)]), [t('pd.col.customers'), String(p.holders(picked))], [t('pd.col.avail'), t(p.availOf(picked.code) ? 'rl.c.on' : 'rl.c.off')]]}
      actions={<LinkButton label={t('tbl.view')} href={'#/catalog/' + picked.code} size={size} cls="full" />} />) : null;
  return <>
    <PageHeader crumbs={crumbs} title={t('nav.catalog')} sub={fill(t('pd.sub'), { d: dfmt(p.syncAt, lang) })} />
    <StatCards items={stats} onStat={p.onStat} />
    <RowSummaryLayout on={rs} panel={panel}>{tb}<div className="sec">{tabs}{chips}</div>{body}</RowSummaryLayout>
    <Disclaimers items={[t('pd.note')]} />   {/* rule DC-01 */}
  </>;
}
void isMapped;
