// Branch Manager Home: the sets and numbers (prototype supHome / supRem) and the `h-status` chart options.
import { withChart, type chartBase } from '../../design-system/adapters/chartBase.ts';
import type { ChartOptions } from '../../design-system/adapters/chartTypes.ts';
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { STS } from '../badgeMaps.ts';
import { diff } from '../data/dates.ts';
import { RANK, SORD, aStatus, isActive } from '../data/derive.ts';
import type { Activity, Opportunity, Outcome } from '../data/types.ts';
import type { MktStore, Request } from '../marketing';
import type { RmHomeFlags } from './rmHome.ts';
import { srWork, type SrRule } from '../rules/index.ts';

export interface SupFlags extends RmHomeFlags { noteam?: boolean }
/** Prototype SFO.noacthi: an active high-priority opportunity without any activity. */
export const noActHi = (o: Opportunity, opps: readonly Opportunity[], acts: readonly Activity[]): boolean => isActive(o) && o.pri === 'high' && !acts.some((a) => a.oi === opps.indexOf(o));
export const teamOf = (members: readonly string[], f: { noteam?: boolean }): readonly string[] => (f.noteam ? members.filter((m) => m !== 'Maya Putri' && m !== 'Dewi Lestari') : members);

/** Rule RL-02 (owner decision 2026-11-01): the Branch Manager Home counts the proposals of the person who is signed in. `waiting` (proposed, or approved and waiting for an Administrator to publish) and `rejected` are open proposals (a new rule or a revision of a published one) that the person owns,
 *  `draft` the drafts not yet proposed, `published` the rules the person owns that went live (active, scheduled or paused). Only data that exists: the rule store; nothing here changes a rule or its evaluation. */
export interface SupProposals { waiting: number; rejected: number; draft: number; published: number }
export function supProposals(rules: readonly SrRule[], me: string): SupProposals {
  const n: SupProposals = { waiting: 0, rejected: 0, draft: 0, published: 0 };
  for (const r of rules) {
    const w = srWork(r);
    if (w && w.owner === me) { if (w.status === 'proposed' || w.status === 'approved') n.waiting++; else if (w.status === 'rejected') n.rejected++; else if (w.status === 'draft') n.draft++; }
    if (r.owner === me && (r.status === 'active' || r.status === 'scheduled' || r.status === 'paused')) n.published++;
  }
  return n;
}

export interface SupSets {
  mem: readonly string[]; allT: Opportunity[]; A: Opportunity[]; H: Opportunity[]; acts: Activity[]; due: number; over: Activity[]; conv: number; hpNo: Opportunity[]; pend: Request[]; top: Opportunity[];
  load: { rm: string; o: Opportunity[]; a: Activity[] }[]; maxLoad: number; signals: Opportunity[];
}
export function supSets(members: readonly string[], team: string, opps: readonly Opportunity[], acts: readonly Activity[], outs: readonly Outcome[], mkt: MktStore, f: SupFlags): SupSets {
  const mem = teamOf(members, f), allT = f.noopp ? [] : opps.filter((o) => mem.includes(o.rm)), A = allT.filter(isActive), H = A.filter((o) => o.pri === 'high');
  const openActs = f.noact ? [] : acts.filter((a) => mem.includes(a.rm) && a.state !== 'done'), over = openActs.filter((a) => aStatus(a) === 'overdue');
  const load = mem.map((rm) => ({ rm, o: A.filter((x) => x.rm === rm), a: openActs.filter((x) => x.rm === rm) }));
  return {
    mem, allT, A, H, acts: openActs, due: openActs.filter((a) => diff(a.due) <= 0).length, over, conv: outs.filter((x) => x.key === 'converted' && mem.includes(opps[x.oi].rm)).length,
    hpNo: A.filter((o) => noActHi(o, opps, acts)).sort((x, y) => y.score - x.score), pend: mkt.reqs.filter((r) => r.team === team && r.status === 'submitted'),
    top: A.slice().sort((x, y) => RANK[y.pri] - RANK[x.pri] || y.score - x.score), load, maxLoad: Math.max(1, ...load.map((r) => r.o.length)),
    signals: allT.slice().sort((x, y) => y.created.localeCompare(x.created)).slice(0, 5),
  };
}
type Base = ReturnType<typeof chartBase>;
const yi = { min: 0, forceNiceScale: true, labels: { formatter: (v: number) => Math.round(v) } };
/** Opportunities by status for the team (prototype homeChart 'h-status'). */
export function statusOptions(base: Base, cv: (n: string) => string, mem: readonly string[], opps: readonly Opportunity[], lang: Lang): ChartOptions {
  const col = (n: string) => cv('--color-surface-' + n + '-default'), neu = cv('--color-surface-neutral-tertiary'), ks = Object.keys(SORD);
  return withChart(base, { type: 'bar' }, {
    series: [{ name: translate(lang, 'an.s.opps'), data: ks.map((k) => opps.filter((o) => mem.includes(o.rm) && o.status === k).length) }], xaxis: { categories: ks.map((k) => translate(lang, 'os.' + k)) },
    colors: ks.map((k) => (STS[k][0] === 'neutral' ? neu : col(STS[k][0]))), plotOptions: { bar: { distributed: true, borderRadius: 4, columnWidth: '50%' } }, legend: { show: false }, yaxis: yi,
  });
}
