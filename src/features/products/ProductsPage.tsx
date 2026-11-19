// The `catalog` route, the list: Products & rates for every role (rule PD-01). Only an Administrator switches the availability (one product, or a whole sub class or category at once, PD-10); nobody edits a rate or a fee (PD-02).
import { useRemembered } from '../../lib/listMemory';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { COMMON_COLS, LIST_COLS } from '../../domain/products/columns.ts';
import { DIRECTORY, type ProductInfo } from '../../domain/products/directory.ts';
import { holdersFor } from '../../domain/products/holders.ts';
import { canChangeAvail } from '../../domain/products/state.ts';
import { pgTarget, type PgTarget } from '../../domain/nav';
import { pageOf } from '../../domain/opportunities';
import { can } from '../../domain/roles/access.ts';
import { fill } from '../../i18n/fill.ts';
import { loadCols, saveCols } from '../../lib/colPrefs';
import { TODAY } from '../../domain/time.ts';
import { useScenarioOptional } from '../../scenarios/ScenarioProvider';
import { useLogOptional } from '../log/LogProvider';
import { ColumnsDrawer } from '../shared/ColumnsDrawer';
import { ProductsFilterDrawer, SubsDrawer } from './ProductsDrawers';
import { filterProducts, NOT_MAPPED, PRODUCT_FILTERS0, PRODUCTS_LIST0, ProductsView, type ProductsListState } from './ProductsView';
import { useProductState } from './useProductState';
import { toggleSort } from './sort';
import { type ProductCat } from '../../domain/products/taxonomy.ts';

const COLS0: Record<string, boolean> = Object.fromEntries([...COMMON_COLS, ...new Set(Object.values(LIST_COLS).flatMap((l) => l.map((c) => c.k)))].map((k) => [k, true]));

export function ProductsPage() {
  const { prefs, t } = usePrefs(), { role, sess } = useSession(), sc = useScenarioOptional(), { toast } = useToast(), log = useLogOptional(), ps = useProductState();
  const actdeny = !!sc?.isOn('catalog', 'actdeny'), noteam = !!sc?.isOn('catalog', 'noteam'), admin = canChangeAvail(role);
  const [ls, setLs] = useRemembered<ProductsListState>('products', () => PRODUCTS_LIST0),   // LS-01: back from a product returns to the same tab (Stocks), sub class, search and page
     [cols, setCols] = useState(() => loadCols('products', COLS0)), [drawer, setDrawer] = useState<null | 'cols' | 'filt' | 'subs'>(null), [sel, setSel] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => { saveCols('products', cols); }, [cols]);
  const customers = ps.data.seed.CUS, lang = prefs.lang;
  const opps = ps.data.seed.OPPS, reqs = ps.data.exec.reqs, ctx = useMemo(() => ({ opps, reqs }), [opps, reqs]);   // DA-02: the holders are the portfolios of the customers
  const holders = useCallback((p: ProductInfo) => holdersFor(p, customers, role, sess?.name ?? null, { noteam }, ctx).scoped, [customers, role, sess, noteam, ctx]);
  const guard = useCallback(() => { if (!can(role, 'adm.rules', { actdeny })) { log?.denied('adm.rules'); toast(t('perm.action')); return false; } return true; }, [role, actdeny, log, toast, t]);
  const nameOf = (p: ProductInfo) => (lang === 'id' ? p.id : p.en);

  const onAvail = (p: ProductInfo) => {
    if (!guard()) return;
    const on = !ps.availOf(p.code); ps.setAvail([p.code], on);
    log?.write({ cat: 'cfg', a: 'avail', o: { t: 'cfg', id: 'catalog' }, m: { c: p.code, on } });
    toast(fill(t(on ? 'rl.c.onT' : 'rl.c.offT'), { p: nameOf(p) }));
  };
  const onSelAvail = (on: boolean) => {
    if (!guard()) return;
    const codes = [...sel].filter((c) => ps.availOf(c) !== on); setSel(new Set());
    if (!codes.length) { toast(fill(t(on ? 'pd.bulk.doneOn' : 'pd.bulk.doneOff'), { n: 0 })); return; }
    ps.setAvail(codes, on); log?.write({ cat: 'cfg', a: 'availbulk', o: { t: 'cfg', id: 'catalog' }, m: { n: codes.length, on, c: ls.cat } });
    toast(fill(t(on ? 'pd.bulk.doneOn' : 'pd.bulk.doneOff'), { n: codes.length }));
  };
  const onAddSub = (en: string, id: string) => { if (!guard()) return 'empty' as const; const e = ps.addSub(ls.cat, en, id); if (!e) { log?.write({ cat: 'cfg', a: 'subadd', o: { t: 'cfg', id: 'catalog' }, m: { c: ls.cat, s: en.trim() } }); toast(t('pd.subs.added')); } return e; };
  const list = useMemo(() => filterProducts(DIRECTORY, ls, ps.custom, ps.availOf, lang), [ls, ps.custom, ps.availOf, lang]);

  return (
    <>
      <ProductsView admin={admin} all={DIRECTORY} custom={ps.custom} ls={ls} cols={cols} availOf={ps.availOf} holders={holders} tsz={prefs.table} syncAt={TODAY}
        onStat={(k) => setLs((s) => (k === 'all' ? { ...s, sub: '', f: { ...s.f, avail: '' }, page: 1 } : k === 'nm' ? { ...s, sub: s.sub === NOT_MAPPED ? '' : NOT_MAPPED, page: 1 } : { ...s, f: { ...s.f, avail: s.f.avail === k ? '' : k }, page: 1 }))}
        onCat={(c: ProductCat) => { setSel(new Set()); setLs((s) => ({ ...s, cat: c, sub: '', page: 1, sort: null, f: { ...s.f, issuer: '' } })); }} onSub={(v) => setLs((s) => ({ ...s, sub: v, page: 1 }))}
        onField={(v) => setLs((s) => ({ ...s, qf: v, page: 1 }))} onQuery={(v) => setLs((s) => ({ ...s, q: v, page: 1 }))} onClearQuery={() => setLs((s) => ({ ...s, q: '', page: 1 }))}
        onFilters={() => setDrawer('filt')} onCols={() => setDrawer('cols')} onPage={(v: PgTarget) => setLs((s) => ({ ...s, page: pgTarget(v, s.page, pageOf(list, s.page, s.rpp).pages) }))}
        onRpp={(n) => setLs((s) => ({ ...s, rpp: n, page: 1 }))} onClear={() => setLs((s) => ({ ...s, q: '', sub: '', f: PRODUCT_FILTERS0, page: 1 }))}
        sel={sel} onSel={(c, on) => setSel((s) => { const n = new Set(s); if (on) n.add(c); else n.delete(c); return n; })} onSelPage={(cs, on) => setSel((s) => { const n = new Set(s); cs.forEach((c) => (on ? n.add(c) : n.delete(c))); return n; })} onSelAvail={onSelAvail} onSelClear={() => setSel(new Set())} onSort={(k) => setLs((s) => ({ ...s, sort: toggleSort(s.sort, k), page: 1 }))}
        onAvail={onAvail} onManageSubs={() => setDrawer('subs')} />
      {drawer === 'cols' ? <ColumnsDrawer first={t('pd.col.name')} last={t('tbl.action')} cols={[...COMMON_COLS, ...LIST_COLS[ls.cat].map((c) => c.k)].map((k) => ({ k, label: t('pd.col.' + k) }))} state={cols}
        onToggle={(k, on) => setCols((c) => ({ ...c, [k]: on }))} onReset={() => setCols(COLS0)} onClose={() => setDrawer(null)} /> : null}
      {drawer === 'filt' ? <ProductsFilterDrawer f={ls.f} all={DIRECTORY} cat={ls.cat} onFilter={(k, v) => setLs((s) => ({ ...s, f: { ...s.f, [k]: v }, page: 1 }))} onReset={() => setLs((s) => ({ ...s, f: PRODUCT_FILTERS0, page: 1 }))} onClose={() => setDrawer(null)} /> : null}
      {drawer === 'subs' && admin ? <SubsDrawer cat={ls.cat} custom={ps.custom} all={DIRECTORY} onAdd={onAddSub} onClose={() => setDrawer(null)} /> : null}
    </>);
}
export const ProductsRoute = () => <ProductsPage />;
