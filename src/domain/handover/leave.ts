// Who is away, and what was handed over because of it (rules HO-01 to HO-04, owner decision 2026-12-08). Pure except load / save.
// The Administrator enters an absence; the handover records live beside it in one JSON under `kora.react.leave`. In production the absences come from the HR system.
import { readJSON, removeKey, writeJSON } from '../../lib/reactStorage.ts';

export const LEAVE_KEY = 'leave';
export const AWAY_TYPES = ['leave', 'sick', 'permit'] as const;
export type AwayType = (typeof AWAY_TYPES)[number];
export interface Absence { id: string; rm: string; type: AwayType; from: string; to: string }
export type RejectKind = 'move' | 'explain';
export interface Handover {
  act: string; from: string; /** the owner of the opportunity when the task was handed over: a change of it means the Branch Manager assigned it again */ owner: string; to: string;
  due: string; at: string; wasDue: string; wasAt: string; made: string; status: 'active' | 'rejected' | 'none' | 'closed'; /** who refused it and must not get it again */ no: string[];
  /** the substitute gave it another date or time: it is theirs to keep */ touched?: boolean;
  rej?: { by: string; kind: RejectKind; why: string; at: string }; dec?: { by: string; at: string; why?: string; to?: string };
}
export interface LeaveState { v: 1; absences: Absence[]; items: Handover[] }

export const emptyLeave = (): LeaveState => ({ v: 1, absences: [], items: [] });
const isDate = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const STATUS = ['active', 'rejected', 'none', 'closed'];
/** Any stored value becomes a valid state (a damaged or newer one is ignored and never breaks the app). */
export function cleanLeave(raw: unknown): LeaveState {
  const s = emptyLeave(); if (!raw || typeof raw !== 'object') return s; const r = raw as Partial<LeaveState>;
  if (r.v !== 1) return s;
  if (Array.isArray(r.absences)) s.absences = r.absences.filter((a): a is Absence => !!a && typeof a.id === 'string' && typeof a.rm === 'string' && (AWAY_TYPES as readonly string[]).includes(a.type) && isDate(a.from) && isDate(a.to));
  if (Array.isArray(r.items)) s.items = r.items.filter((h): h is Handover => !!h && typeof h.act === 'string' && typeof h.from === 'string' && typeof h.to === 'string' && isDate(h.due) && STATUS.includes(h.status) && Array.isArray(h.no));
  return s;
}
export const loadLeave = (): LeaveState => cleanLeave(readJSON<unknown>(LEAVE_KEY, null));
export const saveLeave = (s: LeaveState): void => { writeJSON(LEAVE_KEY, s); };
export const clearLeave = (): void => removeKey(LEAVE_KEY);

/** Monday to Friday (as the working days of an execution request, rule XR-08; bank holidays are a production item). */
export const isWorkingDay = (iso: string): boolean => { const d = new Date(iso + 'T00:00:00Z').getUTCDay(); return d !== 0 && d !== 6; };
export const absenceOn = (s: LeaveState, rm: string, iso: string): Absence | undefined => s.absences.find((a) => a.rm === rm && a.from <= iso && iso <= a.to);
export const isAway = (s: LeaveState, rm: string, iso: string): boolean => !!absenceOn(s, rm, iso);

export function absenceErr(a: Omit<Absence, 'id'>, s: LeaveState, ignoreId?: string): '' | 'ab.err.req' | 'ab.err.order' | 'ab.err.overlap' {
  if (!a.rm || !(AWAY_TYPES as readonly string[]).includes(a.type) || !isDate(a.from) || !isDate(a.to)) return 'ab.err.req';
  if (a.to < a.from) return 'ab.err.order';
  return s.absences.some((x) => x.id !== ignoreId && x.rm === a.rm && x.from <= a.to && a.from <= x.to) ? 'ab.err.overlap' : '';
}

/** A corrected or deleted absence gives back what is no longer covered: untouched handovers dated today or later. A planned return of the person gives nothing back. */
function giveBack(s: LeaveState, today: string): { state: LeaveState; back: Handover[] } {
  const back = s.items.filter((h) => (h.status === 'active' || h.status === 'none') && !h.rej && !h.dec && !h.touched && h.wasDue >= today && !isAway(s, h.from, h.wasDue));
  return { state: { ...s, items: s.items.filter((h) => !back.includes(h)) }, back };
}
export function saveAbsence(s: LeaveState, a: Omit<Absence, 'id'> & { id?: string }, today: string): { state: LeaveState; back: Handover[] } {
  const next = s.absences.reduce((n, x) => Math.max(n, Number(x.id.replace(/\D/g, '')) || 0), 0) + 1;
  const rec: Absence = { id: a.id || 'ABS-' + String(next).padStart(3, '0'), rm: a.rm, type: a.type, from: a.from, to: a.to };
  const absences = a.id ? s.absences.map((x) => (x.id === a.id ? rec : x)) : [...s.absences, rec];
  return a.id ? giveBack({ ...s, absences }, today) : { state: { ...s, absences }, back: [] };
}
export const removeAbsence = (s: LeaveState, id: string, today: string): { state: LeaveState; back: Handover[] } => giveBack({ ...s, absences: s.absences.filter((x) => x.id !== id) }, today);
