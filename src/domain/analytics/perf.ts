// Performance model (prototype section 10): one calculation layer shared by Analytics, Reports and their exports.
// Every global of the prototype (role, session, scenario flags, RXSEL / RXDEC, the language, the clock) arrives in PerfEnv.
import type { MktStore } from '../marketing/seed.ts';
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { dfmt } from '../../lib/dateFormat.ts';
import { aStatus as aStatusDerive, isActive, SORD } from '../data/derive.ts';
import type { Activity, Customer, Engagement, Opportunity, Outcome, SeedData } from '../data/types.ts';
import { TYPES } from '../home/rmHome.ts';
import { idr } from '../data/format.ts';
import { dAdd } from '../data/dates.ts';
import { rxFor, type RxEnv, type RxSel } from '../rx';
import { inScope, roleHas, type AccessFlags } from '../roles/access.ts';
import { ROLES, type RoleKey } from '../roles/roles.ts';
import { RMS } from '../data/seed.ts';
import { TODAY } from '../time.ts';
import { scAny, scOn } from '../../scenarios/model';
import { PERF_CFG, pSpan, type Period } from './period.ts';

export interface PerfFilter { rm: string; seg: string; type: string; product: string; status: string; ch: string }
export const EMPTY_FILTER: PerfFilter = { rm: '', seg: '', type: '', product: '', status: '', ch: '' };
export interface RxDec { reason: string }

export interface PerfEnv {
  lang: Lang; role: RoleKey; sessName: string; flags: AccessFlags;
  /** Active scenario ids (prototype SC.active). */
  active: ReadonlySet<string>;
  seed: SeedData; rxsel: Readonly<Record<string, RxSel>>; rxdec: Readonly<Record<string, RxDec>>; rxEnv: RxEnv;
  /** Marketing records (segments, briefs, requests); only the Marketing kit exports read them. */
  mkt?: MktStore;
  /** The execution requests (a confirmed one has moved money): the portfolio of a customer export reads them (rule DA-02). */
  reqs?: readonly import('../execution/request.ts').ExecutionRequest[];
  /** Wall clock for the "generated" stamp (local time of the browser). */
  now: Date;
}

export interface Eng { date: string; out: string; rm: string; cid: string; ch: string }
export interface Calc {
  F: PerfFilter; from: string; to: string; D: { base: Opportunity[]; opps: Opportunity[]; acts: Activity[]; eng: Eng[]; conv: Outcome[] };
  base: Opportunity[]; opps: Opportunity[]; active: number; high: number; assigned: number; withAct: number; acts: Activity[]; doneL: Activity[]; done: number; overL: Activity[]; over: number;
  eng: Eng[]; uniq: number; outRec: number; resp: number; outs: Outcome[]; conv: Outcome[]; value: number; valueMiss: number; selN: number; selD: number;
}
export interface Val { v: number | null; n?: number; d?: number; miss?: number }
export interface Row {
  k: string; src: string; unit: string; dir: number; cur: Val; prev: Val | null; cmp: boolean; why: string; ch: number | null; pc: number | null; cls: string; low: boolean; curPartial: boolean; st: string; scored: boolean;
}
export interface Status { st: string; S: Row[]; up: number; dn: number; stb: number }
export interface Funnel { n: number[]; keys: string[]; avg: (number | null)[]; bad: boolean; events: number }
export interface FLink { to: string; sf?: string; tab?: string; type?: string; seg?: string; ch?: string }
export interface Finding { id: string; sev: string; title: string; ev: string; per: string; aff: string; conf: string; n?: number; rm?: string; ch?: string; type?: string; seg?: string; link: FLink | null }
export interface PAction { k: string; pri: string; owner: string; eff: string; title: string; why: string; evid: string; link: FLink | null }
export interface Rate { n: number; d: number; v: number | null }
export interface Breakdowns {
  byType: { k: string; lbl: string; nw: number; act: number; hi: number; conv: number }[];
  byCh: { k: string; lbl: string; n: number; r: Rate; pr: Rate | null }[];
  bySeg: { k: string; lbl: string; nw: number; act: number; eng: number; r: Rate; conv: number }[];
  byRm: { k: string; lbl: string; nw: number; act: number; done: number; over: number; eng: number; conv: number }[];
  pri: { k: string; lbl: string; n: number }[]; st: { k: string; lbl: string; n: number }[]; outs: { k: string; lbl: string; n: number }[];
}
export interface Model {
  P: Period; F: PerfFilter; cur: Calc; prev: Calc | null; rows: Row[]; st: Status; fun: Funnel; fnd: Finding[]; acts: PAction[]; bk: Breakdowns;
  X: { badcmp: boolean; insuff: boolean }; empty: boolean; asof: string; gen: string;
}

/** [key, source, unit, direction] — direction +1 higher is better, -1 lower is better, 0 volume only. */
export const KDEF: readonly (readonly [string, string, string, number])[] = [['newOpps', 'opp', 'n', 0], ['activeOpps', 'snap', 'n', 0], ['highNew', 'opp', 'n', 0], ['assigned', 'opp', 'rate', 1], ['withAct', 'opp', 'rate', 1], ['actsDone', 'act', 'n', 1], ['overdue', 'act', 'n', -1], ['engCount', 'eng', 'n', 1], ['uniq', 'eng', 'n', 1], ['resp', 'eng', 'rate', 1], ['conv', 'out', 'n', 1], ['convRate', 'out', 'rate', 1], ['value', 'out', 'rp', 1], ['recSel', 'rx', 'rate', 1]];

export const tOf = (env: PerfEnv) => (k: string): string => translate(env.lang, k);
export const pdOf = (env: PerfEnv) => (d: string): string => (d ? dfmt(d, env.lang) : '—');
const cusOf = (env: PerfEnv, id: string): Customer => env.seed.CUS.find((c) => c.id === id) as Customer;
const aOut = (env: PerfEnv, a: Activity): string => { const x = env.seed.OUTS.find((z) => z.aid === a.id); return x ? x.key : a.outcome || ''; };
const aStatus = (a: Activity): string => aStatusDerive(a);
const analyticsScope = (env: PerfEnv, rm: string): boolean => inScope(env.role, rm, env.sessName, env.flags, ROLES[env.role].an);

export function dataAsOf(env: PerfEnv): string {
  return scOn(env.active, 'export', 'expstale') || scOn(env.active, 'analytics', 'stale') || scOn(env.active, 'reports', 'rppartial') ? dAdd(-2) + ' 06:00' : TODAY + ' 06:00';
}
export const nowStamp = (env: PerfEnv): string => TODAY + ' ' + String(env.now.getHours()).padStart(2, '0') + ':' + String(env.now.getMinutes()).padStart(2, '0');

/** The same record selection as the Analytics charts, for any date range. */
export function anDataR(env: PerfEnv, from: string, to: string, F: PerfFilter): Calc['D'] {
  const { OPPS, ACTS, OUTS, ENG } = env.seed;
  const inR = (d: string | undefined): boolean => !!d && (!from || d >= from) && (!to || d <= to);
  const base = OPPS.filter((o) => analyticsScope(env, o.rm) && (!F.rm || o.rm === F.rm) && (!F.seg || cusOf(env, o.cid).seg === F.seg) && (!F.type || o.type === F.type) && (!F.product || o.product === F.product) && (!F.status || o.status === F.status));
  const ids = new Set(base.map((o) => o.id)), opps = base.filter((o) => inR(o.created));
  const acts = ACTS.filter((a) => ids.has(OPPS[a.oi]!.id) && inR(a.created) && (!F.ch || a.ch === F.ch));
  const eng: Eng[] = [];
  ENG.forEach((e: Engagement) => { const c = cusOf(env, e.cid); if (base.some((o) => o.cid === e.cid) && e.date <= TODAY && inR(e.date) && (!F.ch || e.ch === F.ch)) eng.push({ date: e.date, out: e.out, rm: c.rm, cid: e.cid, ch: e.ch }); });
  ACTS.forEach((a) => { if (a.state === 'done' && ids.has(OPPS[a.oi]!.id) && (!F.ch || a.ch === F.ch)) { const d = a.done || a.due; if (inR(d)) { const oc = OUTS.find((x) => x.aid === a.id); eng.push({ date: d, out: oc ? oc.key : a.outcome || '', rm: a.rm, cid: OPPS[a.oi]!.cid, ch: a.ch }); } } });
  const conv = OUTS.filter((o) => o.key === 'converted' && ids.has(OPPS[o.oi]!.id) && inR(o.date));
  return { base, opps, acts, eng, conv };
}

export function perfCalc(env: PerfEnv, from: string, to: string, F: PerfFilter): Calc {
  const { OPPS, ACTS, OUTS } = env.seed;
  const D = anDataR(env, from, to, F), inR = (d: string | undefined): boolean => !!d && (!from || d >= from) && (!to || d <= to), ids = new Set(D.base.map((o) => o.id)), idx = (o: Opportunity) => OPPS.indexOf(o);
  const acts = ACTS.filter((a) => ids.has(OPPS[a.oi]!.id) && (!F.ch || a.ch === F.ch));
  const done = acts.filter((a) => a.state === 'done' && inR(a.done || a.due)), over = acts.filter((a) => a.state !== 'done' && inR(a.due) && a.due < TODAY);
  const outs = OUTS.filter((u) => ids.has(OPPS[u.oi]!.id) && inR(u.date) && (!F.ch || (ACTS.find((a) => a.id === u.aid) || ({} as Partial<Activity>)).ch === F.ch)), conv = outs.filter((u) => u.key === 'converted');
  const outRec = D.eng.filter((e) => e.out), selD = D.opps.filter((o) => rxFor(o, env.rxEnv).ranked.length > 0), selN = selD.filter((o) => env.rxsel[o.id] && env.rxsel[o.id]!.status !== 'unavailable');
  return { F, from, to, D, base: D.base, opps: D.opps, active: D.base.filter(isActive).length, high: D.opps.filter((o) => o.pri === 'high').length, assigned: D.opps.filter((o) => o.status !== 'new').length,
    withAct: D.opps.filter((o) => acts.some((a) => a.oi === idx(o))).length, acts, doneL: done, done: done.length, overL: over, over: over.length, eng: D.eng, uniq: new Set(D.eng.map((e) => e.cid)).size,
    outRec: outRec.length, resp: outRec.filter((e) => e.out !== 'no_response').length, outs, conv, value: conv.reduce((n, u) => n + (u.amt > 0 ? u.amt : 0), 0), valueMiss: conv.filter((u) => !(u.amt > 0)).length, selN: selN.length, selD: selD.length };
}

export function srcStart(env: PerfEnv, k: string): string {
  const mn = (L: (string | undefined)[]): string => L.filter(Boolean).reduce((m, d) => (d! < m! ? d : m), '9999') as string;
  const { OPPS, ACTS, ENG, OUTS } = env.seed;
  const v = ({ opp: mn(OPPS.map((o) => o.created)), act: mn(ACTS.map((a) => a.created)), eng: mn(ENG.map((e) => e.date)), out: mn(OUTS.map((u) => u.date)), rx: mn(Object.values(env.rxsel).map((s) => s.at)) } as Record<string, string>)[k];
  return v && v !== '9999' ? v : '';
}

const pRate = (n: number, d: number): Val => ({ v: d ? (n / d) * 100 : null, n, d });
function kpiVal(k: string, m: Calc, P: Period, side: 'cur' | 'prev'): Val {
  switch (k) {
    case 'newOpps': return { v: m.opps.length }; case 'highNew': return { v: m.high };
    case 'activeOpps': return { v: side === 'cur' && (P.none || P.to === TODAY) ? m.active : null };
    case 'assigned': return pRate(m.assigned, m.opps.length); case 'withAct': return pRate(m.withAct, m.opps.length);
    case 'actsDone': return { v: m.done }; case 'overdue': return { v: m.over }; case 'engCount': return { v: m.eng.length }; case 'uniq': return { v: m.uniq };
    case 'resp': return pRate(m.resp, m.outRec); case 'conv': return { v: m.conv.length }; case 'convRate': return pRate(m.conv.length, m.outs.length);
    case 'value': return { v: m.value, miss: m.valueMiss }; case 'recSel': return pRate(m.selN, m.selD);
  }
  return { v: null };
}

export function kpiRow(env: PerfEnv, def: readonly [string, string, string, number], P: Period, cur: Calc, prev: Calc | null, X: Model['X']): Row {
  const [k, src, unit, dir] = def, c = kpiVal(k, cur, P, 'cur'), p = prev ? kpiVal(k, prev, P, 'prev') : null, st = src === 'snap' ? '' : srcStart(env, src);
  const curPartial = src !== 'snap' && !P.none && (!st || P.from < st);
  let cmp = true, why = '';
  if (P.none) { cmp = false; why = 'nocmp'; } else if (X.badcmp) { cmp = false; why = 'badcmp'; } else if (X.insuff) { cmp = false; why = 'insuff'; }
  else if (src === 'snap') { cmp = false; why = c.v == null ? 'snapPast' : 'snap'; } else if (!st) { cmp = false; why = 'nodata'; } else if (P.cfrom < st) { cmp = false; why = 'hist'; }
  if (c.v == null && !why) { cmp = false; why = unit === 'rate' ? 'noden' : 'nocur'; }
  if (cmp && (!p || p.v == null)) { cmp = false; why = unit === 'rate' ? 'nodenp' : 'noprev'; }
  let ch: number | null = null, pc: number | null = null, cls = 'nc', low = false;
  if (cmp) {
    const cv = c.v as number, pv = (p as Val).v as number;
    ch = cv - pv;
    if (unit === 'rate') { pc = ch; low = (c.d as number) < PERF_CFG.minDen || ((p as Val).d as number) < PERF_CFG.minDen; } else { pc = pv ? (ch / pv) * 100 : null; low = unit === 'n' && Math.max(cv, pv) < PERF_CFG.minN; }
    const stable = unit === 'rate' ? Math.abs(ch) < PERF_CFG.stablePp : pc != null ? Math.abs(pc) < PERF_CFG.stablePct : Math.abs(ch) < 1e-9;
    cls = stable ? 'stable' : dir === 0 ? (ch > 0 ? 'rise' : 'fall') : ch * dir > 0 ? 'better' : 'worse';
  }
  return { k, src, unit, dir, cur: c, prev: p, cmp, why, ch, pc, cls, low, curPartial, st, scored: cmp && dir !== 0 && !low };
}

export function perfStatus(rows: readonly Row[]): Status {
  const S = rows.filter((r) => r.scored);
  if (S.length < PERF_CFG.minKpis) return { st: 'insufficient', S, up: 0, dn: 0, stb: 0 };
  const up = S.filter((r) => r.cls === 'better').length, dn = S.filter((r) => r.cls === 'worse').length, stb = S.length - up - dn;
  return { st: up + dn <= 1 ? 'stable' : up - dn >= PERF_CFG.lead ? 'improving' : dn - up >= PERF_CFG.lead ? 'declining' : 'inconclusive', S, up, dn, stb };
}

/** `r` may be the placeholder `{ cur: null }` the recommendation section passes when the KPI row is hidden. */
export function fmtV(env: PerfEnv, r: Row | { cur: null }, side: 'cur' | 'prev'): string {
  const t = tOf(env), rr = r as Row, x = (rr as unknown as Record<string, Val | null>)[side];
  if (!x || x.v == null || (side === 'prev' && !rr.cmp)) return '—';
  if (rr.unit === 'rate') return Math.round(x.v) + '% (' + x.n + '/' + x.d + ')';
  if (rr.unit === 'rp') return idr(x.v, env.lang) + (x.miss ? ' +' + fill(t('pm.noamtN'), { n: x.miss }) : '');
  return String(x.v);
}
export function fmtCh(env: PerfEnv, r: Row): string {
  const t = tOf(env);
  if (!r.cmp) return '—';
  const ch = r.ch as number;
  if (r.unit === 'rate') return (ch > 0 ? '+' : '') + ch.toFixed(1) + ' pp';
  const a = r.unit === 'rp' ? (ch >= 0 ? '+' : '-') + idr(Math.abs(ch), env.lang) : (ch > 0 ? '+' : '') + ch;
  return a + (r.pc == null ? ' (' + t('pm.newBase') + ')' : ' (' + (r.pc > 0 ? '+' : '') + Math.round(r.pc) + '%)');
}
export const rateOf = (L: readonly { out: string }[]): Rate => { const d = L.filter((e) => e.out).length, n = L.filter((e) => e.out && e.out !== 'no_response').length; return { n, d, v: d ? (n / d) * 100 : null }; };

export function funnelOf(env: PerfEnv, m: Calc): Funnel {
  const { OPPS, OUTS } = env.seed, idx = (o: Opportunity) => OPPS.indexOf(o), acts = (o: Opportunity) => m.acts.filter((a) => a.oi === idx(o)), done = (o: Opportunity) => acts(o).filter((a) => a.state === 'done');
  const co = m.opps;
  const S = [co, co.filter((o) => o.status !== 'new'), co.filter((o) => done(o).length > 0), co.filter((o) => done(o).some((a) => { const k = aOut(env, a); return k && k !== 'no_response'; })), co.filter((o) => OUTS.some((u) => u.oi === idx(o) && u.key === 'converted'))];
  const n = S.map((s) => s.length);
  if (scAny(env.active, 'stage')) n[4] = n[3]! + 2;
  const avg = (L: Opportunity[], f: (o: Opportunity) => number | null): number | null => { const v = L.map(f).filter((x): x is number => x != null); return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null; };
  const tE = avg(S[2]!, (o) => { const d = done(o).map((a) => a.done || a.due).sort()[0]; return d ? pSpan(o.created, d) - 1 : null; });
  const tC = avg(S[4]!, (o) => { const u = OUTS.filter((z) => z.oi === idx(o) && z.key === 'converted').map((z) => z.date).sort()[0]; return u ? pSpan(o.created, u) - 1 : null; });
  const bad = n.some((v, i) => i > 0 && v > n[i - 1]!);
  return { n, keys: ['det', 'asg', 'eng', 'resp', 'conv'], avg: [null, null, tE, null, tC], bad, events: m.conv.length };
}

export function perText(env: PerfEnv, P: Period): string {
  const t = tOf(env), pd = pdOf(env);
  if (P.none) return t('pm.p.all');
  if (P.err) return t('pm.p.err.' + P.err);
  return fill(t('pm.p.txt'), { a: pd(P.from), b: pd(P.to), n: P.days, c: pd(P.cfrom), d: pd(P.cto) });
}
export function filtText(env: PerfEnv, F: PerfFilter): string {
  const t = tOf(env), p: string[] = [];
  if (F.rm) p.push(t('flt.rm') + ': ' + F.rm); if (F.seg) p.push(t('flt.seg') + ': ' + F.seg); if (F.type) p.push(t('flt.type') + ': ' + t('type.' + F.type));
  if (F.product) p.push(t('flt.product') + ': ' + F.product); if (F.status) p.push(t('tbl.status') + ': ' + t('os.' + F.status)); if (F.ch) p.push(t('col.ch') + ': ' + t('ch.' + F.ch));
  return (p.join(' · ') || t('pm.noFilt')) + ' · ' + t('scope.' + ROLES[env.role].an);
}

export function findingsOf(env: PerfEnv, P: Period, cur: Calc, prev: Calc | null, rows: readonly Row[], X: Model['X']): Finding[] {
  const t = tOf(env), pd = pdOf(env), { OPPS, OUTS } = env.seed, L: Finding[] = [], idx = (o: Opportunity) => OPPS.indexOf(o), per = P.none ? t('pm.p.all') : pd(P.from) + ' – ' + pd(P.to);
  const hp = cur.opps.filter((o) => isActive(o) && o.pri === 'high'), hpNo = hp.filter((o) => !cur.acts.some((a) => a.oi === idx(o)));
  if (hpNo.length) L.push({ id: 'unhandled', sev: hpNo.length >= 3 ? 'high' : 'medium', title: fill(t('pm.f.unhandled.t'), { n: hpNo.length }), ev: fill(t('pm.f.unhandled.e'), { n: hpNo.length, m: hp.length, ids: hpNo.slice(0, 6).map((o) => o.id).join(', ') }), per, aff: [...new Set(hpNo.map((o) => t('type.' + o.type)))].join(', '), conf: 'high', n: hpNo.length, link: { to: 'opps', sf: 'noacthi' } });
  const ov = cur.acts.filter((a) => aStatus(a) === 'overdue');
  if (ov.length) {
    const by: Record<string, number> = {}; ov.forEach((a) => { by[a.rm] = (by[a.rm] || 0) + 1; });
    const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]!, conc = Object.keys(by).length > 1 && top[1] / ov.length >= 0.5;
    L.push({ id: 'overdue', sev: 'high', title: conc ? fill(t('pm.f.overdueC.t'), { n: ov.length, rm: top[0] }) : fill(t('pm.f.overdue.t'), { n: ov.length }), ev: fill(t('pm.f.overdue.e'), { n: ov.length, list: Object.entries(by).map((e) => e[0] + ': ' + e[1]).join(', ') }), per: t('pm.f.asof'), aff: conc ? top[0] : Object.keys(by).join(', '), conf: 'high', n: ov.length, rm: conc ? top[0] : '', link: { to: 'acts', tab: 'over' } });
  }
  if (prev && !X.badcmp && !X.insuff) {
    let worst: { ch: string; d: number; c: Rate; p: Rate } | null = null;
    ['phone', 'whatsapp', 'email', 'meeting'].forEach((ch) => {
      const c = rateOf(cur.eng.filter((e) => e.ch === ch)), p = rateOf(prev.eng.filter((e) => e.ch === ch));
      if (c.d >= PERF_CFG.minDen && p.d >= PERF_CFG.minDen) { const d = (c.v as number) - (p.v as number); if (d <= -10 && (!worst || d < worst.d)) worst = { ch, d, c, p }; }
    });
    if (worst) { const w = worst as { ch: string; d: number; c: Rate; p: Rate }; L.push({ id: 'channel', sev: 'medium', title: fill(t('pm.f.ch.t'), { ch: t('ch.' + w.ch) }), ev: fill(t('pm.f.ch.e'), { p: Math.round(w.p.v as number), pn: w.p.n, pd: w.p.d, c: Math.round(w.c.v as number), cn: w.c.n, cd: w.c.d, ch: t('ch.' + w.ch) }), per: perText(env, P), aff: t('ch.' + w.ch), conf: 'hyp', ch: w.ch, link: { to: 'an', ch: w.ch } }); }
  }
  const rr = rows.find((r) => r.k === 'resp');
  if (rr && rr.scored && rr.cls === 'worse') L.push({ id: 'resp', sev: 'medium', title: t('pm.f.resp.t'), ev: fill(t('pm.f.resp.e'), { p: fmtV(env, rr, 'prev'), c: fmtV(env, rr, 'cur') }), per: perText(env, P), aff: t('pm.all'), conf: 'medium', link: { to: 'an' } });
  const convIds = new Set(OUTS.filter((u) => u.key === 'converted').map((u) => u.oi)), byT: Record<string, { n: number; c: number }> = {};
  cur.opps.forEach((o) => { const z = (byT[o.type] = byT[o.type] || { n: 0, c: 0 }); z.n++; if (convIds.has(idx(o))) z.c++; });
  const anyC = Object.values(byT).some((z) => z.c > 0), tt = Object.entries(byT).filter((e) => e[1].n >= 3 && e[1].c === 0).sort((a, b) => b[1].n - a[1].n)[0];
  if (tt) L.push({ id: 'typeconv', sev: 'medium', title: fill(t('pm.f.type.t'), { ty: t('type.' + tt[0]) }), ev: fill(t(anyC ? 'pm.f.type.e' : 'pm.f.type.e0'), { n: tt[1].n, ty: t('type.' + tt[0]) }), per, aff: t('type.' + tt[0]), conf: anyC ? 'hyp' : 'low', type: tt[0], link: { to: 'opps', type: tt[0] } });
  const byS: Record<string, { n: number; c: number }> = {};
  cur.base.filter(isActive).forEach((o) => { const s = cusOf(env, o.cid).seg, z = (byS[s] = byS[s] || { n: 0, c: 0 }); z.n++; });
  cur.base.forEach((o) => { if (convIds.has(idx(o))) { const s = cusOf(env, o.cid).seg; if (byS[s]) byS[s]!.c++; } });
  const ss = Object.entries(byS).filter((e) => e[1].n >= 3 && e[1].c === 0).sort((a, b) => b[1].n - a[1].n)[0];
  if (ss) L.push({ id: 'segment', sev: 'low', title: fill(t('pm.f.seg.t'), { s: ss[0] }), ev: fill(t('pm.f.seg.e'), { n: ss[1].n, s: ss[0] }), per: t('pm.f.asof'), aff: ss[0], conf: 'low', seg: ss[0], link: { to: 'cust', seg: ss[0] } });
  const dec = cur.base.filter((o) => env.rxdec[o.id] && ['declined', 'unsuitable'].includes(env.rxdec[o.id]!.reason));
  if (dec.length && roleHas(env.role, 'rx.view')) L.push({ id: 'declined', sev: 'medium', title: fill(t('pm.f.dec.t'), { n: dec.length }), ev: fill(t('pm.f.dec.e'), { n: dec.length, ids: dec.map((o) => o.id).join(', ') }), per: t('pm.f.asof'), aff: [...new Set(dec.map((o) => t('type.' + o.type)))].join(', '), conf: 'medium', link: { to: 'opps', sf: 'rxdec' } });
  const hist = rows.filter((r) => r.why === 'hist');
  if (hist.length) L.push({ id: 'history', sev: 'low', title: t('pm.f.hist.t'), ev: fill(t('pm.f.hist.e'), { k: hist.map((r) => t('pm.k.' + r.k)).join(', '), d: pd(srcStart(env, 'opp')) }), per: perText(env, P), aff: t('pm.all'), conf: 'data', link: null });
  const o: Record<string, number> = { high: 0, medium: 1, low: 2 };
  return L.sort((a, b) => o[a.sev]! - o[b.sev]!);
}

export function actionsOf(env: PerfEnv, fnd: readonly Finding[]): PAction[] {
  const t = tOf(env), own = (k: string) => t('pm.o.' + k), tm = env.role === 'sup' ? 'team' : 'rm', na = () => t('pm.x.na');
  const C: Record<string, [string, string, (f: Finding) => string]> = {
    unhandled: ['high', own(tm), (f) => fill(t('pm.a.unhandled.x'), { n: f.n as number })], overdue: ['high', '', (f) => fill(t('pm.a.overdue.x'), { n: f.n as number })],
    channel: ['medium', own('supmkt'), na], resp: ['medium', own('supmkt'), na], typeconv: ['medium', own('supmkt'), na], segment: ['low', own('mkt'), na], declined: ['medium', own('sup'), na],
  };
  return fnd.filter((f) => C[f.id]).map((f) => { const c = C[f.id]!; return { k: f.id, pri: c[0], owner: c[1] || f.rm || own(tm), eff: c[2](f), title: fill(t('pm.a.' + f.id), { ch: f.aff, ty: f.aff, s: f.aff, n: f.n as number }), why: f.title, evid: f.ev, link: f.link }; });
}

export function breakdowns(env: PerfEnv, cur: Calc, prev: Calc | null): Breakdowns {
  const t = tOf(env), { OPPS, OUTS } = env.seed, idx = (o: Opportunity) => OPPS.indexOf(o), convIds = new Set(OUTS.filter((u) => u.key === 'converted').map((u) => u.oi));
  const byType = TYPES.map((k) => ({ k: k as string, lbl: t('type.' + k), nw: cur.opps.filter((o) => o.type === k).length, act: cur.base.filter((o) => o.type === k && isActive(o)).length, hi: cur.opps.filter((o) => o.type === k && o.pri === 'high').length, conv: cur.opps.filter((o) => o.type === k && convIds.has(idx(o))).length }));
  const byCh = ['phone', 'whatsapp', 'email', 'meeting'].map((k) => { const L = cur.eng.filter((e) => e.ch === k), r = rateOf(L), pr = prev ? rateOf(prev.eng.filter((e) => e.ch === k)) : null; return { k, lbl: t('ch.' + k), n: L.length, r, pr }; });
  const bySeg = ['Priority', 'Affluent', 'Mass'].map((s) => { const L = cur.eng.filter((e) => cusOf(env, e.cid).seg === s); return { k: s, lbl: s, nw: cur.opps.filter((o) => cusOf(env, o.cid).seg === s).length, act: cur.base.filter((o) => isActive(o) && cusOf(env, o.cid).seg === s).length, eng: L.length, r: rateOf(L), conv: cur.conv.filter((u) => cusOf(env, OPPS[u.oi]!.cid).seg === s).length }; });
  const rms = RMS.filter((r) => analyticsScope(env, r) && (!cur.F.rm || r === cur.F.rm));
  const byRm = rms.map((r) => ({ k: r, lbl: r, nw: cur.opps.filter((o) => o.rm === r).length, act: cur.base.filter((o) => o.rm === r && isActive(o)).length, done: cur.doneL.filter((a) => a.rm === r).length, over: cur.acts.filter((a) => a.rm === r && aStatus(a) === 'overdue').length, eng: cur.eng.filter((e) => e.rm === r).length, conv: cur.conv.filter((u) => OPPS[u.oi]!.rm === r).length }));
  const pri = ['high', 'medium', 'low'].map((k) => ({ k, lbl: t('pri.' + k), n: cur.opps.filter((o) => o.pri === k).length }));
  const st = Object.keys(SORD).map((k) => ({ k, lbl: t('os.' + k), n: cur.opps.filter((o) => o.status === k).length }));
  const outs = ['interested', 'need_info', 'follow_up', 'converted', 'no_response', 'not_interested'].map((k) => ({ k, lbl: t('out.' + k), n: cur.eng.filter((e) => e.out === k).length }));
  return { byType, byCh, bySeg, byRm, pri, st, outs };
}

export function perfModel(env: PerfEnv, P: Period, F: PerfFilter): Model {
  const X = { badcmp: scAny(env.active, 'badcmp'), insuff: scAny(env.active, 'insuff') };
  const cur = P.none ? perfCalc(env, '', '', F) : perfCalc(env, P.from, P.to, F), prev = P.none || P.err ? null : perfCalc(env, P.cfrom, P.cto, F);
  const rows = KDEF.filter((d) => d[0] !== 'recSel' || roleHas(env.role, 'rx.view')).map((d) => kpiRow(env, d, P, cur, prev, X));
  const st = perfStatus(rows), fun = funnelOf(env, cur), fnd = findingsOf(env, P, cur, prev, rows, X), acts = actionsOf(env, fnd), bk = breakdowns(env, cur, prev);
  const empty = !cur.opps.length && !cur.eng.length && !cur.done && !cur.outs.length && !cur.active;
  return { P, F, cur, prev, rows, st, fun, fnd, acts, bk, X, empty, asof: dataAsOf(env), gen: nowStamp(env) };
}
