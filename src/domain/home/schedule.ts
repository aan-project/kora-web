// Home calendar, schedule and reminders (prototype section "HOME": calDays, actsOn, dotOf, nextFree, railCard reminder texts).
// Pure: the activity list ("myActs"), the clock and the language are explicit inputs.
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { TODAY, dAdd, diff } from '../data/dates.ts';
import { dueLabel } from '../data/format.ts';
import type { Activity, Opportunity } from '../data/types.ts';
import { aStatus } from '../data/derive.ts';
import { cusName } from './util.ts';

export const CHINT: Readonly<Record<string, string>> = { phone: 'info', whatsapp: 'success', email: 'warning', meeting: 'purple' };
export const CHDUR: Readonly<Record<string, number>> = { phone: 30, whatsapp: 15, email: 30, meeting: 60 };
export const hm = (m: number): string => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const tmin = (x?: string): number => { const q = (x || '09:00').split(':'); return Number(q[0]) * 60 + Number(q[1]); };
/** Minutes since midnight of a clock reading (prototype nowMin, which reads the browser clock). */
export const minutesOf = (d: Date): number => d.getHours() * 60 + d.getMinutes();

export interface CalState { y: number; m: number; sel: string }
export const initialCal = (): CalState => ({ y: +TODAY.slice(0, 4), m: +TODAY.slice(5, 7) - 1, sel: TODAY });
export interface CalDay { iso: string; n: number; out: boolean }
/** Whole weeks (Sunday first) covering the month. */
export function calDays(C: CalState): CalDay[] {
  const first = new Date(Date.UTC(C.y, C.m, 1)), last = new Date(Date.UTC(C.y, C.m + 1, 0)), total = Math.ceil((first.getUTCDay() + last.getUTCDate()) / 7) * 7, days: CalDay[] = [];
  for (let i = 0; i < total; i++) { const d = new Date(Date.UTC(C.y, C.m, 1 - first.getUTCDay() + i)); days.push({ iso: d.toISOString().slice(0, 10), n: d.getUTCDate(), out: d.getUTCMonth() !== C.m }); }
  return days;
}
/** Month navigation (prototype calnav): wraps the year. */
export const calNav = (C: CalState, v: number): CalState => { let m = C.m + v, y = C.y; if (m < 0) { m = 11; y--; } else if (m > 11) { m = 0; y++; } return { ...C, y, m }; };

export const actsOn = (acts: readonly Activity[], iso: string): Activity[] => acts.filter((a) => a.due === iso).sort((x, y) => tmin(x.at) - tmin(y.at));
export function dotOf(acts: readonly Activity[], iso: string): '' | 'over' | 'open' | 'done' {
  const a = actsOn(acts, iso); if (!a.length) return '';
  return a.some((x) => x.state !== 'done' && diff(x.due) < 0) ? 'over' : a.some((x) => x.state !== 'done') ? 'open' : 'done';
}
/** The first free one-hour slot between 09:00 and 17:00 within the next three days (half-hour steps), or null. */
export function nextFree(acts: readonly Activity[], now: number): { d: number; a: string; b: string } | null {
  const day = (iso: string) => actsOn(acts, iso).map((a) => [tmin(a.at), tmin(a.at) + CHDUR[a.ch]]);
  for (let d = 0; d < 3; d++) {
    const iso = dAdd(d), busy = day(iso);
    for (let st = Math.max(540, d === 0 ? Math.ceil(now / 30) * 30 : 540); st + 60 <= 1020; st += 30) if (!busy.some((b) => st < b[1] && st + 60 > b[0])) return { d, a: hm(st), b: hm(st + 60) };
  }
  return null;
}
/** Which schedule row is current: today, not done, and the clock is inside its time slot. */
export const isNow = (a: Activity, sel: string, now: number): boolean => { const st = tmin(a.at), en = st + CHDUR[a.ch]; return sel === TODAY && a.state !== 'done' && now >= st && now < en; };

export const greetKey = (hour: number): 'home.greetM' | 'home.greetA' | 'home.greetE' => (hour < 11 ? 'home.greetM' : hour < 15 ? 'home.greetA' : 'home.greetE');

export interface Reminders { up: Activity | undefined; over: number; free: { d: number; a: string; b: string } | null; upSub: string; overSub: string; freeSub: string }
/** The three reminder rows of the RM rail (upcoming, overdue, next free slot). */
export function reminders(acts: readonly Activity[], opps: readonly Opportunity[], customers: readonly { id: string; name: string }[], now: number, lang: Lang): Reminders {
  const t = (k: string) => translate(lang, k);
  const open = acts.filter((a) => a.state !== 'done');
  const up = open.filter((a) => a.due > TODAY || (a.due === TODAY && tmin(a.at) >= now)).sort((x, y) => (x.due + x.at).localeCompare(y.due + y.at))[0];
  const over = open.filter((a) => diff(a.due) < 0).length, fr = nextFree(acts, now);
  const upSub = up
    ? `${cusName(customers, opps[up.oi].cid)} · ${up.due === TODAY ? (tmin(up.at) - now < 60 ? fill(t('rem.in'), { m: Math.max(0, tmin(up.at) - now) }) : fill(t('rem.at'), { t: up.at })) : dueLabel(up.due, lang) + ' ' + fill(t('rem.at'), { t: up.at })}`
    : t('rem.none');
  const overSub = over ? fill(t('rem.overN'), { n: over }) : t('rem.overOk');
  const freeSub = fr ? fill(t('rem.freeN'), { d: fr.d === 0 ? t('due.today') : fr.d === 1 ? t('due.tom') : dueLabel(dAdd(fr.d), lang), a: fr.a, b: fr.b }) : t('rem.none');
  return { up, over, free: fr, upSub, overSub, freeSub };
}
export { aStatus };
/** Choosing a day (prototype calsel) also moves the month to it. */
export const calSelect = (iso: string): CalState => ({ sel: iso, y: +iso.slice(0, 4), m: +iso.slice(5, 7) - 1 });
