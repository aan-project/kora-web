// Sending the email of a request (rules XR-01, XR-05, XR-06): the message goes through the sender, every attempt is a row of the mailbox, and the request becomes sent or failed.
import type { Lang } from '../../i18n';
import type { ProductCat } from '../products/taxonomy.ts';
import { buildEmail, demoSender, mailRow, testEmail } from './email.ts';
import { xrMailed, type ExecState } from './request.ts';
import type { XRoute } from './routing.ts';

const mid = (n: number): string => 'MSG-' + String(n).padStart(4, '0');
export interface DeliverOpt { route: XRoute; lang: Lang; today: string; by: string; resend?: boolean; supervisor?: string }
export interface Delivered { st: ExecState; ok: boolean; reason?: string }
/** The email of the request goes to the route; a route without an address, or a gateway that refuses, fails the request with the reason (the RM can resend, the Administrator is told). */
export function xrDeliver(st: ExecState, id: string, o: DeliverOpt): Delivered {
  const r = st.reqs.find((x) => x.id === id); if (!r) return { st, ok: false, reason: 'gone' };
  const msg = buildEmail(r, o.route, o.lang, o.supervisor ?? ''), res = demoSender({ fail: st.mailFail }).send(msg), mseq = st.mseq + 1;
  const mail = [...st.mail, mailRow(mid(mseq), r.id, 'request', r.cat, o.today, o.lang, msg, res)];
  const n = xrMailed({ ...st, mseq, mail }, id, res.ok, o.today, o.route.within, o.by, res.ok ? undefined : res.reason, !!o.resend);
  return { st: n, ok: res.ok, reason: res.ok ? undefined : res.reason };
}
/** The test email of a route (rule XR-06): the same format with made-up values, a row of the mailbox, no request. */
export function xrTest(st: ExecState, cat: ProductCat, route: XRoute, lang: Lang, today: string): Delivered {
  const msg = testEmail(cat, route, lang), res = demoSender({ fail: st.mailFail }).send(msg), mseq = st.mseq + 1;
  return { st: { ...st, mseq, mail: [...st.mail, mailRow(mid(mseq), '', 'test', cat, today, lang, msg, res)] }, ok: res.ok, reason: res.ok ? undefined : res.reason };
}
