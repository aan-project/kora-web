// Recommendation decisions (prototype rxSelect / rxNoSave): selecting a recommendation prefills a pending selection that the RM must still confirm in Take Action;
// "no recommendation" records why none is used and moves the opportunity on. Pure: the caller applies the result to the shared records.
import { TODAY } from '../data/dates.ts';
import type { Activity, Opportunity } from '../data/types.ts';
import type { RxResult } from './engine.ts';
import { rxSnap, type RxSel } from './seed.ts';

export type RxErrCode = 'unauth' | 'gone' | 'stale' | 'over';
export type RxSelectResult = { kind: 'err'; err: RxErrCode } | { kind: 'noact' } | { kind: 'ok'; sel: RxSel };
export interface RxSelectCtx { canSelect: boolean; rxdeny: boolean; canTake: boolean; by: string }
/** Validation order equals the prototype: permission / scenario, open opportunity, still ranked, balance fresh, plan within the available amount. */
export function rxSelectPlan(ids: readonly string[], R: RxResult, c: RxSelectCtx): RxSelectResult {
  if (!c.canSelect || c.rxdeny) return { kind: 'err', err: 'unauth' };
  if (!c.canTake) return { kind: 'noact' };
  const rs = ids.map((id) => R.ranked.find((r) => r.id === id));
  if (rs.some((r) => !r)) return { kind: 'err', err: 'gone' };
  const ok = rs as NonNullable<(typeof rs)[number]>[];
  if (R.x.stale && ok.some((r) => r.amt != null)) return { kind: 'err', err: 'stale' };
  const tot = ok.reduce((n, r) => n + (r.amt || 0), 0);
  if (tot > R.x.avail + 1e-9) return { kind: 'err', err: 'over' };
  return { kind: 'ok', sel: { recIds: [...ids], snap: ok.map(rxSnap), status: 'pending', by: c.by, at: TODAY, actId: '' } };
}
export const RX_NR = ['liquidity', 'unsuitable', 'declined', 'verify', 'later', 'none'] as const;
export interface NoRecForm { reason: string; note: string; fu: string; touched: boolean }
export const emptyNoRec = (reason = ''): NoRecForm => ({ reason, note: '', fu: '', touched: false });
/** Field errors shown once the form was touched (i18n keys; '' = none). */
export function noRecErrors(N: NoRecForm): { reason: string; fu: string; note: string } {
  return { reason: N.touched && !N.reason ? 'v.req' : '', fu: N.touched && N.reason === 'later' ? (!N.fu ? 'v.req' : N.fu < TODAY ? 'v.fudate' : '') : '', note: N.note.length > 300 ? 'v.max' : '' };
}
export const noRecValid = (N: NoRecForm): boolean => !!N.reason && N.note.length <= 300 && !(N.reason === 'later' && (!N.fu || N.fu < TODAY));
export interface NoRecEffect { status: string; dismissReason?: string; dec: { reason: string; note: string; fu: string; by: string; at: string }; followUp: Omit<Activity, 'id'> | null; dropSel: boolean }
/** What saving the form does (the caller applies it): the decision record, the new opportunity status, an optional follow-up activity, and whether an unconfirmed selection is dropped. */
export function noRecEffect(o: Opportunity, oi: number, N: NoRecForm, by: string, fuTitle: string, hasUnconfirmedSel: boolean): NoRecEffect {
  const dismiss = ['declined', 'unsuitable', 'none'].includes(N.reason);
  const status = dismiss ? 'dismissed' : o.status === 'new' || o.status === 'assigned' ? 'in_progress' : o.status;
  return {
    status, dismissReason: dismiss ? N.reason : undefined, dropSel: hasUnconfirmedSel,
    dec: { reason: N.reason, note: N.note.trim(), fu: N.reason === 'later' ? N.fu : '', by, at: TODAY },
    followUp: N.reason === 'later' ? { oi, ch: o.ch === 'meeting' ? 'phone' : o.ch, due: N.fu, at: '09:00', state: 'followup', title: fuTitle, kind: '', notes: N.note.trim(), rm: o.rm, created: TODAY, outcome: '' } : null,
  };
}
