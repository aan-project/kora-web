// Shared by the 7.3b tests: renders / replays a golden case of tools/m7_capture_dialogs.py (Outcome, Reschedule, Assign, Dismiss drawers in the state the oracle held).
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { outEffect, type OutForm, type RscForm } from '../../../src/domain/activities';
import { createHomeData, type HomeData } from '../../../src/domain/home/data';
import type { Activity } from '../../../src/domain/data/types';
import type { AsgForm, DisForm } from '../../../src/domain/opportunities';
import { teamMembers } from '../../../src/domain/roles/access';
import type { RoleKey } from '../../../src/domain/roles/roles';
import { ActFlowDrawers_ } from './dialogsParts';

import { protoCan } from './protoPerms';
export interface DlgCase {
  kind: 'asg' | 'dis' | 'rsc' | 'out'; role: string; lang: string; fx: string[]; fxa: string[]; set: Record<string, unknown>; save: boolean; ids: string[] | null; aid: string | null; exp: boolean | null; route: string | null; sc?: string;
  opened?: boolean; toast0?: string; html?: string; html1?: string; asg0?: AsgForm; dis0?: DisForm; rsc0?: RscForm; out0?: OutForm; actRec?: Activity; clashWith?: unknown; same?: boolean; analytics?: unknown;
  after?: { open?: boolean; asg?: AsgForm | null; dis?: DisForm | null; rsc?: RscForm | null; toast?: string; opps?: unknown[][]; acts?: unknown[][]; out?: OutForm; n?: number[]; n0?: number[]; act?: Activity; o?: string; lastOut?: Record<string, unknown>; lastAct?: Activity };
}
export const DLG_NAMES: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
export const allFx = (c: DlgCase) => [...c.fx, ...c.fxa];
export const permOfKind = (k: DlgCase['kind']) => (k === 'asg' ? 'opp.assign' : k === 'dis' ? 'opp.dismiss' : k === 'rsc' ? 'act.manage' : 'act.complete');
export const actdenyOf = (c: DlgCase, fx = allFx(c)) => fx.some((f) => f.endsWith(':actdeny'));
export function dlgData(c: DlgCase): HomeData {
  localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
  const HD = createHomeData();
  if (c.actRec) HD.seed = { ...HD.seed, ACTS: HD.seed.ACTS.map((a) => (a.id === c.actRec!.id ? c.actRec! : a)) };
  return HD;
}
/** Apply a saved outcome to the data the way the page does. */
export function withOutcome(HD: HomeData, O: OutForm): HomeData {
  const d = HD.seed, A = d.ACTS.find((x) => x.id === O.aid)!, ef = outEffect(O, A, d.OPPS[A.oi]!, d.ACTS, d.OUTS);
  return { ...HD, seed: { ...d, ACTS: [...d.ACTS.map((x) => (x.id === A.id ? ef.act : x)), ...(ef.followUp ? [ef.followUp] : [])], OUTS: [...d.OUTS, ef.out], OPPS: d.OPPS.map((x, i) => (i === A.oi ? { ...x, status: ef.status as typeof x.status } : x)) } };
}
export function renderDlg(c: DlgCase, HD: HomeData, form: AsgForm | DisForm | RscForm | OutForm): string {
  const role = c.role as RoleKey, D = HD.seed, fx = allFx(c), af = { actdeny: actdenyOf(c, fx) };
  const body = ActFlowDrawers_({ kind: c.kind, form, HD, canDo: protoCan(role, permOfKind(c.kind), af), team: teamMembers({ noteam: fx.some((f) => f.endsWith(':noteam')) }), D });
  return withoutResponseFields(renderToStaticMarkup(<PrefsProvider>{body}</PrefsProvider>));
}
/** Rules RS-01 to RS-03 (owner decision 2026-11-19): the Outcome drawer has two fields the prototype never had, the reason of the customer (`#ou-why`) and the call-back time (`#ou-fut`). They are taken out of the markup so the rest of the drawer is still compared with the oracle. */
function withoutResponseFields(html: string): string {
  const t = document.createElement('template'); t.innerHTML = html;
  t.content.querySelectorAll('#ou-why, #ou-fut').forEach((e) => (e.closest('.fld') ?? e).remove());
  return t.innerHTML;
}
