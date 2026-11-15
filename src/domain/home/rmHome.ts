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
  const top = A.slice().sort((x, y) => RANK[y.pri] - RANK[x.pri] || y.score - x.score).slice(0, 5);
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
