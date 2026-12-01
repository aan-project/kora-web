// The engagement of a customer: the logged engagements and the activities of the customer, newest first (Customer 360, Engagement tab). Moved out of the Marketing module when Marketing was removed (2026-11-20).
import { translate, type Lang } from '../i18n';
import { TODAY } from './data/dates.ts';
import { aBadge } from './activities/list.ts';
import { oTitle } from './data/format.ts';
import type { SeedData } from './data/types.ts';
import { aTitle } from './home/util.ts';

export interface EngRow { date: string; ch: string; act: string; subj: string; out: string; fu: string; sched: boolean; ast?: string }
export function engOf(cid: string, D: SeedData, lang: Lang): EngRow[] {
  const t = (k: string) => translate(lang, k);
  const out: EngRow[] = D.ENG.filter((e) => e.cid === cid).map((e) => ({ date: e.date, ch: e.ch, act: t(e.act), subj: t(e.subj), out: e.out, fu: e.fu, sched: false }));
  D.ACTS.forEach((a) => {
    const o = D.OPPS[a.oi]; if (o.cid !== cid) return;
    const oc = D.OUTS.filter((x) => x.aid === a.id)[0], dn = a.state === 'done';
    out.push({ date: dn ? (a as { done?: string }).done || a.due : a.due, ch: a.ch, act: aTitle(a, lang), subj: oTitle(o, lang), out: dn ? (oc ? oc.key : a.outcome || '') : '', fu: oc ? oc.nextFu : '', sched: !dn, ast: dn ? 'done' : aBadge(a) });
  });
  return out.sort((x, y) => y.date.localeCompare(x.date));
}
export const lastEng = (cid: string, D: SeedData, lang: Lang): string => { const e = engOf(cid, D, lang).filter((x) => !x.sched && x.date <= TODAY)[0]; return e ? e.date : ''; };

// Demo only (owner 2026-11-24, LS-02): a long, older engagement history for three customers so the load-more of the Engagement tab can be shown. It lives outside the seed (the seed equals the prototype oracle) and outside engOf, so analytics, exports and the golden files do not move.
const LONG = new Set(['CUS-0005', 'CUS-0008', 'CUS-0010']);
const CH4 = ['phone', 'whatsapp', 'email', 'meeting'], ACT4 = ['eng.review', 'eng.checkin', 'eng.product', 'eng.service'], SUBJ4 = ['subj.rebalance', 'subj.maturity', 'subj.newprod', 'subj.service'], OUT5 = ['interested', 'need_info', 'no_response', 'follow_up', 'not_interested'];
export function engLong(cid: string, lang: Lang): EngRow[] {
  if (!LONG.has(cid)) return [];
  const t = (k: string) => translate(lang, k), i = Number(cid.slice(-2)) % 7, base = Date.parse(TODAY + 'T00:00:00Z');
  return Array.from({ length: 24 }, (_, k) => ({ date: new Date(base - (130 + k * 11 + i * 3) * 864e5).toISOString().slice(0, 10), ch: CH4[(k + i) % 4], act: t(ACT4[(k * 3 + i) % 4]), subj: t(SUBJ4[(k + i * 2) % 4]), out: OUT5[(k * 2 + i) % 5], fu: '', sched: false }));
}
export const engAll = (cid: string, D: SeedData, lang: Lang): EngRow[] => [...engOf(cid, D, lang), ...engLong(cid, lang)];
