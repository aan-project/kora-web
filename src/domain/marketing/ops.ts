// Marketing operations (prototype section 8): brief form model and validation, brief save/submit, request review and conversion, segment save / archive / add-to-audience.
// Pure over explicit arguments: the caller passes the store, the signed-in name and `today`; records are changed in place on the passed store (like the prototype), shared records come back as a new SeedData.
import { translate, type Lang } from '../../i18n';
import { TEAM } from '../roles/roles';
import { teamMembers } from '../roles/access.ts';
import type { AccessFlags } from '../roles/access.ts';
import { isActive } from '../data/derive.ts';
import type { Activity, Channel, OppType, SeedData } from '../data/types.ts';
import { cActive } from '../custList.ts';
import { oTitle } from '../data/format.ts';
import { audMatch, lastEng, type AudMatch } from './audience.ts';
import { mkCrit, nextActId, nextId, BT, type Brief, type Crit, type MktStore, type Request, type Segment } from './seed.ts';

export const BOBJ = ['awareness', 'reengage', 'maturity', 'retention', 'conversion'] as const;
export const BCH = ['email', 'whatsapp', 'callcenter', 'branch', 'other'] as const;
export const BPROD = ['Fixed Income', 'Mutual Fund', 'Time Deposit', 'Equity Fund', 'Insurance'] as const;
export const OBJ_OF: Readonly<Record<string, string>> = { investment: 'conversion', inactivity: 'reengage', maturity: 'maturity', retention: 'retention', campaign: 'awareness' };
export const canTrans = (a: string, b: string): boolean => (a === b && a === 'draft') || (BT[a] || []).includes(b);

export interface BriefForm {
  id: string | null; status: string; touched: boolean; full: boolean; err: string; busy: boolean; done: string; tr?: [string, string]; last?: boolean;
  name: string; obj: string; seg: string; otype: string; product: string; ch: string; msg: string; start: string; end: string; metric: string; notes: string; pri: string; due: string; rdesc: string;
}
export function initBrief(mk: MktStore, id: string | null, o: { seg?: string; otype?: string; product?: string } = {}): BriefForm {
  const b = id ? mk.briefs.find((x) => x.id === id) : null;
  const base = { touched: false, full: false, err: '', busy: false, done: '' };
  if (b) return { id: b.id, status: b.status, ...base, name: b.name, obj: b.obj, seg: b.seg, otype: b.otype, product: b.product, ch: b.ch, msg: b.msg, start: b.start, end: b.end, metric: b.metric, notes: b.notes || '', pri: b.pri || 'medium', due: b.due || '', rdesc: b.rdesc || '' };
  const sg = o.seg ? mk.segs.find((x) => x.id === o.seg) : null, ot = o.otype || (sg ? sg.crit.otype : '');
  return { id: null, status: 'draft', ...base, name: '', obj: OBJ_OF[ot] || '', seg: o.seg || '', otype: ot, product: o.product || '', ch: '', msg: '', start: '', end: '', metric: '', notes: '', pri: 'medium', due: '', rdesc: '' };
}
export function briefErr(mk: MktStore, B: BriefForm, full: boolean): Record<string, string> {
  const e: Record<string, string> = {}; if (!B.name.trim()) e.name = 'v.req';
  if (full) {
    if (!B.obj) e.obj = 'v.req';
    const sg = mk.segs.find((x) => x.id === B.seg); if (!sg || sg.status !== 'active') e.seg = 'brf.v.aud';
    if (!B.ch) e.ch = 'v.req'; if (!B.msg.trim()) e.msg = 'brf.v.msg'; if (!B.start) e.start = 'v.req'; if (!B.end) e.end = 'v.req'; if (!B.metric.trim()) e.metric = 'v.req'; if (!B.due) e.due = 'v.req';
  }
  if (B.start && B.end && B.end < B.start) e.end = 'brf.v.range';
  if (B.due && B.start && B.due < B.start) e.due = 'brf.v.due';
  if (B.msg.length > 500) e.msg = 'v.max'; if (B.notes.length > 500) e.notes = 'v.max';
  return e;
}

/** Pre-flight checks of briefSave that happen before the simulated request: returns the error code (and transition pair) or null. */
export function briefPre(mk: MktStore, B: BriefForm, submit: boolean, sc: { dupsubmit: boolean; trans: boolean }): { err: string; tr?: [string, string] } | 'invalid' | null {
  const ex = B.id ? mk.briefs.find((x) => x.id === B.id) : null, from = ex ? ex.status : 'draft', to = submit ? 'submitted' : 'draft';
  if (submit && (from === 'submitted' || sc.dupsubmit)) return { err: 'dup' };
  if (sc.trans) return { err: 'trans', tr: ['completed', to] };
  if (!canTrans(from, to)) return { err: 'trans', tr: [from, to] };
  if (Object.keys(briefErr(mk, B, submit)).length) return 'invalid';
  return null;
}
/** Applies a successful brief save / submit. Returns the saved brief and, when submitted, the new request. */
export function applyBriefSave(mk: MktStore, B: BriefForm, submit: boolean, ctx: { sessName: string; today: string; lang: Lang }): { brief: Brief; req: Request | null } {
  const ex = B.id ? mk.briefs.find((x) => x.id === B.id) : null, to = submit ? 'submitted' : 'draft';
  let b = ex;
  const data = { name: B.name.trim(), obj: B.obj, seg: B.seg, otype: B.otype, product: B.product, ch: B.ch, msg: B.msg.trim(), start: B.start, end: B.end, metric: B.metric.trim(), notes: B.notes.trim(), pri: B.pri, due: B.due, rdesc: B.rdesc.trim() };
  if (!b) { b = Object.assign({ id: nextId('BRF', mk.briefs), owner: ctx.sessName, created: ctx.today, status: 'draft', reqId: '' }, data) as Brief; mk.briefs.push(b); } else Object.assign(b, data);
  b.updated = ctx.today; b.status = to;
  let req: Request | null = null;
  if (submit) {
    req = { id: nextId('REQ', mk.reqs), briefId: b.id, seg: b.seg, otype: b.otype, team: TEAM.id, role: 'sup', date: ctx.today, due: b.due, pri: b.pri, desc: b.rdesc || translate(ctx.lang, 'brf.obj.' + b.obj), status: 'submitted', reviewer: '', notes: '', reviewed: '', acts: [], by: ctx.sessName };
    mk.reqs.push(req); b.reqId = req.id;
  }
  return { brief: b, req };
}

export function cancelBrief(mk: MktStore, id: string, today: string): boolean {
  const b = mk.briefs.find((z) => z.id === id);
  if (b && canTrans(b.status, 'cancelled')) { b.status = 'cancelled'; b.updated = today; return true; }
  return false;
}
export function setSegStatus(mk: MktStore, id: string, status: 'active' | 'archived', today: string): Segment | null {
  const x = mk.segs.find((z) => z.id === id); if (!x) return null; x.status = status; x.updated = today; return x;
}

export interface AudForm { id: string | null; crit: Crit; inc: string[]; mode: 'build' | 'save'; name: string; desc: string; created: string; owner: string; touched: boolean; err: string; busy: boolean; saved: string }
export function initAud(mk: MktStore, o: { seg?: string; otype?: string; cids?: string[] } = {}, ctx: { sessName: string; today: string }): AudForm {
  const x = o.seg ? mk.segs.find((z) => z.id === o.seg) : null;
  return { id: x ? x.id : null, crit: mkCrit(x ? x.crit : { otype: o.otype || '' }), inc: x ? x.inc.slice() : (o.cids || []), mode: 'build', name: x ? x.name : '', desc: x ? x.desc : '', created: x ? x.created : ctx.today, owner: x ? x.owner : ctx.sessName, touched: false, err: '', busy: false, saved: '' };
}
export const audDupOf = (mk: MktStore, A: Pick<AudForm, 'id' | 'name'>): Segment | undefined => {
  const nm = (A.name || '').trim().toLowerCase(); return nm ? mk.segs.find((x) => x.id !== A.id && x.name.toLowerCase() === nm) : undefined;
};
export function applyAudSave(mk: MktStore, A: AudForm, today: string): string {
  const nm = (A.name || '').trim();
  if (A.id) { const x = mk.segs.find((z) => z.id === A.id)!; Object.assign(x, { name: nm, desc: (A.desc || '').trim(), crit: mkCrit(A.crit), inc: A.inc.slice(), updated: today }); return A.id; }
  const id = nextId('SEG', mk.segs);
  mk.segs.push({ id, name: nm, desc: (A.desc || '').trim(), crit: mkCrit(A.crit), inc: A.inc.slice(), owner: A.owner, created: today, updated: today, status: 'active' });
  return id;
}
/** Manual inclusion of customers into a saved segment: returns the ids actually added. */
export function addToSegment(mk: MktStore, segId: string, cids: readonly string[], today: string): string[] {
  const x = mk.segs.find((z) => z.id === segId); if (!x) return [];
  const add = cids.filter((id) => !x.inc.includes(id)); if (!add.length) return [];
  x.inc = x.inc.concat(add); x.updated = today; return add;
}

export type ReviewKind = 'accept' | 'reject' | 'done' | 'conv';
/** Status a request must have for the review action (prototype reqReview). */
export const reviewNeeds = (kind: ReviewKind): string => (kind === 'done' || kind === 'conv' ? 'accepted' : 'submitted');
export function applyReview(mk: MktStore, r: Request, kind: Exclude<ReviewKind, 'conv'>, ctx: { sessName: string; today: string; reason: string; notes: string }): void {
  const b = mk.briefs.find((x) => x.id === r.briefId), st = { accept: 'accepted', reject: 'rejected', done: 'completed' }[kind];
  r.status = st;
  if (kind === 'done') r.completed = ctx.today; else { r.reviewer = ctx.sessName; r.reviewed = ctx.today; r.notes = kind === 'reject' ? ctx.reason.trim() : (ctx.notes || '').trim(); }
  if (b) { b.status = st; b.updated = ctx.today; }
}
const CONV_CH: Readonly<Record<string, Channel>> = { email: 'email', whatsapp: 'whatsapp', callcenter: 'phone', branch: 'meeting', other: 'phone' };
/** Accepted request -> one activity per audience customer that has an active team opportunity. Returns the created count and the updated shared records. */
export function convertRequest(mk: MktStore, r: Request, seed: SeedData, ctx: { lang: Lang; today: string; flags?: AccessFlags }): { n: number; seed: SeedData } {
  const sg = mk.segs.find((x) => x.id === r.seg), b = mk.briefs.find((x) => x.id === r.briefId); if (!sg) return { n: 0, seed };
  const mem = teamMembers(ctx.flags), acts: Activity[] = seed.ACTS.slice(), opps = seed.OPPS.slice(); let n = 0;
  audMatch(sg.crit, sg.inc, seed, ctx.lang).forEach((m) => {
    const os = opps.filter((o) => o.cid === m.c.id && isActive(o) && mem.includes(o.rm)), o = os.find((x) => x.type === (r.otype as OppType)) || os[0]; if (!o) return;
    const oi = seed.OPPS.indexOf(seed.OPPS.find((x) => x.id === o.id)!); if (acts.some((a) => a.oi === oi && a.reqId === r.id)) return;
    const a: Activity = { id: nextActId(acts), oi, ch: CONV_CH[b ? b.ch : 'other'] || 'phone', due: r.due < ctx.today ? ctx.today : r.due, at: '10:00', state: 'open', title: b ? b.name : translate(ctx.lang, 'rq.actT'), notes: r.id, rm: o.rm, created: ctx.today, outcome: '', reqId: r.id };
    acts.push(a); mk.acts.push(a); r.acts.push(a.id);
    if (o.status === 'new' || o.status === 'assigned') opps[oi] = { ...o, status: 'in_progress' };
    n++;
  });
  return { n, seed: n ? { ...seed, ACTS: acts, OPPS: opps } : seed };
}
/** Activities created from accepted requests are restored into the shared activity list at load (prototype). */
export function restoreMktActs(mk: MktStore, seed: SeedData): SeedData {
  let acts = seed.ACTS, opps = seed.OPPS;
  (mk.acts as Activity[]).forEach((a) => {
    const o = opps[a.oi]; if (o && !acts.some((x) => x.id === a.id)) { acts = acts.concat([a]); if (o.status === 'new' || o.status === 'assigned') { opps = opps.slice(); opps[a.oi] = { ...o, status: 'in_progress' }; } }
  });
  return acts === seed.ACTS ? seed : { ...seed, ACTS: acts, OPPS: opps };
}

/** Simulated service failures of the brief save (prototype api() callback). */
export const briefApiFail = (submit: boolean, on: (fx: string) => boolean): string | null => (on('savefail') ? 'save' : submit && on('reqfail') ? 'reqfail' : submit && on('noreviewer') ? 'noreviewer' : null);
/** Synchronous checks of reqReview before the simulated request: 'unauth' (toast only), 'reason' (needs a rejection reason), 'dup', or null. */
export function reviewPre(r: Request, kind: ReviewKind, reason: string, on: (fx: string) => boolean): 'unauth' | 'reason' | 'dup' | null {
  if (on('unauth')) return 'unauth';
  if (kind === 'reject' && !reason.trim()) return 'reason';
  if (r.status !== reviewNeeds(kind) || ((kind === 'accept' || kind === 'reject') && on('dupreview'))) return 'dup';
  return null;
}
export const reviewApiFail = (kind: ReviewKind, on: (fx: string) => boolean): string | null => (kind === 'conv' && on('convfail') ? 'conv' : null);

/** Rows of the audience CSV (prototype audienceCSV): header first, one line per matched customer. */
export function audienceRows(rows: readonly AudMatch[], D: SeedData, lang: Lang): (string | number)[][] {
  const t = (k: string) => translate(lang, k);
  return [[t('aud.th.cust'), 'ID', t('aud.th.seg'), t('f.rm'), 'AUM (Rp B)', t('aud.th.rel'), t('aud.th.why'), t('aud.th.last')] as (string | number)[]].concat(rows.map((m) => {
    const o = cActive(m.c, D.OPPS)[0], le = lastEng(m.c.id, D, lang);
    return [m.c.name, m.c.id, m.c.seg, m.c.rm, m.c.aum, o ? oTitle(o, lang) : '', m.reasons.join(' | '), le || ''];
  }));
}
