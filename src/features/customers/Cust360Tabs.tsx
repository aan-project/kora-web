// Customer 360 tab bodies (prototype ovTab, pfTab, prTab, rkTab, enTab, sgTab, holdTable, CChart, tabState). Presentational: the page passes the records, flags and actions.
// Markup equals the prototype (golden: baseline/golden/cust360tabs.json); the chart container is an ApexChart adapter, so the library is created in an effect.
import { useLoadMore } from '../shared/useLoadMore';
import { useState, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import type { ChartCtor } from '../../design-system/adapters/chartTypes.ts';
import { ApexChart } from '../../design-system/adapters/ApexChart';
import { Alert } from '../../design-system/components/Alert';
import { Badge } from '../../design-system/components/Badge';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Card, DetailRow, PlainSection } from '../../design-system/components/Card';
import { AStBadge, OutBadge, PriBadge, StBadge } from '../../design-system/components/DomainBadges';
import { IconTile } from '../../design-system/components/Hints';
import { Icon } from '../../design-system/components/Icon';
import { SegmentedControl } from '../../design-system/components/SegmentedControl';
import { KPI } from '../../design-system/components/Widgets';
import { EmptyState, ErrorState, LoadingState, Meter, RetryButton } from '../../design-system/components/States';
import { cActiveOf, sigsOf, trend, type C360Flags } from '../../domain/cust360.ts';
import { callocOptions, ctrendOptions, pfAsOf, RK_ALL, RK_OK } from '../../domain/cust360Tabs.ts';
import { CHI } from '../../domain/badgeMaps.ts';
import { dAdd, TODAY } from '../../domain/data/dates.ts';
import { isActive } from '../../domain/data/derive.ts';
import { agoLabel, dfmt, dueLabel, idr, oReason, oTitle, oWhat } from '../../domain/data/format.ts';
import { heldIn, HOLD_COLS, portfolioOf, worth, type Holding, type HoldCol, type PortfolioCtx } from '../../domain/products/portfolio.ts';
import { infoOf } from '../../domain/products/directory.ts';
import { PRODUCT_CATS, type ProductCat } from '../../domain/products/taxonomy.ts';
import { trendCls } from '../../domain/widgets.ts';
import { moneyCompact, num } from '../products/format';
import { riskKeyOf } from '../../domain/risk/scale.ts';
import { ProductName } from '../shared/UserName';
import type { Customer, SeedData } from '../../domain/data/types.ts';
import { riskScore } from '../../domain/customers.ts';
import { engAll, engOf } from '../../domain/engagement.ts';
import { respHistory } from '../../domain/response/history.ts';
import { respIsOff, respOffSet } from '../../domain/response/off.ts';
import { rxFor, type RxEnv } from '../../domain/rx/engine.ts';
import { rxTitle } from '../../domain/rx/title.ts';
import { fill } from '../../i18n/fill.ts';
import { cv } from '../../lib/cssVar.ts';
import { StateErr } from '../home/HomeParts';
import { Stars } from '../rx/RxParts';
import { badgeProps } from '../../domain/badgeIcons';

export type TabLoad = { status: 'loading' | 'ok' | 'error'; err: string } | undefined;
export interface TabCtx {
  c: Customer; data: SeedData; /** the execution requests: a confirmed one has moved money (rule DA-02) */ reqs: PortfolioCtx['reqs']; flags: C360Flags; lang: 'en' | 'id'; chartLib?: ChartCtor;
  onTab(v: string): void; onChartRetry(): void;
}

/** Prototype tabState: the loading or error card of a lazily loaded tab, or null once it is loaded. */
export function TabState({ tab, st, onRetry }: { tab: string; st: TabLoad; onRetry(): void }): ReactNode {
  const { t } = usePrefs();
  if (!st || st.status === 'loading') return <PlainSection title={t('ct.' + tab)} body={<Card title="" body={<LoadingState size="lg" />} />} />;
  if (st.status === 'error') return <PlainSection title={t('ct.' + tab)} body={<Card title="" body={<StateErr code={st.err} back={['#/customers', t('err.backC')]} onAction={onRetry as never} />} />} />;
  return null;
}

/** Prototype CChart: a card with the question, and the chart, its failure state or its "not available" state. */
export function CChart({ id, title, q, fail, build, dataKey, lib, onRetry }: { id: string; title: string; q: string; fail: boolean; build: Parameters<typeof ApexChart>[0]['build']; dataKey: string; lib?: ChartCtor; onRetry(): void }) {
  const { t } = usePrefs();
  return (
    <PlainSection title={title} body={<Card title="" body={<>
      <p className="mut">{q}</p>
      {fail ? <ErrorState size="md" icon="bar_chart" title={t('chart.fail')} desc={t('chart.failD')} cta={<RetryButton onClick={onRetry as never} />} />
        : <ApexChart id={id} build={build} dataKey={dataKey} lib={lib} minHeight={260} fallback={<EmptyState size="sm" icon="bar_chart" title={t('chart.na')} desc={t('chart.naD')} />} />}
    </>} />} />);
}
function TrendChart({ x, fail, title }: { x: TabCtx; fail: boolean; title: string }) {
  const { t } = usePrefs(), { c, data: D, lang } = x;
  return <CChart id="ctrend" title={title} q={t('ov.trendQ')} fail={fail} lib={x.chartLib} onRetry={x.onChartRetry} dataKey={'t|' + lang + '|' + c.id + '|' + c.aum} build={(b) => ctrendOptions(b, cv, c, D.CUS, D.OPPS, lang)} />;
}

/** One line of a holdings table: a category of the catalogue (Portfolio tab) or a product the customer holds (Products tab). */
export type HoldRow = { k: string; /** the name of a category (Portfolio tab); a product shows its own name */ label?: string; /** rupiah */ value: number; h?: Holding };
const COLH: Readonly<Record<HoldCol, string>> = { sub: 'pd.col.sub', risk: 'pr.risk', units: 'pd.h.units', rate: 'pd.ch.rate', value: 'pf.value', unreal: 'pr.unreal', real: 'pr.real', alloc: 'pf.alloc', since: 'pd.h.since' };
/** A signed amount of rupiah that is green when it is a gain and red when it is a loss (WG-08), with the share of the cost when there is one. */
function GainLoss({ v, base, lang }: { v: number | null; base?: number; lang: 'en' | 'id' }) {
  if (v == null) return <>—</>;
  const pct = base && base > 0 ? ' (' + (v > 0 ? '+' : '') + num(v / base * 100, 1, lang) + '%)' : '';
  return <span className={trendCls(v)}>{(v > 0 ? '+' : v < 0 ? '−' : '') + moneyCompact(Math.abs(v), lang)}{pct}</span>;
}
/** Holdings with an allocation meter (prototype holdTable, rule DA-05). Without `cat` it is the summary of the categories (name, value, allocation); with `cat` it is the table of one category and its columns depend on the class: the product name first, then what that class has (sub class, risk, units, rate, value, unrealized and realized gain or loss), the allocation, and the date held since for the classes where it says something. */
export function HoldTable({ c, rows, cat, lang }: { c: Customer; rows: readonly HoldRow[]; cat?: ProductCat; lang: 'en' | 'id' }) {
  const { t, prefs } = usePrefs(), ts = (['sm', 'md', 'lg'] as string[]).includes(prefs.table) ? prefs.table : 'md', cols: readonly HoldCol[] = cat ? HOLD_COLS[cat] : ['value', 'alloc'];
  const head = (k: HoldCol) => <th key={k} className={['units', 'rate', 'value', 'unreal', 'real'].includes(k) ? 'num' : undefined}>{t(cat === 'casa' && k === 'value' ? 'pd.th.balance' : COLH[k])}</th>;
  const cell = (k: HoldCol, x: HoldRow, pc: number) => {
    const h = x.h, p = h ? infoOf(h.code) : undefined;
    switch (k) {
      case 'sub': return <td key={k}>{p ? t('pd.sub.' + p.category + '.' + p.sub) : ''}</td>;
      case 'risk': return <td key={k}>{p && p.risk ? <Badge label={t('risk.' + riskKeyOf(p.risk))} {...badgeProps('risk', riskKeyOf(p.risk))} /> : '—'}</td>;
      case 'units': return <td key={k} className="num">{h?.units != null ? num(h.units, 0, lang) : '—'}</td>;
      case 'rate': return <td key={k} className="num">{p?.m.rate != null ? num(Number(p.m.rate), 2, lang) + '%' : '—'}</td>;
      case 'value': return <td key={k} className="num">{moneyCompact(x.value, lang)}</td>;
      case 'unreal': return <td key={k} className="num"><GainLoss v={h && h.cost != null ? h.value - h.cost : null} base={h?.cost ?? undefined} lang={lang} /></td>;
      case 'real': return <td key={k} className="num"><GainLoss v={h?.realized ?? null} lang={lang} /></td>;
      case 'alloc': return <td key={k}><div className="rw" style={{ flexWrap: 'nowrap' }}><Meter v={pc} /><span className="mut">{pc}%</span></div></td>;
      default: return <td key={k}>{h ? dfmt(h.since, lang) : ''}</td>;
    }
  };
  return (
    <div className={`tw t-${ts}`}>
      <table style={{ minWidth: 0 }}>
        <thead><tr><th>{t('tx.product')}</th>{cols.map(head)}</tr></thead>
        <tbody>{rows.map((x) => { const p = x.h ? infoOf(x.h.code) : undefined, pc = Math.round(x.value / (c.aum * 1e9) * 100); return (
          <tr key={x.k}><td>{p ? <ProductName code={p.code} name={lang === 'id' ? p.id : p.en} /> : x.label}</td>{cols.map((k) => cell(k, x, pc))}</tr>); })}
        </tbody>
      </table>
    </div>);
}

export function OverviewTab({ x }: { x: TabCtx }) {
  const { t } = usePrefs(), { c, data: D, flags, lang } = x, tr = trend(c, D.CUS, D.OPPS), ch = tr.ch30;
  const A = flags.ovNoopp || flags.c3noopp ? [] : cActiveOf(c, D.OPPS), ao = A[0];
  const intent = ch <= -5 ? 'danger' : ch >= 5 ? 'success' : 'info';
  const txt = ch <= -5 ? fill(t('ov.insight.down'), { n: Math.abs(ch) }) : ch >= 5 ? fill(t('ov.insight.up'), { n: ch }) : fill(t('ov.insight.flat'), { n: ch });
  const rel = ch <= -5 ? (ao ? fill(t('ov.insight.rel'), { t: oTitle(ao, lang) }) : t('ov.insight.none')) : '';
  const eg = (flags.enEmpty ? [] : engOf(c.id, D, lang)).filter((e) => !e.sched).slice(0, 3);
  const rs = respHistory(c.id, D.OUTS, D.ACTS, D.OPPS);   // rules RS-06 to RS-08
  const [off, setOff] = useState(() => respIsOff(c.id)), shows = rs.enough && !!(rs.why || rs.channel || rs.time);   // RS-11: the RM can turn the pattern off for this customer
  const flip = () => { if (respOffSet(c.id, !off)) setOff(!off); };
  return (
    <>
      {flags.partial ? <Alert intent="warning" text={t('ov.partial')} /> : null}
      {/* AL-03: the insight under the tabs is an Alert, not a plain line: info when the AUM is stable or rises (a note, CD-08), danger when it falls (a real condition) */}
      <Alert intent={intent === 'danger' ? 'danger' : 'info'} text={txt + (rel ? ' ' + rel : '')} extra={ch <= -5 && ao ? <LinkButton label={t('ov.viewOpp')} href={'#/opportunities/' + ao.id} type="transparent" intent="neutral" size="sm" /> : undefined} />
      <TrendChart x={x} fail={flags.chart} title={t('ov.trend')} />
      <PlainSection title={t('c3.recent')} actions={eg.length ? <Button label={t('home.viewAll')} type="link" size="sm" onClick={() => x.onTab('engagement')} /> : undefined} body={<Card title="" flush body={eg.length ? eg.map((e, i) => (
          <div className="c3e" key={i}><span className="ci"><Icon name={CHI[e.ch]!} /></span><span className="m"><span className="fw6">{e.act}</span><span className="mut">{t('ch.' + e.ch)} · {agoLabel(e.date, lang)}</span></span>{e.out ? <OutBadge k={e.out} size="sm" /> : null}</div>))
          : <EmptyState size="sm" icon="forum" title={t('en.none')} desc={t('en.noneD')} />} />} />
      {/* RS-06 to RS-08: what the recorded outcomes say about how and when to contact him; structured fields only, a suggestion and not a rating */}
      <PlainSection title={t('rs.title')} actions={off || shows ? <Button label={t(off ? 'rs.turnOn' : 'rs.turnOff')} type="link" size="sm" onClick={flip} /> : undefined} body={<Card title="" body={<>
        <DetailRow label={t('rs.n')}>{rs.n}</DetailRow>
        {off ? <p className="mut">{t('rs.off')}</p> : shows ? <>
          {rs.why ? <DetailRow label={t('rs.why')}>{t('out.why.' + rs.why)}</DetailRow> : null}
          {rs.channel ? <DetailRow label={t('rs.ch')}><Badge label={t('ch.' + rs.channel)} {...badgeProps('channel', rs.channel)} /></DetailRow> : null}
          {rs.time ? <DetailRow label={t('rs.time')}>{rs.time}</DetailRow> : null}
        </> : <p className="mut">{rs.enough ? t('rs.none') : fill(t('rs.wait'), { n: rs.n })}</p>}
        <p className="mut">{t('rs.note')}</p>
      </>} />} />
    </>);
}

export function PortfolioTab({ x, st, onTabRetry }: { x: TabCtx; st: TabLoad; onTabRetry(): void }) {
  const { t } = usePrefs(), { c, data: D, flags, lang } = x, s0 = TabState({ tab: 'portfolio', st, onRetry: onTabRetry });
  if (s0) return <>{s0}</>;
  if (flags.pfEmpty) return <PlainSection title={t('det.pf')} body={<Card title="" body={<EmptyState size="lg" icon="account_balance_wallet" title={t('pf.empty')} desc={t('pf.emptyD')} />} />} />;
  const ch = trend(c, D.CUS, D.OPPS).ch30, held = portfolioOf(c, { opps: D.OPPS, reqs: x.reqs }), fail = flags.chart;
  const rows: HoldRow[] = PRODUCT_CATS.filter((k) => heldIn(held, k).length).map((k) => ({ k, label: t('pd.cat.' + k), value: worth(heldIn(held, k)) }));
  return (
    <>
      <PlainSection title={t('pf.total')} body={<Card title="" body={
        <div className="rw" style={{ gap: 16, alignItems: 'baseline' }}>
          <span className="big">{idr(c.aum, lang)}</span>
          <Badge label={(ch > 0 ? '+' : '') + ch + '%'} {...badgeProps('fixed', ch <= -5 ? 'pm.cnt.worse' : ch >= 5 ? 'pm.cnt.better' : 'pm.cnt.stable')} />
          <span className="mut">{fill(t('pf.asof'), { d: dfmt(pfAsOf(flags.stale, TODAY), lang) })}</span>
        </div>} />} />
      <div className="grid2">
        <CChart id="calloc" title={t('pf.allocT')} q={t('pf.allocQ')} fail={fail} lib={x.chartLib} onRetry={x.onChartRetry} dataKey={'a|' + lang + '|' + c.id + '|' + c.aum + '|' + held.map((h) => h.code + h.value).join(',')} build={(b) => callocOptions(b, cv, held, lang)} />
        <TrendChart x={x} fail={fail} title={t('ov.trend')} />
      </div>
      <PlainSection title={t('pf.hold')} body={<Card title="" body={<HoldTable c={c} rows={rows} lang={lang} />} />} />
    </>);
}

/** The Products tab (rule DA-02): what the customer holds, one card for each category of the catalogue (cash and every other class), each with its products and the value of the category. */
export function ProductsTab({ x, st, onTabRetry }: { x: TabCtx; st: TabLoad; onTabRetry(): void }) {
  const { t } = usePrefs(), { c, data: D, flags, lang } = x, s0 = TabState({ tab: 'products', st, onRetry: onTabRetry });
  if (s0) return <>{s0}</>;
  const held = flags.pfEmpty ? [] : portfolioOf(c, { opps: D.OPPS, reqs: x.reqs });
  if (!held.length) return <PlainSection title={t('pr.title')} body={<Card title="" body={<EmptyState size="lg" icon="inventory_2" title={t('pf.empty')} desc={t('pf.emptyD')} />} />} />;
  return (
    <>
      {PRODUCT_CATS.filter((k) => heldIn(held, k).length).map((k) => {
        const l = heldIn(held, k), sum = worth(l);
        return <PlainSection key={k} title={t('pd.cat.' + k)} actions={<span className="mut">{fill(t('pr.catSum'), { n: l.length, v: moneyCompact(sum, lang), p: Math.round(sum / (c.aum * 1e9) * 100) })}</span>} body={<Card title="" body={<HoldTable c={c} rows={l.map((h) => ({ k: h.code, value: h.value, h }))} cat={k} lang={lang} />} />} />;
      })}
    </>);
}

export function RiskTab({ x }: { x: TabCtx }) {
  const { t } = usePrefs(), { c, data: D, flags, lang } = x, miss = flags.partial, dash = '—', i = D.CUS.indexOf(c), ok = RK_OK[c.risk]!, sc = riskScore(c, D.CUS), d = dAdd(-(60 + i * 11));
  const no = RK_ALL.filter((k) => !ok.includes(k));
  return (
    <>
      {miss ? <Alert intent="warning" text={t('ov.partial')} /> : null}
      <PlainSection title={t('rk.title')} body={<Card title="" body={<>
        <DetailRow label={t('det.risk')}>{miss ? dash : <Badge label={t('risk.' + c.risk)} {...badgeProps('risk', c.risk)} />}</DetailRow>
        <DetailRow label={t('rk.score')}>{miss ? dash : <div className="rw" style={{ flexWrap: 'nowrap' }}><span className="fw6">{sc}</span><Meter v={sc} /></div>}</DetailRow>
        <DetailRow label={t('rk.assess')}>{miss ? dash : dfmt(d, lang)}</DetailRow>
        <DetailRow label={t('rk.valid')}>{miss ? dash : dfmt(dAdd(-(60 + i * 11) + 365), lang)}</DetailRow>
        <DetailRow label={t('rk.elig')}><div className="rw" data-elig="yes">{ok.map((k) => <Badge key={k} label={t(k)} intent="success" what={t('bdg.w.elig')} />)}</div></DetailRow>
        <DetailRow label={t('rk.not')}><div className="rw" data-elig="no">{no.length ? no.map((k) => <Badge key={k} label={t(k)} intent="neutral" what={t('bdg.w.notElig')} />) : dash}</div></DetailRow>
        <p className="mut">{t('rk.note')}</p>
      </>} />} />
    </>);
}

export function EngagementTab({ x, st, onTabRetry }: { x: TabCtx; st: TabLoad; onTabRetry(): void }) {
  const { t } = usePrefs(), { c, data: D, flags, lang } = x, s0 = TabState({ tab: 'engagement', st, onRetry: onTabRetry });
  const all = s0 || flags.enEmpty ? [] : engAll(c.id, D, lang), { shown: list, tail } = useLoadMore(all);   // LS-02: 10 at a time
  if (s0) return <>{s0}</>;
  if (!all.length) return <PlainSection title={t('en.title')} body={<Card title="" body={<EmptyState size="lg" icon="forum" title={t('en.none')} desc={t('en.noneD')} />} />} />;
  return (
    <PlainSection title={t('en.title')} body={<Card title="" flush body={<><div className="tl">{list.map((e, i) => (
      <div className="ti" key={i}>
        <div className="tc"><span className="fw6">{dfmt(e.date, lang)}</span>{e.sched ? <AStBadge st={e.ast!} size="sm" /> : <span className="mut">{agoLabel(e.date, lang)}</span>}</div>
        <span className="tdot"><Icon name={CHI[e.ch]!} /></span>
        <div className="tc"><div className="t" style={{ fontWeight: 'calc(500 + var(--fw-shift,0))' }}>{e.act}</div><div className="mut">{e.subj}</div>
          <div className="rw"><Badge label={t('ch.' + e.ch)} {...badgeProps('channel', e.ch)} />{!e.out ? <span className="mut">{t('en.out')}: —</span> : <OutBadge k={e.out} size="sm" />}<span className="mut">{t('en.fu')}: {!e.fu ? '—' : dfmt(e.fu, lang)}</span></div>
        </div>
      </div>))}</div>{tail}</>} />} />);
}

/** Prototype rxMini: the number of recommended options and the top one. */
export function RxMini({ o, env }: { o: SeedData['OPPS'][number]; env: RxEnv }) {
  const { t } = usePrefs(), R = rxFor(o, env), top = R.ranked[0];
  return top
    ? <span className="rw" style={{ flexWrap: 'nowrap' }}>{top.score == null ? null : <Stars n={top.stars} sm />}<span className="mut">{fill(t('rx.mini'), { n: R.ranked.length, t: rxTitle(top, env.opps, env.catalog, env.lang) })}</span></span>
    : <span className="mut">{t('rx.noneS')}</span>;
}

export interface SignalsPerms { rxView: boolean; take: boolean; canTake: boolean; rules?: boolean }
const RANKS: Record<string, number> = { high: 3, med: 2, low: 1 };
/** Customer 360, Signals & Opportunities (rules CD-16..CD-18, revision of 1.80): a summary strip, a light filter when there are many rows and one row per signal, most relevant first. */
export function SignalsTab({ x, st, onTabRetry, rxEnv, perms, onTake }: { x: TabCtx; st: TabLoad; onTabRetry(): void; rxEnv: RxEnv; perms: SignalsPerms; onTake(oid: string): void }) {
  const { t } = usePrefs(), { c, data: D, flags, lang } = x, s0 = TabState({ tab: 'signals', st, onRetry: onTabRetry }), [flt, setFlt] = useState('all');
  if (s0) return <>{s0}</>;
  const sigs = flags.sgEmpty ? [] : sigsOf(c, D.CUS, D.OPPS);
  if (!sigs.length) return <PlainSection title={t('ct.signals')} body={<Card title="" body={<EmptyState size="lg" icon="sensors" title={t('sg.none')} desc={t('sg.noneD')} cta={perms.rules ? <LinkButton label={t('sg.noneRule')} href="#/rules" type="outlined" intent="neutral" /> : undefined} />} />} />;
  const rows = sigs.map((s) => { const o = s.oid ? D.OPPS.find((y) => y.id === s.oid) : undefined; return { s, o, act: !!o && isActive(o) }; });
  // most relevant first: an active opportunity before a closed one before a signal without one; then priority, then the newest signal
  const order = (r: (typeof rows)[number]) => (r.act ? 2 : r.o ? 1 : 0);
  rows.sort((a, b) => order(b) - order(a) || (RANKS[b.o?.pri ?? ''] ?? 0) - (RANKS[a.o?.pri ?? ''] ?? 0) || b.s.date.localeCompare(a.s.date));
  const nAct = rows.filter((r) => r.act).length, anyActive = cActiveOf(c, D.OPPS).length > 0, many = rows.length >= 4;
  const nNew = rows.filter((r) => r.act && ['new', 'assigned'].includes(r.o!.status)).length;   // active and not started yet
  const shown = rows.filter((r) => flt === 'all' || (flt === 'act' ? r.act : !r.o));
  const kpi = <div className="sgk"><KPI icon="sensors" slot="kpiCard" label={t('sg.k1')} n={rows.length} note={t('sg.k1n')} /><KPI icon="lightbulb" slot="kpiCard" label={t('sg.k2')} n={nAct} note={t('sg.k2n')} intent="brand" /><KPI icon="notifications_active" slot="kpiCard" label={t('sg.k3')} n={nNew} note={t('sg.k3n')} intent={nNew ? 'warning' : 'neutral'} /></div>;
  const list = shown.map(({ s, o, act }, i) => (
    <div className="li sgr" key={i}>
      <IconTile icon="sensors" intent="info" />
      <div className="m">
        <span className="t">{t('sig.' + s.key)}</span><span className="mut">{fill(t('sg.detected'), { d: dfmt(s.date, lang) })}</span>
        {o ? <div className="sgo"><span className="rw"><span className="mut">{t('sg.opp1')}</span><a className="fw6" href={'#/opportunities/' + o.id}>{oTitle(o, lang)}</a></span>
          <span className="mut">{oReason(o, lang)}</span>
          {perms.rxView ? <RxMini o={o} env={rxEnv} /> : null}
          <span className="rw"><PriBadge pri={o.pri} size="sm" /><StBadge st={o.status} size="sm" /><span className="mut">{t('det.score')} {o.score}</span></span>
          {act ? <span className="rw"><span className="mut">{t('sg.act1')}</span><span className="fw6">{oWhat(o, lang)}</span><span className="mut">· {t('ch.' + o.ch)} · {dueLabel(o.due, lang)}</span></span> : <span className="mut">{fill(t('sg.noAct'), { st: t('os.' + o.status) })}</span>}
        </div> : <p className="sgn mut"><span className="fw6">{t('sg.noOpp')}.</span> {t('sg.noOppD')}</p>}
      </div>
      {o ? <div className="x">{act && perms.take ? <Button label={t('det.take')} type="outlined" intent="neutral" size="sm" disabled={!perms.canTake} onClick={() => onTake(o.id)} /> : null}<LinkButton label={t('tbl.view')} href={'#/opportunities/' + o.id} type="transparent" intent="neutral" size="sm" /></div> : null}
    </div>));
  return (
    <>
      {anyActive ? null : <p className="mut">{t('sg.noActive')}</p>}
      {kpi}
      <PlainSection title={t('sg.list')} body={<Card title="" flush body={<>
        {many ? <div className="sgf"><SegmentedControl id="sgflt" items={[['all', t('sg.f.all')], ['act', t('sg.f.act')], ['none', t('sg.f.none')]]} val={flt} aria={t('sg.list')} onChange={setFlt} /></div> : null}
        {list.length ? list : <EmptyState size="sm" icon="filter_list_off" title={t('sg.filtNone')} />}
      </>} />} />
    </>);
}
