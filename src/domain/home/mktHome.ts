// Marketing Home: the sets and numbers (prototype mktHome / mktRail) and the options of the charts h-segperf, h-eng and h-seg.
import { withChart, type chartBase } from '../../design-system/adapters/chartBase.ts';
import type { ChartOptions } from '../../design-system/adapters/chartTypes.ts';
import { translate, type Lang } from '../../i18n';
import { dfmt as dateFmt } from '../data/format.ts';
import { TODAY, dAdd, diff } from '../data/dates.ts';
import { isActive } from '../data/derive.ts';
import type { Activity, Customer, Engagement, Opportunity, Outcome } from '../data/types.ts';
import { BRF_LIVE, type Brief, type MktStore, type Request, type Segment } from '../marketing';
import { audMatch } from '../marketing/audience.ts';
import type { SeedData } from '../data/types.ts';
import { TYPES, type RmHomeFlags } from './rmHome.ts';

type Base = ReturnType<typeof chartBase>;
type Cv = (n: string) => string;
const yi = { min: 0, forceNiceScale: true, labels: { formatter: (v: number) => Math.round(v) } };
export const SEGS3 = ['Priority', 'Affluent', 'Mass'] as const;
const doneOn = (a: Activity): string => (a as { done?: string }).done || a.due;

export interface MktSets {
  A: Opportunity[]; camp: Opportunity[]; ca: Opportunity[]; e30: number; conv: Outcome[]; amt: number; reach: number; segA: Segment[]; live: Brief[]; pr: Request[];
  byT: { k: string; cs: Customer[] }[]; fin: Brief[]; pipe: Brief[]; reqs: Request[];
}
export function mktSets(D: SeedData, mkt: MktStore, f: RmHomeFlags): MktSets {
  const A = f.noopp ? [] : D.OPPS.filter(isActive), camp = f.noopp ? [] : D.OPPS.filter((o) => o.type === 'campaign'), ca = camp.filter(isActive);
  const e30 = D.ENG.filter((e) => diff(e.date) >= -30 && diff(e.date) <= 0).length + D.ACTS.filter((a) => a.state === 'done' && diff(doneOn(a)) >= -30).length;
  const conv = D.OUTS.filter((o) => o.key === 'converted'), amt = conv.reduce((n, o) => n + (o.amt || 0), 0);
  const byT = TYPES.map((k) => ({ k: k as string, cs: D.CUS.filter((c) => A.some((o) => o.cid === c.id && o.type === k)) })).sort((x, y) => y.cs.length - x.cs.length);
  const live = (BRF_LIVE as readonly string[]);
  return {
    A, camp, ca, e30, conv, amt, reach: new Set(A.map((o) => o.cid)).size, segA: mkt.segs.filter((x) => x.status === 'active'), live: mkt.briefs.filter((b) => live.includes(b.status)), pr: mkt.reqs.filter((r) => r.status === 'submitted'), byT,
    fin: mkt.briefs.filter((b) => b.status === 'rejected').concat(mkt.briefs.filter((b) => b.status === 'draft')),
    pipe: mkt.briefs.filter((b) => b.status !== 'cancelled').sort((x, y) => live.indexOf(x.status) - live.indexOf(y.status) || x.start.localeCompare(y.start)),
    reqs: mkt.reqs.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 4),
  };
}
export const segCounts = (cs: readonly Customer[]): string => SEGS3.map((x) => x + ' ' + cs.filter((c) => c.seg === x).length).join(' · ');

export interface BriefView { audience: number; req: Request | undefined; p: number; whenKey: 'in' | 'left' | 'done'; whenN: number; today: boolean; start: string; end: string }
/** Numbers of a campaign row (prototype BriefRow). */
export function briefView(b: Brief, D: SeedData, mkt: MktStore): BriefView {
  const sg = mkt.segs.find((x) => x.id === b.seg), len = Math.max(1, diff(b.end) - diff(b.start)), p = Math.max(0, Math.min(100, Math.round(-diff(b.start) / len * 100)));
  const today = TODAY;
  return {
    audience: sg ? audMatch(sg.crit, sg.inc, D, 'en').length : 0, req: mkt.reqs.find((r) => r.id === b.reqId), p,
    whenKey: b.start > today ? 'in' : b.end >= today ? 'left' : 'done', whenN: b.start > today ? diff(b.start) : diff(b.end), today: b.start <= today && b.end >= today, start: b.start, end: b.end,
  };
}

export interface MktRailSets { L: Brief[]; dr: Brief[]; rj: Brief[]; pr: Request[]; idle: Segment[] }
export function mktRailSets(mkt: MktStore, sel: string): MktRailSets {
  const used = new Set(mkt.briefs.filter((b) => b.status !== 'cancelled').map((b) => b.seg));
  return {
    L: mkt.briefs.filter((b) => b.status !== 'cancelled' && b.start <= sel && b.end >= sel).sort((x, y) => x.end.localeCompare(y.end)),
    dr: mkt.briefs.filter((b) => b.status === 'draft'), rj: mkt.briefs.filter((b) => b.status === 'rejected'), pr: mkt.reqs.filter((r) => r.status === 'submitted'),
    idle: mkt.segs.filter((s) => s.status === 'active' && !used.has(s.id)),
  };
}

const col = (cv: Cv, n: string) => cv('--color-surface-' + n + '-default');
const G: Record<string, string[]> = { pos: ['interested', 'converted'], mid: ['need_info', 'follow_up'], neg: ['no_response', 'not_interested'] };
export function segPerfOptions(base: Base, cv: Cv, D: SeedData, lang: Lang): ChartOptions {
  const t = (k: string) => translate(lang, k), neu = cv('--color-surface-neutral-tertiary'), seg = (cid: string) => (D.CUS.find((c) => c.id === cid) as Customer).seg;
  const cnt = (x: string, ks: string[]) => { let n = 0; D.ENG.forEach((e: Engagement) => { if (ks.includes(e.out) && seg(e.cid) === x) n++; }); D.ACTS.forEach((a) => { if (a.state === 'done' && ks.includes(a.outcome) && seg(D.OPPS[a.oi].cid) === x) n++; }); return n; };
  return withChart(base, { type: 'bar', stacked: true }, {
    series: [['pos', 'mh.pos'], ['mid', 'mh.mid'], ['neg', 'mh.neg']].map((x) => ({ name: t(x[1]), data: SEGS3.map((g) => cnt(g, G[x[0]])) })), xaxis: { categories: [...SEGS3] },
    colors: [col(cv, 'success'), col(cv, 'info'), neu], plotOptions: { bar: { borderRadius: 4, columnWidth: '45%' } }, legend: { position: 'bottom', fontSize: cv('--fs-sm') }, yaxis: yi,
  });
}
export function segOptions(base: Base, cv: Cv, D: SeedData, lang: Lang): ChartOptions {
  const t = (k: string) => translate(lang, k), neu = cv('--color-surface-neutral-tertiary'), seg = (cid: string) => (D.CUS.find((c) => c.id === cid) as Customer).seg;
  return withChart(base, { type: 'bar', stacked: true }, {
    series: TYPES.map((k) => ({ name: t('type.' + k), data: SEGS3.map((s) => D.OPPS.filter((o) => isActive(o) && o.type === k && seg(o.cid) === s).length) })), xaxis: { categories: [...SEGS3] },
    colors: [col(cv, 'brand'), col(cv, 'secondary'), col(cv, 'success'), col(cv, 'warning'), neu], plotOptions: { bar: { borderRadius: 4, columnWidth: '45%' } }, legend: { position: 'bottom', fontSize: cv('--fs-sm') }, yaxis: yi,
  });
}
export function engWeeks(D: SeedData): number[] {
  const w = new Array<number>(12).fill(0), add = (d: string) => { const k = Math.floor(-diff(d) / 7); if (k >= 0 && k < 12) w[11 - k]++; };
  D.ENG.forEach((e) => add(e.date)); D.ACTS.forEach((a) => { if (a.state === 'done') add(doneOn(a)); });
  return w;
}
export function engOptions(base: Base, cv: Cv, D: SeedData, lang: Lang): ChartOptions {
  const w = engWeeks(D);
  return withChart(base, { type: 'area' }, {
    series: [{ name: translate(lang, 'an.k.eng'), data: w }], xaxis: { categories: w.map((_, i) => dateFmt(dAdd(-7 * (11 - i)), lang).slice(0, 6)), tickAmount: 6 },
    colors: [col(cv, 'brand')], stroke: { curve: 'straight', width: 2 }, fill: { type: 'solid', opacity: 0.12 }, yaxis: yi,
  });
}
