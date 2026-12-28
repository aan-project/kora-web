// Products & rates, the detail (rules PD-05, PD-06, PD-08, PD-16): a full page in three columns like Customer 360: Key information on the left; the head, the segmented tabs and their content in the middle; Availability, Documents and Disclaimers on the right.
// Presentational. Rates and fees are read-only (PD-02); every role may download a document (the page writes the activity log); the holders follow the scope of the role (an Administrator sees only the numbers).
import { DotText } from '../../design-system/components/DotText';
import { showsSince } from '../../domain/products/portfolio.ts';
import { trendCls } from '../../domain/widgets';
import { riskKeyOf } from '../../domain/risk/scale.ts';
import { useMemo, useRef, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card, Disclaimers, GroupTitle, PlainSection } from '../../design-system/components/Card';
import { DetailItem, DetailList } from '../../design-system/components/DetailList';
import { Chip } from '../../design-system/components/Chip';
import { SegBadge } from '../../design-system/components/DomainBadges';
import { Icon } from '../../design-system/components/Icon';
import { Tabs, type TabItem } from '../../design-system/components/Tabs';
import { SearchBar, Switch } from '../../design-system/components/Controls';
import { DetailLayout, DetailSummary } from '../../design-system/components/DetailLayout';
import { IconTile } from '../../design-system/components/Hints';
import { toOverlay } from '../../design-system/components/overlayHost';
import { useActionMenu } from '../../design-system/components/popoverHost';
import { Pagination } from '../../design-system/components/Pagination';
import { DateField } from '../../design-system/components/Pickers';
import { ProductLogo } from '../../design-system/components/ProductLogo';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { EmptyState } from '../../design-system/components/States';
import { KPI } from '../../design-system/components/Widgets';
import { ApexChart } from '../../design-system/adapters/ApexChart';
import type { ChartCtor } from '../../design-system/adapters/chartTypes.ts';
import { badgeProps } from '../../domain/badgeIcons';
import { KEY_INFO } from '../../domain/products/columns.ts';
import { candles, composition, DOCS_OF, docOptions, ISSUERS, isUnmapped, PERIODS, priceSeries, returnRows, slicePeriod, sliceRange, tenorRates, yieldCurve, retOf, type DocKind, type Period, type ProductInfo } from '../../domain/products/directory.ts';
import type { Holders } from '../../domain/products/holders.ts';
import { subLabel, type CustomSub } from '../../domain/products/taxonomy.ts';
import { pageOf } from '../../domain/opportunities';
import type { PgTarget } from '../../domain/nav';
import { dAdd, TODAY } from '../../domain/data/dates.ts';
import { fill } from '../../i18n/fill.ts';
import { cv } from '../../lib/cssVar.ts';
import { dfmt } from '../../lib/dateFormat';
import { Table } from '../home/HomeCards';
import { CustomerName, UserName } from '../shared/UserName';
import { candleOptions, lineOptions, returnOptions, returnSplineOptions, stackOptions, tenorOptions } from './charts';
import { fmtVal, money, moneyCompact, num } from './format';
import { productLogo } from './issuerLogo';
import { sortBy, sortTh, toggleSort, type Sort } from './sort';
import { Alert } from '../../design-system/components/Alert';

/** The attributes of a product that are not familiar: their label gets an info icon (rule DL-05). */
const PD_HINT: Readonly<Record<string, string>> = {
  nav: 'dl.h.nav', aum: 'dl.h.fundAum', benchmark: 'dl.h.benchmark', custodian: 'dl.h.custodian', settle: 'dl.h.settle', cutoff: 'dl.h.cutoff', yieldP: 'dl.h.yield',
  spread: 'dl.h.spread', mcap: 'dl.h.mcap', lot: 'dl.h.lot', pe: 'dl.h.pe', div: 'dl.h.div', waitD: 'dl.h.wait',
};

export interface HolderListState { q: string; page: number; rpp: number }
export interface ProductDetailProps {
  p: ProductInfo; admin: boolean; on: boolean; custom: readonly CustomSub[]; period: Period; holders: Holders; hl: HolderListState; chartLib?: ChartCtor;
  onPeriod(v: Period): void; /** download; `sel` is the period or version picked in the menu of the download button */ onDoc(kind: DocKind, sel?: string): void; onAvail(): void; onHQuery(v: string): void; onHPage(v: PgTarget): void; onHRpp(n: number): void; onBack(): void;
}
const TREND: Readonly<Record<string, { name: string; last: (p: ProductInfo) => number | null }>> = {
  mf: { name: 'nav', last: (p) => Number(p.m.nav) }, stock: { name: 'price', last: (p) => Number(p.m.price) }, gold: { name: 'price', last: (p) => Number(p.m.price) }, fx: { name: 'rate', last: (p) => Number(p.m.bid) },
};

export function ProductDetailView(a: ProductDetailProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { p } = a, cat = p.category, [so, setSo] = useState<Record<string, Sort | null>>({}), S = (k: string) => so[k] ?? null, on = (tb: string) => (k: string) => setSo((x) => ({ ...x, [tb]: toggleSort(x[tb] ?? null, k) })),
    H_ = (tb: string, label: string, k: string, cls = '') => sortTh(label, k, S(tb), on(tb), cls), nm = lang === 'id' ? p.id : p.en, iss = ISSUERS[p.issuer] ?? p.issuer;
  const crumbs: [string, string][] = [['#/home', t('nav.home')]]; if (a.admin) crumbs.push(['#/rules', t('nav.rules')]);
  crumbs.push(['#/catalog', t('nav.catalog')], ['#/catalog/' + p.code, nm]);
  const trend = TREND[cat], series = useMemo(() => (trend ? priceSeries(p, trend.last(p) ?? 100) : []), [p, trend]);
  const [rng, setRng] = useState<{ from: string; to: string } | null>(null), [rk, setRk] = useState(0);   // rule PD-13: a chosen date range replaces the period until a period is chosen again
  const shown = useMemo(() => (rng ? sliceRange(series, rng.from, rng.to) : slicePeriod(series, a.period)), [series, a.period, rng]);
  const nm0 = isUnmapped(p, a.custom);
  const avail = a.admin ? <Switch id="pd-avail" label={t(a.on ? 'rl.c.on' : 'rl.c.off')} checked={a.on} onChange={a.onAvail} /> : <Badge label={t(a.on ? 'rl.c.on' : 'rl.c.off')} {...badgeProps('availability', a.on ? 'on' : 'off')} />;
  const [kt, setKt] = useState('product'), [pt, setPt] = useState<'area' | 'candle'>('area'), [rt, setRt] = useState<'bar' | 'spline'>('bar');   // rule PD-14: the chart variant of the price (stock) and of the return by period
  const [menu, setMenu] = useState<{ k: DocKind; top: number; right: number } | null>(null), [tab, setTab] = useState('overview');   // rule PD-16: the tabs of the middle column
  const head = (
    <DetailSummary key="head" label={nm} testid="pd-head" avatar={<ProductLogo size="lg" name={iss} src={productLogo(p.code, p.issuer)} />}
      kicker={p.code + ' · ' + iss} title={nm}
      badges={<><Chip label={t('pd.cat.' + cat)} />{nm0 ? <Badge label={t('pd.notMapped')} {...badgeProps('fixed', 'pd.notMapped')} /> : <Chip label={subLabel(cat, p.sub, a.custom, lang, t)} />}{p.risk ? <Badge label={t('risk.' + riskKeyOf(p.risk))} {...badgeProps('risk', riskKeyOf(p.risk))} /> : null}</>}
      next={<div className="odnx none"><Icon name="info" /><span className="mut">{fill(t('pd.det.sync'), { d: dfmt(TODAY, lang), s: t('pd.src.' + (SOURCE[cat])) })}</span></div>} />);   {/* the head is the summary card of the entity, as in the Signal rule detail (PD-12); the sync line is its footer */}

  /* ---- left column ---- */
  const ov: React.ReactNode[] = [], perf: React.ReactNode[] = [], cmp: React.ReactNode[] = [], hol: React.ReactNode[] = [];   // the content of the tabs Overview, Performance, Composition and Holders (rule PD-16)
  const period = (
    <div className="rw">
      <SegmentedControl id="pd-period" items={PERIODS.map((k) => [k, k === 'ALL' ? t('pd.per.all') : k] as [string, string])} val={rng ? '' : a.period} aria={t('pd.per.t')} onChange={(v) => { setRng(null); setRk((n) => n + 1); a.onPeriod(v as Period); }} />
      <span className="sp"></span>
      <DateField key={rk} id="pd-range" mode="range" end up ph={t('pd.per.range')} from={rng?.from} to={rng?.to} onChange={(f, to) => { if (f && to) setRng({ from: f, to }); }} />
    </div>);
  if (trend) {
    const hi = Math.max(...shown.map((x) => x.v)), lo = Math.min(...shown.map((x) => x.v)), last = shown[shown.length - 1]?.v ?? 0, r = retOf(shown, 3650);
    const cd = (cat === 'stock' || cat === 'gold') && pt === 'candle', ptSwitch = cat === 'stock' || cat === 'gold' ? <SegmentedControl size="sm" id="pd-ptype" items={[['area', '', 'area_chart', t('pd.ct.area')], ['candle', '', 'candlestick_chart', t('pd.ct.candle')]]} val={pt} aria={t('pd.ct.t')} onChange={(v) => setPt(v as 'area' | 'candle')} /> : undefined;
    ov.push(<Card key="trend" title={t('pd.ch.' + trend.name)} actions={ptSwitch} body={<>
      {trend.name === 'nav' ? null : <p className="mut">{t('pd.ch.' + trend.name + 'D')}</p>}
      <div className="kpis k4">
        <KPI icon="payments" slot="kpiCard" animate={false} label={fill(t('pd.k.last'), { d: dfmt(TODAY, lang).slice(0, 6) })} n={num(last, 2, lang)} intent="neutral" />
        <KPI icon="trending_up" slot="kpiCard" animate={false} label={t('pd.k.ret')} n={r == null ? '—' : <span className={trendCls(r)}>{(r > 0 ? '+' : '') + num(r, 2, lang) + '%'}</span>} intent={r != null && r < 0 ? 'danger' : 'success'} />
        <KPI icon="arrow_upward" slot="kpiCard" animate={false} label={t('pd.k.hi')} n={num(hi, 2, lang)} intent="neutral" />
        <KPI icon="arrow_downward" slot="kpiCard" animate={false} label={t('pd.k.lo')} n={num(lo, 2, lang)} intent="neutral" />
      </div>
      <ApexChart id="pd-nav" minHeight={cd ? 320 : 280} lib={a.chartLib} dataKey={p.code + a.period + (rng ? rng.from + rng.to : '') + lang + (cd ? 'c' : 'a')} build={(b) => (cd ? candleOptions(b, cv, candles(p, shown), [t('pd.ch.' + trend.name), t('pd.ch.vol')], lang) : lineOptions(b, cv, shown, t('pd.ch.' + trend.name), lang))} />
      {period}
    </>} />);
    perf.push(<Card key="ret" title={t('pd.ch.ret')} actions={<SegmentedControl size="sm" id="pd-rtype" items={[['bar', '', 'bar_chart', t('pd.ct.bar')], ['spline', '', 'area_chart', t('pd.ct.spline')]]} val={rt} aria={t('pd.ct.t')} onChange={(v) => setRt(v as 'bar' | 'spline')} />} body={<><p className="mut">{t('pd.ch.retD')}</p>
      <ApexChart id="pd-ret" minHeight={260} lib={a.chartLib} dataKey={p.code + lang + rt} build={(b) => (rt === 'spline' ? returnSplineOptions : returnOptions)(b, cv, returnRows(p, series), [t('pd.ch.fund'), t('pd.ch.bench')])} /></>} />);
  }
  if (cat === 'mf') {
    const c = composition(p), L = (k: string) => t('pd.cmp.' + k);
    cmp.push(<Card key="comp" title={t('pd.ch.comp')} flush body={<>
      <div className="pc2">
        <div><span className="fw6">{t('pd.ch.byAsset')}</span><ApexChart id="pd-comp-a" minHeight={140} lib={a.chartLib} dataKey={p.code + lang} build={(b) => stackOptions(b, cv, c.a, L, true)} /></div>
        <div><span className="fw6">{t(p.sub === 'equity' || p.sub === 'sharia' ? 'pd.ch.bySector' : 'pd.ch.byMat')}</span><ApexChart id="pd-comp-b" minHeight={140} lib={a.chartLib} dataKey={p.code + lang} build={(b) => stackOptions(b, cv, c.b, L)} /></div></div>
      <div className="pdtop"><GroupTitle text={t('pd.ch.top')} />
        <Table minW={480} head={<>{H_('top', t('pd.th.holding'), 'name', 'fl')}{H_('top', t('pd.th.type'), 'type')}{H_('top', t('pd.th.weight'), 'w', 'num')}</>} rows={sortBy(c.top, S('top'), (r, k) => (k === 'w' ? r.w : k === 'type' ? L(r.type) : r.name), lang).map((x) => <tr key={x.name}><td className="fl">{x.name}</td><td>{L(x.type)}</td><td className="num">{num(x.w, 2, lang)}%</td></tr>)} /></div>
      <p className="mut pcf">{fill(t('pd.ch.compD'), { d: dfmt(dAdd(-3), lang) })}</p>
    </>} />);
  }
  if (cat === 'bond' || cat === 'td') {
    const rows = cat === 'td' ? tenorRates(p) : yieldCurve(p);
    ov.push(<Card key="tenor" title={t(cat === 'td' ? 'pd.ch.tdRate' : 'pd.ch.yield')} body={<><p className="mut">{t(cat === 'td' ? 'pd.ch.tdRateD' : 'pd.ch.yieldD')}</p>
      <ApexChart id="pd-tenor" minHeight={240} lib={a.chartLib} dataKey={p.code + lang} build={(b) => tenorOptions(b, cv, rows, t(cat === 'td' ? 'pd.col.rate' : 'pd.col.yieldP'))} />
      <Table minW={400} head={<>{H_('tenor', t('pd.th.tenor'), 'k', 'fl')}{H_('tenor', t('pd.col.rate'), 'rate', 'num')}</>} rows={sortBy(rows, S('tenor'), (r, k) => (k === 'rate' ? r.rate : rows.indexOf(r)), lang).map((x) => <tr key={x.k}><td className="fl">{x.k}</td><td className="num">{num(x.rate, 2, lang)}%</td></tr>)} /></>} />);
  }
  if (cat === 'bond') {
    const cpn = Number(p.m.coupon), min = Number(p.m.minBuy);
    ov.push(<Card key="cpn" title={t('pd.ch.cpn')} body={<><p className="mut">{fill(t('pd.ch.cpnD'), { c: num(cpn, 2, lang), f: t('pd.v.freq.' + String(p.m.freq)) })}</p>
      <Table minW={480} head={<>{H_('cpn', t('pd.th.date'), 'i', 'fl')}{H_('cpn', t('pd.th.coupon'), 'amt', 'num')}</>} rows={sortBy([1, 2, 3, 4], S('cpn'), (i) => i, lang).map((i) => <tr key={i}><td className="fl">{dfmt(dAdd(30 * i), lang)}</td><td className="num">{money(Math.round(min * cpn / 100 / 12), lang)}</td></tr>)} /></>} />);
  }
  if (cat === 'casa') ov.push(<Card key="tiers" title={t('pd.ch.tiers')} body={<Table minW={480} head={<>{H_('tier', t('pd.th.balance'), 'b', 'fl')}{H_('tier', t('pd.col.rate'), 'r', 'num')}</>} rows={sortBy([[0, 1], [50e6, 1.25], [500e6, 1.5]] as [number, number][], S('tier'), (r) => r[0], lang).map(([b, m]) => <tr key={String(b)}><td className="fl">{'≥ ' + moneyCompact(b!, lang)}</td><td className="num">{num(Number(p.m.rate) * m!, 2, lang)}%</td></tr>)} />} />);
  if (cat === 'bancas') {
    const prem = Number(p.m.premiumFrom);
    ov.push(<Card key="ben" title={t('pd.ch.ben')} body={<><Alert intent="info" role="status" text={t('pd.ch.benD')} />
      <Table minW={480} head={<>{H_('ben', t('pd.th.age'), 'a', 'fl')}{H_('ben', t('pd.col.premiumFrom'), 'p', 'num')}{H_('ben', t('pd.col.benefitMax'), 'm', 'num')}</>}
        rows={sortBy([[18, 1], [35, 1.4], [50, 2.1]] as [number, number][], S('ben'), (r, k) => (k === 'p' ? r[1] : r[0]), lang).map(([age, m]) => <tr key={age}><td className="fl">{age + '–' + (age! + 14)}</td><td className="num">{money(Math.round(prem * m!), lang)}</td><td className="num">{moneyCompact(Number(p.m.benefitMax), lang)}</td></tr>)} /></>} />);
  }
  if (cat === 'credit') ov.push(<Card key="fee" title={t('pd.ch.fees')} body={<Table minW={480} head={<><th className="fl">{t('pd.th.item')}</th><th className="num">{t('pd.th.value')}</th></>}
    rows={[['feeAnnual', 'money'], ['ratetxt', 'ratetxt'], ['fee', 'pct'], ['limit', 'moneyc']].map(([k, kd]) => <tr key={k}><td className="fl">{t('pd.col.' + k)}</td><td className="num">{fmtVal(p, k!, kd as never, lang, t)}</td></tr>)} />} />);

  /* ---- holders ---- */
  const H = a.holders, hq = a.hl.q.trim().toLowerCase(), hrows = sortBy(H.rows.filter((h) => !hq || h.name.toLowerCase().includes(hq) || h.cid.toLowerCase().includes(hq)), S('h'), (h, k) => (k === 'units' ? h.units : k === 'value' ? h.value : k === 'since' ? h.since : k === 'seg' ? h.seg : k === 'rm' ? h.rm : h.name), lang), hp = pageOf(hrows, a.hl.page, a.hl.rpp);
  hol.push(<PlainSection key="holders" title={t('pd.h.t')} body={<>   {/* DT-20: the search row, the table and the pagination are three blocks, not one card */}
    <p className="mut"><DotText>{H.names ? fill(t('pd.h.scope'), { n: H.scoped, v: moneyCompact(H.scopedTotal, lang) }) : fill(t('pd.h.adm'), { n: H.count, v: moneyCompact(H.total, lang) })}</DotText></p>
    {H.names ? (H.rows.length ? <>
      <SearchBar fields={[['name', t('pd.h.cust')]]} size="md" fv="name" q={a.hl.q} id="pdhq" onField={() => undefined} onQuery={a.onHQuery} onClear={() => a.onHQuery('')} />
      <Table minW={720} head={<>{H_('h', t('pd.h.cust'), 'name', 'fl')}{H_('h', t('pd.h.seg'), 'seg')}{H_('h', t('pd.h.rm'), 'rm')}{H_('h', t('pd.h.units'), 'units', 'num')}{H_('h', t('pd.h.value'), 'value', 'num')}{showsSince(cat) ? H_('h', t('pd.h.since'), 'since') : null}<th className="fr"><span className="sr-only">{t('tbl.action')}</span></th></>}
        rows={hp.rows.map((h) => <tr key={h.cid}><td className="fl"><CustomerName name={h.name} id={h.cid} /></td><td><SegBadge seg={h.seg} /></td><td><UserName name={h.rm} role="rm" /></td><td className="num">{h.units == null ? '—' : num(h.units, 0, lang)}</td><td className="num">{moneyCompact(h.value, lang)}</td>{showsSince(cat) ? <td>{dfmt(h.since, lang)}</td> : null}<td className="fr"><div className="acts"><LinkButton label={t('tbl.view')} href={'#/customers/' + h.cid} type="transparent" size="sm" /></div></td></tr>)} />
      <Pagination total={hrows.length} start={hp.start} shown={hp.rows.length} pages={hp.pages} page={hp.page} rpp={a.hl.rpp} size="md" onPage={a.onHPage} onRpp={a.onHRpp} />
    </> : <EmptyState size="md" icon="groups" title={t('pd.h.none')} desc={t('pd.h.noneD')} />) : null}
  </>} />);

  /* ---- right column ---- */
  const avc = <Card key="av" title={t('pd.av.t')} body={<DetailList layout="rows"><DetailItem label={t('pd.det.availL')}>{avail}</DetailItem></DetailList>} />;
  const docs = (
    <Card key="docs" title={t('pd.doc.t')} body={<>
      {DOCS_OF[cat].map((k) => (
        <div className="li" key={k.k}>
          <IconTile icon="picture_as_pdf" intent="danger" />
          <div className="m"><span className="t fw6">{t('pd.doc.' + k.k)}</span><span className="mut"><DotText>{t('pd.rh.' + k.rhythm)} · {num(k.kb / 1000, k.kb >= 1000 ? 1 : 2, lang)} MB</DotText></span></div>
          <Button icon="download" type="outlined" intent="neutral" size="sm" aria={fill(t('pd.doc.dl'), { d: t('pd.doc.' + k.k) })} expanded={k.rhythm === 'once' ? undefined : menu?.k.k === k.k}
            onClick={(e) => { if (k.rhythm === 'once') { a.onDoc(k); return; } const r = e.currentTarget.getBoundingClientRect(), H = docOptions(k).length * 44 + 16; setMenu({ k, top: r.bottom + 4 + H > window.innerHeight ? Math.max(8, r.top - H - 4) : r.bottom + 4, right: window.innerWidth - r.right }); }} />
        </div>))}
      <p className="mut">{t('pd.doc.note')}</p>
    </>} />);
  const kgroups = KEY_INFO[cat].map((g) => {
    const rows = g.rows.map((r) => [r, fmtVal(p, r.k, r.kind, lang, t)] as const).filter(([, v]) => v !== '—');
    if (g.g === 'product') rows.unshift([{ k: 'category', kind: 'text' }, t('pd.cat.' + cat)], [{ k: 'sub', kind: 'text' }, nm0 ? t('pd.notMapped') : subLabel(cat, p.sub, a.custom, lang, t)], [{ k: 'issuer', kind: 'text' }, iss]);   // PD-14: the asset class and the sub class are two rows
    return { g: g.g, rows };
  }).filter((g) => g.rows.length);
  const kact = kgroups.find((g) => g.g === kt) ?? kgroups[0];
  const key = (
    <Card key="key" title={t('pd.ki.t')} body={<>
      <div className="srtabs"><Tabs items={kgroups.map((g) => [g.g, t('pd.kt.' + g.g)] as const)} active={kact?.g} variant="seg" size="sm" onChange={setKt} /></div>   {/* the groups of Key information are tabs (PD-12) */}
      {kact ? <DetailList layout="rows" key={kact.g}>{kact.rows.map(([r, v]) => <DetailItem key={r.k} label={t('pd.col.' + r.k)} hint={PD_HINT[r.k] ? t(PD_HINT[r.k]!) : undefined}>{r.kind === 'pcts' ? <span className={trendCls(p.m[r.k])}>{v}</span> : v}</DetailItem>)}</DetailList> : null}
    </>} />);

  const nH = H.names ? H.scoped : H.count, tabItems: TabItem[] = [['overview', t('pd.t.overview')], ...(perf.length ? [['perf', t('pd.t.perf')] as TabItem] : []), ...(cmp.length ? [['comp', t('pd.t.comp')] as TabItem] : []), ['holders', t('pd.t.holders'), nH]];
  const cur = tabItems.some((x) => x[0] === tab) ? tab : 'overview', body = cur === 'perf' ? perf : cur === 'comp' ? cmp : cur === 'holders' ? hol : ov;
  return <>
    <PageHeader crumbs={crumbs} title={t('pd.det.title')} sub={t('pd.det.lead')} onBack={a.onBack} backLabel={t('hdr.back')} />
    {/* rule PD-16 (owner 2026-11-23): three columns like Customer 360: Key information, then the head with the segmented tabs and their content, then Availability, Documents and Disclaimers (DT-19: the tabs are segmented by the layout) */}
    <DetailLayout panel={<aside className="c3l" aria-label={t('pd.ki.t')}>{key}</aside>} third={<div className="odside">{avc}{docs}<Disclaimers items={[t('pd.det.note')]} /></div>}>
      {head}
      <div className="c3tabs"><Tabs items={tabItems} active={cur} size="md" onChange={setTab} /></div>
      {body}
    </DetailLayout>
    {menu ? <DocMenu k={menu.k} top={menu.top} right={menu.right} onPick={(v) => { setMenu(null); a.onDoc(menu.k, v); }} onClose={() => setMenu(null)} /> : null}
  </>;
}
/** The options (period or version) of a document, shown under its download button; a pick downloads that file. */
function DocMenu({ k, top, right, onPick, onClose }: { k: DocKind; top: number; right: number; onPick(v: string): void; onClose(): void }) {
  const { t } = usePrefs(), ref = useRef<HTMLDivElement>(null);
  useActionMenu(ref, onClose);
  return toOverlay(
    <div className="pop" role="menu" ref={ref} aria-label={fill(t('pd.doc.pick'), { d: t('pd.doc.' + k.k) })} style={{ position: 'fixed', top, right }}>
      {docOptions(k).map((o) => <Button key={o.v} label={o.label} type="transparent" intent="neutral" onClick={() => onPick(o.v)} />)}
    </div>);
}
const SOURCE: Readonly<Record<string, string>> = { mf: 'fund', bond: 'bond', casa: 'core', td: 'core', fx: 'treasury', stock: 'securities', gold: 'securities', bancas: 'bancas', credit: 'credit' };
