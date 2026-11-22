// The engagement of a customer: the logged engagements and the activities of the customer, newest first (Customer 360, Engagement tab). Moved out of the Marketing module when Marketing was removed (2026-11-20).
import { translate, type Lang } from '../i18n';
import { TODAY } from './data/dates.ts';
import { aStatus } from './data/derive.ts';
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
    out.push({ date: dn ? (a as { done?: string }).done || a.due : a.due, ch: a.ch, act: aTitle(a, lang), subj: oTitle(o, lang), out: dn ? (oc ? oc.key : a.outcome || '') : '', fu: oc ? oc.nextFu : '', sched: !dn, ast: dn ? 'done' : aStatus(a) });
  });
  return out.sort((x, y) => y.date.localeCompare(x.date));
}
export const lastEng = (cid: string, D: SeedData, lang: Lang): string => { const e = engOf(cid, D, lang).filter((x) => !x.sched && x.date <= TODAY)[0]; return e ? e.date : ''; };
