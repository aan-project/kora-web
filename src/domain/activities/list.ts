// Activities list model (prototype aStatus / aBase / inTab / alist / aConf / aStats / statOn('a') / applyStat('a') / ui.a). Pure: language, role, flags and data are passed in.
// Sorting and paging of the visible rows belong to the DataTable adapter (or, without it, to the plain page slice).
import { diff } from '../data/dates.ts';
import { oTitle } from '../data/format.ts';
import type { Activity, Customer, Opportunity, Outcome } from '../data/types.ts';
import { aTitle } from '../home/util.ts';
import { pctOf } from '../ids.ts';
import type { Lang } from '../../i18n';
import { inScope, type AccessFlags } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';

/** The columns after Activity, in order: Status sits next to Opportunity so it is seen at once (owner decision 2026-11-10). */
export const ACOLS = ['cust', 'opp', 'status', 'out', 'ch', 'due'] as const;   // Outcome sits after Status (rule AO-01, 2026-12-02)
export type ACol = (typeof ACOLS)[number];
export const ACH: Record<ACol, string> = { cust: 'tbl.customer', opp: 'col.opp', ch: 'col.ch', due: 'col.due', status: 'tbl.status', out: 'out.outcome' };
export const AFIELDS = ['act', 'cust', 'opp', 'id'] as const;
export type AField = (typeof AFIELDS)[number];
export const ATABS = ['tasks', 'done'] as const;   // AS-01 (2026-12-01): everything that still needs the RM (open, follow-up and overdue) is one group, My Tasks; there is no Follow-ups or Overdue tab or card
export type ATab = (typeof ATABS)[number];
export interface ActFilters { ch: string; type: string; due: string; out: string }
/** `all` = every status in one list (the status cards narrow it, Activities has no tabs since 2.46) */ export type ATabSel = ATab | 'all';
export interface ActListState { tab: ATabSel; q: string; field: AField; f: ActFilters; cols: Record<ACol, boolean>; sel: ReadonlySet<string>; page: number; rpp: number; order: readonly [string, 'asc' | 'desc'] }
export const emptyActFilters = (): ActFilters => ({ ch: '', type: '', due: '', out: '' });
export const defaultActCols = (): Record<ACol, boolean> => ({ cust: true, opp: true, ch: true, due: true, status: true, out: true });
export const initialActList = (): ActListState => ({ tab: 'all', q: '', field: 'act', f: emptyActFilters(), cols: defaultActCols(), sel: new Set(), page: 1, rpp: 10, order: ['status', 'asc'] });

export type AStatus = 'done' | 'overdue' | 'open' | 'followup';
export const aStatus = (a: Pick<Activity, 'state' | 'due'>): AStatus => (a.state === 'done' ? 'done' : diff(a.due) < 0 ? 'overdue' : a.state);
export const AORD: Record<AStatus, number> = { overdue: 1, open: 2, followup: 3, done: 4 };
/** The status written on a row (rule AS-03, 2026-12-01): a follow-up that is past its date is a Late follow-up, an open activity past its date is Overdue; the counts still use `aStatus` (both are Overdue there). */
export type ABadge = AStatus | 'lateFollowup';
export const aBadge = (a: Pick<Activity, 'state' | 'due'>): ABadge => (aStatus(a) === 'overdue' && a.state === 'followup' ? 'lateFollowup' : aStatus(a));
/** Sort order of the status column: Overdue, Late follow-up, Open, Follow-up, Completed. */
export const ABORD: Record<ABadge, number> = { overdue: 1, lateFollowup: 1.5, open: 2, followup: 3, done: 4 };
/** A tab remembered before 2026-12-01 (LS-01) or in a link: `fu` (Follow-ups) and `over` (Overdue) are now part of `tasks` (AS-01). */
export const normTab = (tab: string): ATabSel => (tab === 'fu' || tab === 'over' ? 'tasks' : (tab as ATabSel));
export const inTab = (a: Activity, tab: ATabSel): boolean => { const x = aStatus(a), t = normTab(tab); return t === 'all' ? true : t === 'tasks' ? x !== 'done' : x === 'done'; };

export interface ActListFlags { empty?: boolean; conflict?: boolean }
/** Activities the role may see (prototype aBase; empty when the "no activity" scenario is on). */
export function aBase(acts: readonly Activity[], role: RoleKey, sessName: string | null, fx: ActListFlags, af: AccessFlags = {}): Activity[] {
  return fx.empty ? [] : acts.filter((a) => inScope(role, a.rm, sessName, af));
}
/** Ids flagged by the "assignment conflict" scenario: the first two open (not done) activities (prototype aConf). */
export const aConf = (base: readonly Activity[], on: boolean): string[] => (on ? base.filter((a) => a.state !== 'done').slice(0, 2).map((a) => a.id) : []);

export interface ActListEnv { opps: readonly Opportunity[]; customers: readonly Customer[]; lang: Lang; /** the recorded outcomes (rule AO-01); absent: no row has one */ outs?: readonly Outcome[] }
/** Rule AO-01: the outcome of a completed task: the one recorded for it, else the one written on the task; empty while the task is not completed. */
export const actOutcome = (a: Pick<Activity, 'id' | 'state' | 'outcome'>, outs: readonly Pick<Outcome, 'aid' | 'key'>[] | undefined): string => (a.state !== 'done' ? '' : outs?.find((z) => z.aid === a.id)?.key ?? a.outcome ?? '');
/** Filtered rows (prototype alist). */
export function alist(base: readonly Activity[], A: ActListState, env: ActListEnv, noresult = false): Activity[] {
  if (noresult) return [];
  const q = A.q.trim().toLowerCase(), F = A.f;
  return base.filter((a) => {
    const o = env.opps[a.oi]!, c = env.customers.find((z) => z.id === o.cid) as Customer, d = diff(a.due);
    const fv = { act: aTitle(a, env.lang), cust: c.name, opp: oTitle(o, env.lang), id: a.id }[A.field];
    if (!inTab(a, A.tab)) return false;
    if (q && !String(fv).toLowerCase().includes(q)) return false;
    return (!F.ch || a.ch === F.ch) && (!F.type || o.type === F.type) && (!F.due || (F.due === 'today' ? d === 0 : d >= 0 && d <= 7)) && (!F.out || actOutcome(a, env.outs) === F.out);
  });
}
export const aFc = (A: ActListState): number => Object.values(A.f).filter(Boolean).length;
export const actStatOn = (A: ActListState, key: string): boolean => key !== 'all' && normTab(A.tab) === key;
/** Stat card click (prototype applyStat('a', key)): "all" clears search and filters, other cards switch tab. */
export function applyActStat(A: ActListState, key: string): ActListState {
  if (key === 'all') return { ...A, page: 1, q: '', f: emptyActFilters(), tab: 'all' };
  return { ...A, page: 1, tab: normTab(A.tab) === key ? 'all' : (key as ATab) };
}
export interface ActStat { k: string; on: boolean; icon: string; intent: string; n: number; labelKey: string; pct: number }
export function actStatItems(base: readonly Activity[], A: ActListState): ActStat[] {
  const n = base.length, c = (k: AStatus) => base.filter((a) => aStatus(a) === k).length, o = n - c('done'), d = c('done'), on = (k: string) => actStatOn(A, k);
  return [
    { k: 'a:all', on: false, icon: 'space_dashboard', intent: 'brand', n, labelKey: 'stat.total', pct: 100 },
    { k: 'a:tasks', on: on('tasks'), icon: 'assignment', intent: 'info', n: o, labelKey: 'act.tab.tasks', pct: pctOf(o, n) },
    { k: 'a:done', on: on('done'), icon: 'task_alt', intent: 'success', n: d, labelKey: 'act.tab.done', pct: pctOf(d, n) },
  ];
}
/** Tab counts (prototype actView cnt). */
export function actCounts(base: readonly Activity[]): Record<ATab, number> {
  const cnt: Record<ATab, number> = { tasks: 0, done: 0 };
  base.forEach((a) => { cnt[aStatus(a) === 'done' ? 'done' : 'tasks']++; });
  return cnt;
}
