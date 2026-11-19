// The response history of a customer (rules RS-06 to RS-09, owner approval 2026-11-19): what the recorded outcomes say about WHEN and HOW to contact him again.
// Pure: no React, no DOM, no storage, no clock. Only structured fields are read (the reason, the channel, the times); the free text of the remarks is never read.
import { dAdd } from '../data/dates.ts';
import type { Activity, Channel, Opportunity, Outcome } from '../data/types.ts';
import { TAKE_CH, type TakeForm } from '../opportunities/take.ts';

/** A pattern needs this many interactions of the customer ... (rule RS-06) */
export const RESP_MIN = 3;
/** ... in the last twelve months. */
export const RESP_MONTHS = 12;
/** The outcomes in which the customer answered: he is engaged, so the channel and the time of that contact worked. */
const ANSWERED = ['interested', 'agreed', 'converted', 'need_info', 'follow_up'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface RespHistory {
  /** the interactions (outcomes) of the customer in the window */ n: number;
  /** n is at least RESP_MIN: only then the three fields below are given */ enough: boolean;
  /** the most common reason (RESP: at least two with the same reason, no tie), or '' */ why: string;
  /** the channel the customer answered on most (at least two answers, no tie), or '' */ channel: Channel | '';
  /** the usual time, HH:mm, or '' */ time: string;
}

/** The one value that occurs most, when it occurs at least `min` times and no other value occurs as often; else ''. */
function mode(vals: readonly string[], min: number): string {
  const c = new Map<string, number>(); for (const v of vals) c.set(v, (c.get(v) ?? 0) + 1);
  const top = Math.max(0, ...c.values()); if (top < min) return '';
  const best = [...c].filter(([, k]) => k === top); return best.length === 1 ? best[0]![0] : '';
}

export function respHistory(cid: string, outs: readonly Outcome[], acts: readonly Activity[], opps: readonly Opportunity[]): RespHistory {
  const from = dAdd(-Math.round(RESP_MONTHS * 365 / 12)), mine = outs.filter((o) => opps[o.oi]?.cid === cid && o.date >= from);
  const n = mine.length, enough = n >= RESP_MIN;
  if (!enough) return { n, enough, why: '', channel: '', time: '' };
  const actOf = (o: Outcome) => acts.find((a) => a.id === o.aid), answered = mine.filter((o) => ANSWERED.includes(o.key));
  const asked = mine.map((o) => o.fuAt ?? '').filter((v) => TIME.test(v));
  return {
    n, enough,
    why: mode(mine.map((o) => o.why ?? '').filter(Boolean), 2),
    channel: mode(answered.map((o) => actOf(o)?.ch ?? '').filter(Boolean), 2) as Channel | '',
    time: asked.length ? mode(asked, 1) : mode(answered.map((o) => actOf(o)?.at ?? '').filter((v) => TIME.test(v)), 2),
  };
}

/** Rule RS-09: the form of Take Action opens with the channel and the time that worked, as a suggestion the RM can change. Only with a pattern; a meeting is never suggested (Take Action has phone, WhatsApp and email); nothing the RM typed is touched. */
export function respSuggest(T: TakeForm, h: RespHistory): TakeForm {
  if (!h.enough) return T;
  const ch = (TAKE_CH as readonly string[]).includes(h.channel) ? h.channel : '', at = TIME.test(h.time) ? h.time : '';
  if (!ch && !at) return T;
  return { ...T, ch: ch || T.ch, dt: at ? T.dt.slice(0, 10) + 'T' + at : T.dt, sug: { ch, at } };
}
