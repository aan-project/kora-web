// Analytics page state and its derived values (prototype ui.an / anPeriod / anFilt / anBad / anFc / anData / anFunnel / anChart and KT.r, the team table).
import { translate, type Lang } from '../../i18n';
import { dfmt } from '../../lib/dateFormat.ts';
import { aStatus } from '../data/derive.ts';
import { dAdd, diff } from '../data/dates.ts';
import type { Activity } from '../data/types.ts';
import { TYPES } from '../home/rmHome.ts';
import { RMS } from '../data/seed.ts';
import { inScope } from '../roles/access.ts';
import { ROLES } from '../roles/roles.ts';
import { TODAY } from '../time.ts';
import type { ChartOptions } from '../../design-system/adapters/chartTypes.ts';
import { withChart, type chartBase } from '../../design-system/adapters/chartBase.ts';
import { anDataR, EMPTY_FILTER, type Calc, type PerfEnv, type PerfFilter } from './perf.ts';
import { periodOf, type Period } from './period.ts';

export interface AnFilters { from: string; to: string; rm: string; seg: string; type: string; product: string; status: string; ch: string }
export interface AnState { per: string; f: AnFilters }
export const FILTER_KEYS = ['rm', 'seg', 'type', 'product', 'status', 'ch'] as const;
export const emptyAnFilters = (): AnFilters => ({ from: '', to: '', rm: '', seg: '', type: '', product: '', status: '', ch: '' });
/** Prototype perApply(p): choosing a preset writes its range into the filter dates (custom keeps what was typed). */
export function perApply(A: AnState, p: string): AnState {
  if (p === 'custom') return { ...A, per: p };
  const P = periodOf(p);
  return { per: p, f: { ...A.f, from: P.from || '', to: P.to || '' } };
}
export const initialAn = (): AnState => perApply({ per: 'last30', f: emptyAnFilters() }, 'last30');
/** The "Reset filters" action (prototype anreset). */
export const resetAn = (): AnState => perApply({ per: 'last30', f: emptyAnFilters() }, 'last30');

export const anPeriod = (A: AnState): Period => periodOf(A.per, A.f.from, A.f.to);
export const anFilt = (A: AnState): PerfFilter => ({ ...EMPTY_FILTER, rm: A.f.rm || '', seg: A.f.seg || '', type: A.f.type || '', product: A.f.product || '', status: A.f.status || '', ch: A.f.ch || '' });
export const anBad = (A: AnState): boolean => { const f = A.f; return !!((f.from && isNaN(Date.parse(f.from))) || (f.to && isNaN(Date.parse(f.to))) || (f.from && f.to && f.from > f.to)) || !!anPeriod(A).err; };
export const anFc = (A: AnState): number => FILTER_KEYS.filter((k) => A.f[k]).length + (A.per === 'custom' ? 1 : 0);
export const anData = (env: PerfEnv, A: AnState): Calc['D'] => anDataR(env, A.f.from, A.f.to, anFilt(A));

/** The four funnel counts of the chart (prototype anFunnel). */
export function anFunnel(env: PerfEnv, D: Calc['D']): number[] {
  const { OPPS } = env.seed, oi = new Set(D.opps.map((o) => OPPS.indexOf(o)));
  const A = new Set(D.acts.filter((a) => oi.has(a.oi)).map((a) => a.oi)), E = new Set(D.acts.filter((a) => oi.has(a.oi) && a.state === 'done').map((a) => a.oi)), C = new Set(D.conv.filter((c) => oi.has(c.oi)).map((c) => c.oi));
  const a = Math.min(oi.size, A.size), e = Math.min(a, E.size), c = Math.min(e, C.size);
  return [oi.size, a, e, c];
}

type Base = ReturnType<typeof chartBase>;
type Cv = (name: string) => string;
export const AN_CHARTS = ['an-trend', 'an-type', 'an-pri', 'an-action', 'an-rm', 'an-funnel', 'an-out'] as const;

/** Chart options of the seven Analytics charts (prototype anChart). `part` = the partial-data scenario (half of the series). */
export function anChartOptions(id: string, base: Base, cv: Cv, env: PerfEnv, A: AnState, part: boolean): ChartOptions {
  const t = (k: string) => translate(env.lang, k), D = anData(env, A), lang: Lang = env.lang;
  const col = (n: string) => cv('--color-surface-' + n + '-default'), neu = cv('--color-surface-neutral-tertiary');
  const wk = (items: readonly { created?: string }[]) => { const w = new Array(12).fill(0) as number[]; items.forEach((x) => { const k = Math.floor(-diff(x.created as string) / 7); if (k >= 0 && k < 12) w[11 - k]!++; }); return w; };
  const half = <T,>(a: T[]): T[] => (part ? a.slice(0, Math.ceil(a.length / 2)) : a);
  const rnd = (v: number) => Math.round(v);
  const yInt = { min: 0, forceNiceScale: true, labels: { formatter: rnd } };
  if (id === 'an-trend') return withChart(base, { type: 'area', height: 280 }, { series: [{ name: t('an.s.opps'), data: wk(D.opps) }, { name: t('an.s.acts'), data: wk(D.acts) }], xaxis: { categories: wk([]).map((_, i) => dfmt(dAdd(-7 * (11 - i)), lang).slice(0, 6)), tickAmount: 6 }, colors: [col('brand'), col('secondary')], stroke: { curve: 'straight', width: 2 }, fill: { type: 'solid', opacity: 0.12 }, legend: { position: 'top' }, yaxis: yInt });
  if (id === 'an-type') return withChart(base, { type: 'bar', height: 260 }, { series: [{ name: t('an.s.opps'), data: TYPES.map((k) => D.opps.filter((o) => o.type === k).length) }], xaxis: { categories: TYPES.map((k) => t('type.' + k)) }, colors: [col('brand')], plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: '55%' } }, dataLabels: { enabled: true }, yaxis: { labels: { maxWidth: 180 } } });
  if (id === 'an-pri') { const ks = ['high', 'medium', 'low']; return withChart(base, { type: 'donut', height: 260 }, { series: ks.map((k) => D.opps.filter((o) => o.pri === k).length), labels: ks.map((k) => t('pri.' + k)), colors: [col('danger'), col('warning'), neu], legend: { position: 'bottom', fontSize: cv('--fs-sm') }, plotOptions: { pie: { donut: { size: '66%' } } }, stroke: { width: 2, colors: [cv('--color-surface-neutral-primary')] } }); }
  if (id === 'an-action') {
    const chs = half(['phone', 'whatsapp', 'email', 'meeting']), g = (f: (a: Activity) => boolean) => chs.map((c) => D.acts.filter((a) => a.ch === c && f(a)).length);
    return withChart(base, { type: 'bar', height: 260, stacked: true }, { series: [{ name: t('an.s.done'), data: g((a) => a.state === 'done') }, { name: t('an.s.pend'), data: g((a) => a.state !== 'done' && aStatus(a) !== 'overdue') }, { name: t('an.s.over'), data: g((a) => aStatus(a) === 'overdue') }], xaxis: { categories: chs.map((c) => t('ch.' + c)) }, colors: [col('success'), col('info'), col('danger')], plotOptions: { bar: { borderRadius: 4, columnWidth: '45%' } }, legend: { position: 'top' }, yaxis: yInt });
  }
  if (id === 'an-rm') {
    const rms = RMS.filter((r) => inScope(env.role, r, env.sessName, env.flags, ROLES[env.role].an) && (!A.f.rm || r === A.f.rm));
    return withChart(base, { type: 'bar', height: 260 }, { series: [{ name: t('an.s.opps'), data: rms.map((r) => D.opps.filter((o) => o.rm === r).length) }, { name: t('an.s.acts'), data: rms.map((r) => D.acts.filter((a) => a.rm === r).length) }, { name: t('an.s.done'), data: rms.map((r) => D.acts.filter((a) => a.rm === r && a.state === 'done').length) }], xaxis: { categories: rms }, colors: [col('brand'), col('secondary'), col('success')], plotOptions: { bar: { borderRadius: 4, columnWidth: '55%' } }, legend: { position: 'top' }, yaxis: yInt });
  }
  if (id === 'an-funnel') return withChart(base, { type: 'bar', height: 260 }, { series: [{ name: t('an.s.opps'), data: anFunnel(env, D) }], xaxis: { categories: [t('an.k.opps'), t('an.k.acts'), t('an.k.eng'), t('an.k.conv')] }, colors: [col('brand'), col('secondary'), col('cyan'), col('success')], plotOptions: { bar: { horizontal: true, distributed: true, barHeight: '80%', isFunnel: true } }, dataLabels: { enabled: true, formatter: (v: number, o: { w: { globals: { labels: string[] } }; dataPointIndex: number }) => o.w.globals.labels[o.dataPointIndex] + ': ' + v }, legend: { show: false }, yaxis: { labels: { show: false } } });
  const ks = half(['interested', 'need_info', 'follow_up', 'converted', 'no_response', 'not_interested']), cm: Record<string, string> = { interested: col('info'), need_info: col('cyan'), follow_up: col('purple'), converted: col('success'), no_response: neu, not_interested: col('warning') };
  return withChart(base, { type: 'donut', height: 260 }, { series: ks.map((k) => D.eng.filter((e) => e.out === k).length), labels: ks.map((k) => t('out.' + k)), colors: ks.map((k) => cm[k]), legend: { position: 'bottom', fontSize: cv('--fs-sm') }, plotOptions: { pie: { donut: { size: '66%' } } }, stroke: { width: 2, colors: [cv('--color-surface-neutral-primary')] } });
}

// ---- AUM and revenue of an RM (rules RV-01) ----
/** Rule RV-01: the rate of the fee that the bank reports in the demo (percent of the settled volume); in production the figure comes from the bank. */
export const BANK_FEE_PCT = 0.4;
/** Rule RV-01: the fee rate of a product family from the catalogue (the average of its products that have a fee; none = 0). */
export function feePct(family: string, cat: readonly { pf: string; fee?: number; avail?: boolean }[]): number {
  const fs = cat.filter((p) => p.pf === family && p.fee != null).map((p) => p.fee as number); return fs.length ? fs.reduce((a, b) => a + b, 0) / fs.length : 0;
}
/** Rules RV-01: for one RM, the AUM of the customers (billions), the estimated fee of the period (billions: the settled subscriptions times the fee of the product family in the catalogue), the figure of the bank (billions: the settled volume times the rate of the bank) and the share of the settled subscriptions that came through Kora (a customer who agreed in a conversation of Kora: the amount of the converted outcomes in the period) and without it (the rest; percent, one is 100 minus the other; 0 and 0 when there were no subscriptions). */
export function rmMoney(env: PerfEnv, A: AnState, rm: string): { aum: number; est: number; bank: number; kora: number; other: number } {
  const { CUS, TXN, OUTS, OPPS } = env.seed, mine = new Set(CUS.filter((c) => c.rm === rm).map((c) => c.id)), f = A.f.from, to = A.f.to, inP = (d: string) => (!f || d >= f) && (!to || d <= to);
  const tx = TXN.filter((x) => mine.has(x.cid) && x.st === 'settled' && inP(x.date)), subs = tx.filter((x) => x.type === 'subscription');
  const cat = env.rxEnv.catalog;
  const est = subs.reduce((s, x) => s + (x.amt * feePct(x.product, cat)) / 100, 0), vol = tx.reduce((s, x) => s + x.amt, 0), sv = subs.reduce((s, x) => s + x.amt, 0);
  const via = OUTS.filter((o) => o.cs === 'converted' && OPPS[o.oi]?.rm === rm && inP(o.date)).reduce((s, o) => s + o.amt, 0), kora = sv ? Math.min(100, Math.round((via / sv) * 100)) : 0;
  return { aum: CUS.filter((c) => c.rm === rm).reduce((s, c) => s + c.aum, 0), est, bank: (vol * BANK_FEE_PCT) / 100, kora, other: sv ? 100 - kora : 0 };
}

// ---- the team table (KT.r) ----
export const RM_COLS = ['opps', 'high', 'acts', 'done', 'over', 'eng', 'conv', 'rate', 'aum', 'est', 'bank', 'kora', 'other'] as const;
export type RmCol = (typeof RM_COLS)[number];
export interface RmRow { rm: string; opps: number; high: number; acts: number; done: number; over: number; eng: number; conv: number; rate: number; /** rule RV-01: the AUM of the customers of the RM (billions), the estimated fee, the figure of the bank (billions) and the share of the volume that came through Kora and without Kora (percent) */ aum: number; est: number; bank: number; kora: number; other: number }
export interface RmTableState { q: string; field: string; cols: Record<RmCol, boolean>; sel: ReadonlySet<string>; page: number; rpp: number; order: readonly [string, 'asc' | 'desc'] }
export const initialRmTable = (): RmTableState => ({ q: '', field: 'rm', cols: { opps: true, high: true, acts: true, done: true, over: true, eng: true, conv: true, rate: true, aum: true, est: true, bank: true, kora: true, other: true }, sel: new Set(), page: 1, rpp: 10, order: ['conv', 'desc'] });
export function rmRows(env: PerfEnv, A: AnState, O: RmTableState): RmRow[] {
  const { OPPS } = env.seed, q = O.q.trim().toLowerCase(), D = anData(env, A);
  return RMS.filter((r) => inScope(env.role, r, env.sessName, env.flags, ROLES[env.role].an) && (!A.f.rm || r === A.f.rm)).filter((r) => !q || r.toLowerCase().includes(q)).map((rm) => {
    const o = D.opps.filter((x) => x.rm === rm), ac = D.acts.filter((a) => a.rm === rm), cv = D.conv.filter((c) => OPPS[c.oi]!.rm === rm).length;
    return { rm, opps: o.length, high: o.filter((x) => x.pri === 'high').length, acts: ac.length, done: ac.filter((a) => a.state === 'done').length, over: ac.filter((a) => aStatus(a) === 'overdue').length, eng: D.eng.filter((e) => e.rm === rm).length, conv: cv, rate: o.length ? Math.round((cv / o.length) * 100) : 0, ...rmMoney(env, A, rm) };
  });
}
export const RM_HEAD: Readonly<Record<RmCol, string>> = { opps: 'an.t.opps', high: 'an.t.high', acts: 'an.t.acts', done: 'an.t.done', over: 'an.t.over', eng: 'an.t.eng', conv: 'an.t.conv', rate: 'an.t.rate', aum: 'an.t.aum', est: 'an.t.est', bank: 'an.t.bank', kora: 'an.t.kora', other: 'an.t.other' };
export const SEGS3 = ['Priority', 'Affluent', 'Mass'] as const;
export const CHS4 = ['phone', 'whatsapp', 'email', 'meeting'] as const;
export const PRODUCTS5 = ['Fixed Income', 'Mutual Fund', 'Time Deposit', 'Equity Fund', 'Insurance'] as const;
export { TODAY };
