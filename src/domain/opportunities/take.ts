// Take Action (prototype initTake / takeErr / rxOpenTake / the checks and effects of 'tconfirm'). Pure: the caller applies the effect to the shared records.
import { diff, TODAY } from '../data/dates.ts';
import { oWhat } from '../data/format.ts';
import type { Activity, Channel, Opportunity } from '../data/types.ts';
import type { Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { rxTitle, type Product, type RxSel } from '../rx';
import type { RxResult } from '../rx';
import { nextActId } from '../ids.ts';
import { srWhy } from '../rules/eval.ts';

export interface TakeForm {
  oid: string; action: string; ch: string; dt: string; rm: string; notes: string; /** the duration in minutes chosen by the RM (rule SM-01); absent = the default of the channel */ dur?: number; touched: boolean; busy: boolean; err: string; done: string | null; recIds?: string[];
  /** the channel and the time suggested from the response history of the customer (rule RS-09); only set when there is a pattern */ sug?: { ch: string; at: string };
  /** rule OS-02: the id of the open activity this form changes (Change next step); absent = a new activity */ editId?: string;
}
export const TAKE_CH = ['phone', 'whatsapp', 'email'] as const;
/** Rule OS-02: the open activity of an opportunity (open or follow-up), if it has one. */
export const openActOf = (o: Pick<Opportunity, 'id'>, opps: readonly Pick<Opportunity, 'id'>[], acts: readonly Activity[]): Activity | undefined => { const oi = opps.findIndex((x) => x.id === o.id); return oi < 0 ? undefined : acts.find((a) => a.oi === oi && a.state !== 'done'); };
/** Rule OS-02: the form of Change next step: filled from the open activity, saving it changes that activity. */
export const editTake = (T: TakeForm, a: Activity): TakeForm => ({ ...T, action: a.title, ch: a.ch, dt: a.due + 'T' + (a.at || '13:00'), rm: a.rm, notes: a.notes, editId: a.id, ...(a.dur ? { dur: a.dur } : {}) });
export const initTake = (o: Opportunity, lang: Lang): TakeForm => ({ oid: o.id, action: oWhat(o, lang), ch: o.ch === 'meeting' ? 'phone' : o.ch, dt: (diff(o.due) < 0 ? TODAY : o.due) + 'T13:00', rm: o.rm, notes: '', touched: false, busy: false, err: '', done: null });
/** Rule RC-12: the standard note plus the talking points of the selected candidates of a rule. Text the RM already typed (`current` differs from the standard note and is not empty) is never overwritten; without talking points the note is as it was. Cut to the 300 characters of the field. */
export function takeTalk(base: string, current: string, tps: readonly string[]): string {
  if (!tps.length) return current;
  if (current.trim() && current !== base) return current;
  return [base, ...tps].filter(Boolean).join(' ').slice(0, 300);
}
/** The form opened from a pending recommendation selection (prototype rxOpenTake). */
export function takeFromSel(o: Opportunity, sel: RxSel, R: Pick<RxResult, 'all'>, opps: readonly Opportunity[], catalog: readonly Product[], lang: Lang, t: (k: string) => string): TakeForm {
  const T = initTake(o, lang);
  T.recIds = sel.recIds.slice();
  T.action = sel.snap.map((s) => rxTitle(s, opps, catalog, lang)).join(' + ').slice(0, 300);
  const r0 = R.all.find((r) => r.id === sel.recIds[0]);
  if (r0 && (TAKE_CH as readonly string[]).includes(r0.ch)) T.ch = r0.ch;
  const base = fill(t('rx.take.notes'), { id: sel.recIds.join(', ') }).slice(0, 300);
  const tps = sel.recIds.map((id) => R.all.find((r) => r.id === id)).filter((r) => r && r.rc && r.tp).map((r) => srWhy({ why: (r as { tp: string }).tp }, o.src?.F ?? {}, false, lang));
  T.notes = takeTalk(base, base, tps);
  return T;
}
/** Field errors (i18n keys; absent = fine). */
export function takeErr(T: Pick<TakeForm, 'action' | 'dt' | 'rm' | 'notes'>): { action?: string; dt?: string; rm?: string; notes?: string } {
  const e: { action?: string; dt?: string; rm?: string; notes?: string } = {}, m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(T.dt || '');
  if (!T.action.trim()) e.action = 'v.req';
  if (!T.dt) e.dt = 'v.req'; else if (!m || isNaN(Date.parse(T.dt)) || m[1]! < TODAY) e.dt = 'v.date';
  if (!T.rm) e.rm = 'v.req';
  if (T.notes.length > 300) e.notes = 'v.max';
  return e;
}
export const takeValid = (T: Pick<TakeForm, 'action' | 'dt' | 'rm' | 'notes'>): boolean => Object.keys(takeErr(T)).length === 0;
export interface TakeFx { duplicate: boolean; conflict: boolean; assign: boolean }
/** The server-side checks of the save (prototype api('take-action') callback): the error code, or null when the save may go ahead. */
export function takeCheck(T: Pick<TakeForm, 'oid' | 'ch' | 'rm' | 'dt' | 'editId'>, opps: readonly Opportunity[], acts: readonly Activity[], fx: TakeFx): string | null {
  const oi = opps.findIndex((x) => x.id === T.oid);
  if (fx.duplicate || acts.some((a) => a.oi === oi && a.state !== 'done' && a.id !== T.editId)) return 'duplicate';   // rule OS-02: one open activity per opportunity; the form changes it (editId) or the opportunity has none
  if (fx.conflict) return 'conflict';   // only the scenario (the server refuses): a real overlap is a warning in the drawer, never a block (rule SM-02, owner 2026-11-24)
  if (fx.assign) return 'assign';
  return null;
}
/** Will a confirm with recommendations still be possible: the scenario, the selection and the products' availability (prototype 'gone' check). */
export const takeGone = (gone: boolean, sel: RxSel | undefined, catalog: readonly Product[]): boolean => gone || !sel || sel.snap.some((z) => z.code && !catalog.find((p) => p.code === z.code)?.avail);
export interface TakeEffect { act: Activity; status: string; rm: string; sel: RxSel | null; /** rule OS-02: the activity as it was, when this save changed it instead of creating one */ before?: Activity }
/** What a successful save does: the new activity, the opportunity's next status and owner, and the confirmed selection. */
export function takeEffect(T: TakeForm, o: Opportunity, oi: number, acts: readonly Activity[], sel: RxSel | undefined, /** HO-05: the task is handed to a substitute: the opportunity keeps its owner */ handed = false): TakeEffect {
  const before = T.editId ? acts.find((a) => a.id === T.editId) : undefined;   // rule OS-02: Change next step changes this activity, it never makes a second one
  const id = before ? before.id : nextActId(acts);
  const dur = T.dur ? { dur: T.dur } : {};
  const act: Activity = before
    ? (() => { const { dur: _d, ...rest } = before; return { ...rest, ch: T.ch as Channel, due: T.dt.slice(0, 10), at: T.dt.slice(11), title: T.action.trim(), notes: T.notes, rm: T.rm, ...dur }; })()
    : { id, oi, ch: T.ch as Channel, due: T.dt.slice(0, 10), at: T.dt.slice(11), state: 'open', title: T.action.trim(), notes: T.notes, rm: T.rm, created: TODAY, outcome: '', ...dur };
  const withSel = !!T.recIds && !!sel;
  if (withSel) { act.recIds = T.recIds!.slice(); act.exp = sel!.snap; }
  return { act, status: o.status === 'new' ? 'in_progress' : o.status, rm: handed ? o.rm : T.rm, sel: withSel ? { ...sel!, status: 'confirmed', actId: id } : null, ...(before ? { before } : {}) };
}
