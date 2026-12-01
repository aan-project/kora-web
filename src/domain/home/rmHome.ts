// RM Home: the sets and numbers behind the screen (prototype homeView / heroView), and the two chart option builders (mkChart 'dist', default 'trend').
// Pure: the signed-in RM, the data, the scenario flags and the language are explicit inputs.
import type { ChartOptions } from '../../design-system/adapters/chartTypes.ts';
import { withChart, type chartBase } from '../../design-system/adapters/chartBase.ts';
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { TODAY, dAdd, diff } from '../data/dates.ts';
import { RANK, isActive, isDueNow } from '../data/derive.ts';
import { dfmt } from '../data/format.ts';
import type { Activity, Customer, Opportunity } from '../data/types.ts';
import { TYI } from '../badgeMaps.ts';

export interface RmHomeFlags { opp?: boolean; kpi?: boolean; partial?: boolean; noopp?: boolean; noact?: boolean; stale?: boolean; rail?: boolean; chart?: boolean; roledata?: boolean }
export const TYPES = ['investment', 'inactivity', 'maturity', 'retention', 'campaign'] as const;

export interface RmHomeSets {
  mine: Opportunity[]; A: Opportunity[]; H: Opportunity[]; myActs: Activity[]; due: number; fu: number; top: Opportunity[]; newToday: number;
  signals: Opportunity[]; reengage: Customer[];
}
export function rmHomeSets(me: string, opps: readonly Opportunity[], acts: readonly Activity[], customers: readonly Customer[], f: RmHomeFlags): RmHomeSets {
  const mine = f.noopp ? [] : opps.filter((o) => o.rm === me), A = mine.filter(isActive), H = A.filter((o) => o.pri === 'high');
  const myActs = f.noact ? [] : acts.filter((x) => x.rm === me);
  // rule OS-03: an opportunity whose open activity is dated after today is waiting for it and is not in the list of what needs the RM now
  const waiting = (o: Opportunity): boolean => { const oi = opps.indexOf(o); return acts.some((a) => a.oi === oi && a.state !== 'done' && diff(a.due) > 0); };
  const top = A.filter((o) => !waiting(o)).sort((x, y) => RANK[y.pri] - RANK[x.pri] || y.score - x.score).slice(0, 5);
  const activeOf = (c: Customer) => opps.filter((o) => o.cid === c.id && isActive(o));
  const reengage = f.opp || f.noopp ? [] : customers.filter((c) => c.rm === me && activeOf(c).some((x) => x.type === 'inactivity' || x.type === 'retention'));
  return {
    mine, A, H, myActs, due: myActs.filter(isDueNow).length, fu: myActs.filter((x) => x.state === 'followup').length, top, newToday: A.filter((o) => diff(o.created) >= -1).length,
    signals: mine.slice().sort((x, y) => y.created.localeCompare(x.created)).slice(0, 5), reengage,
  };
}

type Base = ReturnType<typeof chartBase>;
type Cv = (name: string) => string;
/** Donut of the active opportunities by type (all RMs). */
export function distOptions(base: Base, cv: Cv, opps: readonly Opportunity[], lang: Lang): ChartOptions {
  const t = (k: string) => translate(lang, k), n = TYPES.map((k) => opps.filter((x) => isActive(x) && x.type === k).length);
  return withChart(base, { type: 'donut' }, {
    series: n, labels: TYPES.map((k) => t('type.' + k)), colors: TYPES.map((k) => cv('--color-surface-' + (TYI[k] || ['', 'brand'])[1] + '-default')),
    legend: { position: 'bottom', fontSize: cv('--fs-sm') }, plotOptions: { pie: { donut: { size: '68%' } } }, stroke: { width: 2, colors: [cv('--color-surface-neutral-primary')] },
  });
}
/** Opportunities created per week over the last eight weeks (all RMs). */
export const trendWeeks = (opps: readonly Opportunity[]): number[] => { const w = [0, 0, 0, 0, 0, 0, 0, 0]; opps.forEach((x) => { const k = Math.min(7, Math.floor(-diff(x.created) / 7)); w[7 - k]++; }); return w; };
export function trendOptions(base: Base, cv: Cv, opps: readonly Opportunity[], lang: Lang): ChartOptions {
  const w = trendWeeks(opps);
  return withChart(base, { type: 'bar' }, {
    series: [{ name: translate(lang, 'home.trend'), data: w }], xaxis: { categories: w.map((_, i) => dfmt(dAdd(-7 * (7 - i)), lang).slice(0, 6)) },
    yaxis: { min: 0, forceNiceScale: true, labels: { formatter: (v: number) => Math.round(v) } }, colors: [cv('--color-surface-brand-default')], plotOptions: { bar: { borderRadius: 4, columnWidth: '50%' } },
  });
}
export { TODAY };

/** The open opportunities of the RM by priority, week by week, at most `weeks` weeks back (rule HM-04, owner 2026-11-22): each week counts the opportunities created up to the end of that week that are still open, so the last point is today's active opportunities, the same number as the card Active opportunities. The records do not keep the date an opportunity was closed, so one that is closed now is not counted in any week. */
export const PRIS = ['low', 'medium', 'high'] as const;
export interface PrioTrend { dates: string[]; series: Record<(typeof PRIS)[number], number[]> }
export function prioTrend(mine: readonly Opportunity[], weeks: number): PrioTrend {
  // the weeks before the first opportunity of the RM are not drawn (a flat zero is no information), but at least four points stay
  const open = mine.filter(isActive), first = open.reduce((m, o) => (o.created < m ? o.created : m), TODAY), span = Math.min(weeks, Math.max(4, Math.ceil(-diff(first) / 7) + 2));
  const dates = Array.from({ length: span }, (_, i) => dAdd(-7 * (span - 1 - i)));
  const series = { low: [] as number[], medium: [] as number[], high: [] as number[] };
  dates.forEach((d) => PRIS.forEach((p) => series[p].push(open.filter((o) => o.pri === p && o.created <= d).length)));
  return { dates, series };
}
/** Stacked area of the open opportunities by priority (rules HM-04, CT-01, CT-02): the colour of each priority is the one of its badge (high danger, medium warning, low neutral). */
export function prioTrendOptions(base: Base, cv: Cv, tr: PrioTrend, lang: Lang): ChartOptions {
  const t = (k: string) => translate(lang, k), col: Record<(typeof PRIS)[number], string> = { high: cv('--color-surface-danger-default'), medium: cv('--color-surface-warning-default'), low: cv('--color-surface-neutral-tertiary') };
  return withChart(base, { type: 'area', stacked: true, height: 280 }, {
    series: PRIS.map((p) => ({ name: t('pri.' + p), data: tr.series[p] })), colors: PRIS.map((p) => col[p]), legend: { show: true, position: 'bottom', fontSize: cv('--fs-sm') },
    xaxis: { categories: tr.dates.map((d) => dfmt(d, lang).slice(0, 6)), tickAmount: Math.min(6, tr.dates.length - 1) },
    yaxis: { min: 0, forceNiceScale: true, labels: { formatter: (v: number) => Math.round(v) } },
  });
}
