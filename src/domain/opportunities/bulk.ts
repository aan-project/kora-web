// Assign / Dismiss opportunities (prototype openAssign / asgSave / openDismiss / disSave). Pure: the caller applies the effects to the shared records and shows the toast.
import { isActive } from '../data/derive.ts';
import type { Activity, Opportunity } from '../data/types.ts';
import { inScope, type AccessFlags } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';

export interface AsgForm { ids: string[]; rm: string; err: string; touched: boolean; skip: number }
export const DIS_REASONS = ['irrelevant', 'declined', 'duplicate', 'other'] as const;
export interface DisForm { ids: string[]; reason: string; touched: boolean }

/** openAssign: only active opportunities are kept; null when none is left. */
export function asgOpen(ids: readonly string[], opps: readonly Opportunity[]): AsgForm | null {
  const act = ids.map((id) => opps.find((o) => o.id === id)).filter((o): o is Opportunity => !!o && isActive(o));
  return act.length ? { ids: act.map((o) => o.id), rm: '', err: '', touched: false, skip: ids.length - act.length } : null;
}
/** asgSave: 'asg.same' when every active selected opportunity already belongs to the RM; otherwise the new records (status new -> assigned, open activities follow). */
export function asgApply(G: Pick<AsgForm, 'ids' | 'rm'>, opps: readonly Opportunity[], acts: readonly Activity[]): { err: string; opps: Opportunity[]; acts: Activity[]; n: number } {
  const os = G.ids.map((id) => opps.find((o) => o.id === id)).filter((o): o is Opportunity => !!o && isActive(o));
  if (os.every((o) => o.rm === G.rm)) return { err: 'asg.same', opps: [...opps], acts: [...acts], n: 0 };
  const prev = new Map(os.map((o) => [opps.indexOf(o), o.rm] as const));
  const nopps = opps.map((o, i) => (prev.has(i) ? { ...o, rm: G.rm, status: o.status === 'new' ? ('assigned' as const) : o.status } : o));
  const nacts = acts.map((a) => (prev.has(a.oi) && a.state !== 'done' && a.rm === prev.get(a.oi) ? { ...a, rm: G.rm } : a));
  return { err: '', opps: nopps, acts: nacts, n: os.length };
}
/** openDismiss: active opportunities in the role's scope; null when none. */
export function disOpen(ids: readonly string[], opps: readonly Opportunity[], role: RoleKey, sessName: string | null, f: AccessFlags): DisForm | null {
  const act = ids.map((id) => opps.find((o) => o.id === id)).filter((o): o is Opportunity => !!o && isActive(o) && inScope(role, o.rm, sessName, f));
  return act.length ? { ids: act.map((o) => o.id), reason: '', touched: false } : null;
}
export function disApply(D: Pick<DisForm, 'ids' | 'reason'>, opps: readonly Opportunity[]): { opps: Opportunity[]; n: number } {
  const set = new Set(D.ids.filter((id) => { const o = opps.find((x) => x.id === id); return !!o && isActive(o); }));
  return { opps: opps.map((o) => (set.has(o.id) ? { ...o, status: 'dismissed' as const, dismissReason: D.reason } : o)), n: set.size };
}
