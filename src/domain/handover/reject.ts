// Refusing a handover and the decision of the Branch Manager (rules HO-07, HO-08, owner decision 2026-12-08, flow B). Pure.
import { absenceOn, isWorkingDay, type Handover, type LeaveState, type RejectKind } from './leave.ts';
import { hoRank, hoSlot, hoTeam, type HoCtx } from './plan.ts';

export type HoErr = 'ho.err.why' | 'ho.err.kind' | 'ho.err.rm' | 'ho.err.state';
export type HoCmd = { ok: true; state: LeaveState } | { ok: false; err: HoErr };
export const HO_WHY_MAX = 300;
const addDay = (iso: string): string => new Date(Date.parse(iso + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
const itemOf = (s: LeaveState, actId: string): Handover | undefined => s.items.find((h) => h.act === actId && h.status !== 'closed' && h.status !== 'none');
const whyOk = (why: string): boolean => why.trim().length > 0 && why.trim().length <= HO_WHY_MAX;
const put = (s: LeaveState, h: Handover): HoCmd => ({ ok: true, state: { ...s, items: s.items.map((x) => (x.act === h.act && x.status !== 'closed' ? h : x)) } });

/** The person who has the task may refuse it, once per decision: after the Branch Manager answered their reason they cannot refuse that task again. */
export const hoMayReject = (s: LeaveState, actId: string, by: string): boolean => {
  const h = itemOf(s, actId);
  return !!h && h.status === 'active' && h.to === by && !(h.dec && h.rej?.by === by);
};
export function hoReject(s: LeaveState, actId: string, by: string, kind: RejectKind | '', why: string, today: string): HoCmd {
  if (!hoMayReject(s, actId, by)) return { ok: false, err: 'ho.err.state' };
  if (!kind) return { ok: false, err: 'ho.err.kind' };
  if (!whyOk(why)) return { ok: false, err: 'ho.err.why' };
  const { dec: _old, ...h } = itemOf(s, actId)!;
  return put(s, { ...h, status: 'rejected', rej: { by, kind, why: why.trim(), at: today } });
}

/** Who else could do the task, and when: the days left of the absence (at least the next working day), the best of each day first. */
export function hoPlaces(s: LeaveState, actId: string, c: HoCtx): { to: string; due: string; at: string }[] {
  const h = itemOf(s, actId), a = c.acts.find((x) => x.id === actId);
  if (!h || !a) return [];
  const no = [...h.no, h.rej?.by ?? h.to], team = hoTeam(c.org, h.from).filter((n) => !no.includes(n));
  const start = a.due < c.today ? c.today : a.due;
  let first = start; while (!isWorkingDay(first)) first = addDay(first);
  const absEnd = absenceOn(s, h.from, h.wasDue)?.to ?? first, end = absEnd < first ? first : absEnd;
  const out: { to: string; due: string; at: string }[] = [];
  for (let day = first; day <= end; day = addDay(day)) {
    if (!isWorkingDay(day)) continue;
    for (const n of hoRank(team, day, s, c.acts)) {
      if (out.some((p) => p.to === n)) continue;
      const at = hoSlot(a, n, day, c.acts, c.opps); if (at) out.push({ to: n, due: day, at });
    }
  }
  return out;
}
export const hoCandidates = (s: LeaveState, actId: string, c: HoCtx): string[] => hoPlaces(s, actId, c).map((p) => p.to);

export function hoDecide(s: LeaveState, actId: string, by: string, d: { to?: string; why?: string }, c: HoCtx): HoCmd {
  const h = itemOf(s, actId);
  if (!h || h.status !== 'rejected' || !h.rej) return { ok: false, err: 'ho.err.state' };
  if (h.rej.kind === 'explain') {
    if (!whyOk(d.why ?? '')) return { ok: false, err: 'ho.err.why' };
    return put(s, { ...h, status: 'active', dec: { by, at: c.today, why: d.why!.trim() } });
  }
  const p = hoPlaces(s, actId, c).find((x) => x.to === d.to);
  if (!p) return { ok: false, err: 'ho.err.rm' };
  return put(s, { ...h, status: 'active', to: p.to, due: p.due, at: p.at, made: c.today, no: [...h.no, h.rej.by], dec: { by, at: c.today, to: p.to } });
}
