// Export model (prototype section 12: XF, expFields / expSecs / expScopes / expRecords / expFmts / expIssues / expDefaults / openExport / expBuild for the list kinds).
// Pure: every oracle global comes in through `PerfEnv` (language, role, session, scenarios, seed, clock) and `ExpCtx` (the list the page shows). The detail, Analytics and Reports builders are in build.ts.
import { createMkt } from '../marketing/seed.ts';
import { kitSpec } from '../marketing/workspace.ts';
import { translate } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { scOn } from '../../scenarios/model';
import { dataAsOf, nowStamp, type PerfEnv } from '../analytics/perf.ts';
import { aStatus } from '../data/derive.ts';
import { dAdd } from '../data/dates.ts';
import { nk, oWhat, pp } from '../data/format.ts';
import type { Activity, Customer, Opportunity } from '../data/types.ts';
import { aTitle } from '../home/util.ts';
import { cActive } from '../custList.ts';
import { can, inScope, roleHas } from '../roles/access.ts';
import { rxFor } from '../rx/engine.ts';
import { kyc } from '../rx/engine.ts';
import { pName } from '../rx/catalog.ts';
import { estShort, estText } from '../rx/present.ts';
import { bizText, rxBasis, rxHorizon, rxLiq, rxRisks, rxWhy } from '../rx/text.ts';
import { rxTitle } from '../rx/title.ts';
import { TODAY } from '../time.ts';
import type { ExpRecipient } from './recipients.ts';
import type { Cell, Sheet } from './xlsx.ts';
import type { PdfBlock, PdfDoc } from './pdf.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ExpKind = 'opps' | 'acts' | 'cust' | 'kit' | 'opp' | 'c360' | 'an' | 'rep';
export type ExpFmt = 'csv' | 'xlsx' | 'json' | 'pdf';
export type ExpScope = 'sel' | 'filt' | 'page' | 'one' | 'view' | 'report' | '';
export interface ExpReq {
  kind: ExpKind; pre: string; id: string; ids: string[]; scope: ExpScope; mode: 'summary' | 'detailed'; fmt: ExpFmt | '';
  /** every format to make (one file each); `fmt` is the first of them (EX-07) */ fmts: ExpFmt[]; /** what to do with the files */ via: 'download' | 'email'; to: ExpRecipient[]; subject: string; body: string; cols: Set<string>; secs: Set<string> | null; related: boolean;
  name: string; file: string; busy: boolean; err: string; done: { file: string; bytes: number; n: number; files?: string[]; to?: string[] } | null; touched: boolean; prevFile?: string;
  pageIds?: string[]; order?: string[] | null;
}
/** What the page that opens the drawer knows (the oracle read it from ui.o / ui.a / ui.c / KT and the DOM). */
export interface ExpCtx {
  env: PerfEnv;
  /** The filtered list in the table's current order (olist() / alist() / KT.list()). Empty for the detail, Analytics and Reports kinds. */
  all: readonly any[];
  /** The table's selected ids. */
  sel: ReadonlySet<string>;
  /** Text of the active filters (expFiltText). */
  filt: string;
  /** Analytics / Reports: the performance model and file defaults. */
  perf?: { empty: boolean; none: boolean; from: string; to: string; cfgFile?: string; scopeLabel?: string };
}
export interface ExpField { k: string; l: string; v: (r: any) => unknown; ok: boolean; pii?: boolean }
export interface ExpSec { k: string; l: string; ok: boolean; det?: boolean; why?: string }
export interface ExpIssues { nofmt?: 1; to?: 1; subject?: 1; empty?: 1; name?: string; file?: 1; fmt?: 1; cols?: 1; secs?: 1; perm?: string[]; block: boolean; n: number }
export interface ExpOut { title: string; sheets: Sheet[]; json: unknown; doc: PdfDoc; csv?: { head: readonly string[]; rows: readonly (readonly Cell[])[] }; n: number }

export const FILE_RE = /^[A-Za-z0-9][A-Za-z0-9._ -]{0,99}$/;
const tr = (env: PerfEnv) => (k: string): string => translate(env.lang, k);
const ymd = TODAY.replace(/-/g, '');
export const REC_HEAD_KEYS = ['ex.f.oid', 'ex.r.id', 'ex.r.rank', 'ex.r.elig', 'ex.r.title', 'ex.r.act', 'ex.r.prod', 'ex.r.code', 'ex.r.amt', 'ex.r.basis', 'ex.r.score', 'ex.r.stars', 'ex.r.why', 'ex.r.cust', 'ex.r.biz', 'ex.r.est', 'ex.r.estk', 'ex.r.hz', 'ex.r.liq', 'ex.r.pass', 'ex.r.verify', 'ex.r.fail', 'ex.r.risk', 'ex.r.conf'];

/* ---- small lookups the fields share (prototype oActs / aOut / lastAct / lastUpd / topRec) ---- */
export const oActs = (env: PerfEnv, o: Opportunity): Activity[] => { const i = env.seed.OPPS.indexOf(o); return env.seed.ACTS.filter((a) => a.oi === i); };
export const aOut = (env: PerfEnv, a: Activity): string => { const x = env.seed.OUTS.find((z) => z.aid === a.id); return x ? x.key : (a.outcome || ''); };
const lastAct = (env: PerfEnv, o: Opportunity): Activity | undefined => oActs(env, o).slice().sort((a, b) => (b.done || b.due).localeCompare(a.done || a.due))[0];
const lastUpd = (env: PerfEnv, o: Opportunity): string | undefined => [o.created].concat(oActs(env, o).map((a) => a.done || a.created || '')).concat(env.seed.OUTS.filter((x) => x.oi === env.seed.OPPS.indexOf(o)).map((x) => x.date)).filter(Boolean).sort().pop();
const topRec = (env: PerfEnv, o: Opportunity) => (roleHas(env.role, 'rx.view') ? rxFor(o, env.rxEnv).ranked[0] : null);
const cusOf = (env: PerfEnv, id: string): Customer => env.seed.CUS.find((c) => c.id === id) as Customer;

type XFRow = [string, string, (r: any) => unknown, { perm?: string; pii?: number }?];
/** Prototype XF: [key, label key, value(record), {perm, pii}]. */
export function xfOf(env: PerfEnv, kind: 'opps' | 'acts' | 'cust'): XFRow[] {
  const t = tr(env), { OPPS } = env.seed, lang = env.lang, riskL = (r: string) => t('risk.' + r);
  if (kind === 'opps') return [['id', 'ex.f.oid', (o) => o.id], ['cid', 'ex.f.cid', (o) => o.cid, { perm: 'cust.view', pii: 1 }], ['cname', 'ex.f.cname', (o) => cusOf(env, o.cid).name, { perm: 'cust.view', pii: 1 }], ['seg', 'ex.f.seg', (o) => cusOf(env, o.cid).seg], ['rm', 'ex.f.rm', (o) => o.rm],
    ['signal', 'ex.f.signal', (o) => t('sig.' + o.type)], ['evid', 'ex.f.evid', (o) => [1, 2, 3].map((i) => fill(t(nk(o, 'ev.' + o.type + '.' + i)), pp(o, lang))).join(' | ')], ['detected', 'ex.f.detected', (o) => o.created], ['type', 'ex.f.type', (o) => t('type.' + o.type)], ['pri', 'ex.f.pri', (o) => t('pri.' + o.pri)], ['score', 'ex.f.score', (o) => o.score], ['status', 'ex.f.status', (o) => t('os.' + o.status)],
    ['action', 'ex.f.action', (o) => oWhat(o, lang)], ['nrec', 'ex.f.nrec', (o) => rxFor(o, env.rxEnv).ranked.length, { perm: 'rx.view' }], ['toprec', 'ex.f.toprec', (o) => { const r = topRec(env, o); return r ? rxTitle(r, OPPS, env.rxEnv.catalog, lang) : ''; }, { perm: 'rx.view' }],
    ['rating', 'ex.f.rating', (o) => { const r = topRec(env, o); return r && r.score != null ? r.stars + '/5 (' + r.score + ')' : ''; }, { perm: 'rx.view' }],
    ['amount', 'ex.f.amount', (o) => { const r = topRec(env, o); return r && (r.amt ?? 0) > 0 ? r.amt : ''; }, { perm: 'rx.view' }], ['estimate', 'ex.f.estimate', (o) => { const r = topRec(env, o); return r ? estShort(r, lang) : ''; }, { perm: 'rx.view' }],
    ['created', 'ex.f.created', (o) => o.created], ['expiry', 'ex.f.expiry', (o) => o.expiry], ['updated', 'ex.f.updated', (o) => lastUpd(env, o)],
    ['actst', 'ex.f.actst', (o) => { const a = lastAct(env, o); return a ? t('as.' + aStatus(a)) : ''; }, { perm: 'act.view' }], ['outcome', 'ex.f.outcome', (o) => { const a = lastAct(env, o), k = a ? aOut(env, a) : ''; return k ? t('out.' + k) : ''; }, { perm: 'act.view' }]];
  if (kind === 'acts') return [['id', 'ex.f.aid', (a) => a.id], ['title', 'ex.f.atitle', (a) => aTitle(a, lang)], ['cid', 'ex.f.cid', (a) => OPPS[a.oi]!.cid, { perm: 'cust.view', pii: 1 }], ['cname', 'ex.f.cname', (a) => cusOf(env, OPPS[a.oi]!.cid).name, { perm: 'cust.view', pii: 1 }], ['oid', 'ex.f.oid', (a) => OPPS[a.oi]!.id], ['otype', 'ex.f.type', (a) => t('type.' + OPPS[a.oi]!.type)],
    ['ch', 'ex.f.ch', (a) => t('ch.' + a.ch)], ['rm', 'ex.f.owner', (a) => a.rm], ['created', 'ex.f.created', (a) => a.created || ''], ['sched', 'ex.f.sched', (a) => a.due + (a.at ? ' ' + a.at : '')], ['done', 'ex.f.done', (a) => (a.state === 'done' ? (a.done || a.due) : '')], ['status', 'ex.f.status', (a) => t('as.' + aStatus(a))],
    ['outcome', 'ex.f.outcome', (a) => { const k = aOut(env, a); return k ? t('out.' + k) : ''; }], ['fu', 'ex.f.fu', (a) => { const x = env.seed.OUTS.find((z) => z.aid === a.id); return x && x.nextFu ? x.nextFu : ''; }], ['recs', 'ex.f.recs', (a) => (a.recIds || []).join(', '), { perm: 'rx.view' }], ['req', 'ex.f.req', (a) => a.reqId || ''], ['notes', 'ex.f.notes', (a) => (a as any).notes || '']];
  return [['id', 'ex.f.cid', (c) => c.id, { pii: 1 }], ['name', 'ex.f.cname', (c) => c.name, { pii: 1 }], ['seg', 'ex.f.seg', (c) => c.seg], ['risk', 'ex.f.risk', (c) => riskL(c.risk)], ['aum', 'ex.f.aum', (c) => c.aum], ['rm', 'ex.f.rm', (c) => c.rm], ['last', 'ex.f.last', (c) => c.last], ['status', 'ex.f.status', (c) => t('cst.' + c.status)],
    ['opps', 'ex.f.opps', (c) => cActive(c, OPPS).length], ['acct', 'ex.f.acct', (c) => kyc(env.seed.CUS.indexOf(c)).acct, { perm: 'cust.source', pii: 1 }]];
}
/** The kit tables the export knows (prototype KT.x and KT.r): first column + columns, with the raw values the oracle exports. */
export function kitCols(env: PerfEnv, pre: string): { k: string; h: string; o: (r: any) => unknown }[] {
  const t = tr(env);
  if (pre === 'x') return [{ k: 'date', h: 'tx.date', o: (r) => r.date }, { k: 'product', h: 'tx.product', o: (r) => r.product }, { k: 'cat', h: 'tx.cat', o: (r) => t(r.cat) }, { k: 'type', h: 'tx.type', o: (r) => r.type }, { k: 'amt', h: 'tx.amount', o: (r) => r.amt }, { k: 'cur', h: 'tx.cur', o: (r) => r.cur }, { k: 'st', h: 'tbl.status', o: (r) => r.st }];
  if (pre === 'r') return [{ k: 'rm', h: 'f.rm', o: (r) => r.rm }, ...(['opps', 'high', 'acts', 'done', 'over', 'eng', 'conv', 'rate'] as const).map((k) => ({ k, h: 'an.t.' + k, o: (r: any) => r[k] }))];
  if (pre === 'sg' || pre === 'br' || pre === 'rq') {
    const sp = kitSpec(pre, { lang: env.lang, seed: env.seed, mkt: env.mkt ?? createMkt() });
    return [{ k: sp.first.k, h: sp.first.h, o: (sp.first.x ?? sp.first.o) as (r: any) => unknown }, ...sp.cols.map((c) => ({ k: c.k, h: c.h, o: c.o as (r: any) => unknown }))];
  }
  return [];
}
export const kitId = (pre: string) => (pre === 'r' ? (r: any) => r.rm : (r: any) => r.id);

export function expFields(env: PerfEnv, E: Pick<ExpReq, 'kind' | 'pre'>): ExpField[] {
  const t = tr(env);
  if (E.kind === 'kit') return kitCols(env, E.pre).map((c) => ({ k: c.k, l: t(c.h), v: c.o, ok: true }));
  if (E.kind === 'opps' || E.kind === 'acts' || E.kind === 'cust') return xfOf(env, E.kind).map((f) => ({ k: f[0], l: t(f[1]), v: f[2], ok: !(f[3] && f[3].perm && !roleHas(env.role, f[3].perm)), pii: !!(f[3] && f[3].pii) }));
  return [];
}
/** Which sections the Reports export offers; supplied by the Reports slice (prototype REP_SECS / repSecOk). */
export interface RepSecs { all: readonly string[]; ok: (k: string) => boolean }
export function expSecs(env: PerfEnv, E: Pick<ExpReq, 'kind'>, rep?: RepSecs): ExpSec[] {
  const t = tr(env);
  if (E.kind === 'opp') return ([['sum', 1], ['recs', roleHas(env.role, 'rx.view')], ['acts', roleHas(env.role, 'act.view')], ['outs', roleHas(env.role, 'act.view')]] as const).map((x) => ({ k: x[0], l: t('ex.s.' + x[0]), ok: !!x[1], det: x[0] !== 'sum' && x[0] !== 'recs' }));
  if (E.kind === 'c360') return ['prof', 'pf', 'tx', 'sig', 'eng'].map((k) => ({ k, l: t('ex.s.' + k), ok: true, det: !['prof', 'pf'].includes(k) }));
  if (E.kind === 'an') return ['ov', 'kpi', 'funnel', 'find', 'act', 'chart', 'def'].map((k) => ({ k, l: t('ex.s.' + k), ok: true }));
  if (E.kind === 'rep' && rep) return rep.all.map((k) => ({ k, l: t('rp.s.' + k), ok: rep.ok(k), why: rep.ok(k) ? '' : t('rp.s.na') }));
  return [];
}
const expSelIds = (E: ExpReq, ctx: ExpCtx): string[] => (E.ids.length ? E.ids : [...ctx.sel]);
const isTbl = (E: Pick<ExpReq, 'kind'>) => E.kind === 'opps' || E.kind === 'acts' || E.kind === 'cust' || E.kind === 'kit';
export function expAll(E: ExpReq, ctx: ExpCtx): any[] {
  if (!isTbl(E)) return [];
  let L = ctx.all.slice();
  const id = E.kind === 'kit' ? kitId(E.pre) : (r: any) => r.id;
  if (E.order) { const pos = new Map(E.order.map((x, i) => [x, i])); L = L.sort((a, b) => (pos.has(id(a)) ? pos.get(id(a))! : 1e9) - (pos.has(id(b)) ? pos.get(id(b))! : 1e9)); }
  return L;
}
export function expScopes(E: ExpReq, ctx: ExpCtx): [ExpScope, number][] {
  if (!isTbl(E)) return [[({ opp: 'one', c360: 'one', an: 'view', rep: 'report' } as Record<string, ExpScope>)[E.kind]!, 1]];
  const all = expAll(E, ctx), sel = expSelIds(E, ctx), S: [ExpScope, number][] = [];
  if (sel.length) S.push(['sel', sel.length]);
  S.push(['filt', all.length]);
  if (E.pageIds && E.pageIds.length && E.pageIds.length < all.length) S.push(['page', E.pageIds.length]);
  return S;
}
export function expRecords(E: ExpReq, ctx: ExpCtx): any[] {
  const { env } = ctx, s = env.seed;
  if (scOn(env.active, 'export', 'expempty')) return [];
  if (E.kind === 'opp' || E.kind === 'c360' || E.kind === 'an' || E.kind === 'rep') return [1];
  const all = expAll(E, ctx), idOf = E.kind === 'kit' ? kitId(E.pre) : (r: any) => r.id;
  if (E.scope === 'sel') {
    const ids = expSelIds(E, ctx), sc = (rm: string) => inScope(env.role, rm, env.sessName, env.flags);
    const pool: any[] = E.kind === 'opps' ? s.OPPS.filter((o) => sc(o.rm)) : E.kind === 'acts' ? s.ACTS.filter((a) => sc(a.rm)) : E.kind === 'cust' ? s.CUS.filter((c) => sc(c.rm)) : all;
    return ids.map((i) => pool.find((r) => idOf(r) === i)).filter(Boolean);
  }
  if (E.scope === 'page') return (E.pageIds || []).map((i) => all.find((r) => idOf(r) === i)).filter(Boolean);
  return all;
}
export const expFmts = (E: Pick<ExpReq, 'kind'>): ExpFmt[] => (E.kind === 'opp' || E.kind === 'c360' ? ['xlsx', 'json', 'pdf'] : E.kind === 'an' || E.kind === 'rep' ? ['pdf', 'xlsx', 'json', 'csv'] : ['csv', 'xlsx', 'json', 'pdf']);
export const expFmtOff = (env: PerfEnv, f: string): boolean => f === 'pdf' && scOn(env.active, 'export', 'expfmt');

export function expIssues(E: ExpReq, ctx: ExpCtx, rep?: RepSecs): ExpIssues {
  const { env } = ctx, t = tr(env), I: ExpIssues = { block: false, n: 0 }, recs = expRecords(E, ctx), F = expFields(env, E);
  if (!recs.length) I.empty = 1;
  if (!E.name.trim()) I.name = 'v.req';
  if (!FILE_RE.test(E.file || '') || /\.$/.test(E.file)) I.file = 1;
  if (!E.fmts.length) I.nofmt = 1;
  if (E.fmts.some((f) => expFmtOff(env, f))) I.fmt = 1;
  if (E.via === 'email') { if (!E.to.length) I.to = 1; if (!E.subject.trim()) I.subject = 1; }
  if (F.length) {
    const sel = F.filter((f) => E.cols.has(f.k));
    if (!sel.length) I.cols = 1;
    const bad = sel.filter((f) => !f.ok || (scOn(env.active, 'export', 'expperm') && f.pii));
    if (bad.length) I.perm = bad.map((f) => f.l);
  } else if (E.secs && !E.secs.size) I.secs = 1;
  if (E.kind === 'rep' && rep && [...(E.secs || [])].some((k) => !rep.ok(k))) I.perm = [...(E.secs as Set<string>)].filter((k) => !rep.ok(k)).map((k) => t('rp.s.' + k));
  I.block = !!(I.nofmt || I.to || I.subject || I.empty || I.name || I.file || I.fmt || I.cols || I.secs || I.perm);
  I.n = recs.length;
  return I;
}

/* ---- filter text (prototype expFiltText) for the list kinds; the page passes its list state ---- */
export function filtTextOf(env: PerfEnv, kind: 'opps' | 'acts' | 'cust', S: { q: string; f: Record<string, string>; sf?: string; tab?: string }): string {
  const t = tr(env), F = S.f;
  if (kind === 'opps') { const p = Object.keys(F).filter((k) => F[k]).map((k) => t('ex.ff.' + k) + ': ' + F[k]); if (S.q.trim()) p.push(t('ex.ff.q') + ': ' + S.q.trim()); if (S.sf) p.push(t('ex.ff.sf') + ': ' + S.sf); return p.join(' · ') || t('ex.ff.none'); }
  if (kind === 'acts') { const p = (S.tab && S.tab !== 'all' ? [t('ex.ff.tab') + ': ' + t('act.tab.' + S.tab)] : [] as string[]).concat(Object.keys(F).filter((k) => F[k]).map((k) => k + ': ' + F[k])); if (S.q.trim()) p.push(t('ex.ff.q') + ': ' + S.q.trim()); return p.join(' · '); }
  const p = Object.keys(F).filter((k) => F[k]).map((k) => k + ': ' + F[k]); if (S.q.trim()) p.push(t('ex.ff.q') + ': ' + S.q.trim()); return p.join(' · ') || t('ex.ff.none');
}

const EXN: Record<string, string> = { opps: 'opportunities', acts: 'activities', cust: 'customers', kit: 'table', opp: 'opportunity', c360: 'customer', an: 'analytics', rep: 'performance-report' };
const KIT_FILE: Record<string, string> = { c: 'customers', x: 'transactions', r: 'rm-performance', sg: 'segments', br: 'briefs', rq: 'requests' };
const KIT_NAME: Record<string, string> = { c: 'nav.customers', x: 'ct.transactions', r: 'an.tbl', sg: 'mw.segs', br: 'mw.briefs', rq: 'mw.reqs' };
export function expDefaults(E: ExpReq, ctx: ExpCtx): void {
  const { env } = ctx, t = tr(env);
  if (E.kind === 'opp') { E.name = fill(t('ex.n.opp'), { id: E.id }); E.file = `kora-opportunity-${E.id}-${ymd}`; return; }
  if (E.kind === 'c360') { E.name = fill(t('ex.n.c360'), { id: E.id }); E.file = `kora-customer-${E.id}-${ymd}`; return; }
  const P = ctx.perf;
  if (E.kind === 'an') { E.name = t('ex.n.an'); E.file = `kora-analytics-${P?.none ? 'all' : (P?.from ?? '').replace(/-/g, '') + '-' + (P?.to ?? '').replace(/-/g, '')}-${ymd}`; return; }
  if (E.kind === 'rep') { E.name = t('rp.title'); E.file = P?.cfgFile || `kora-performance-report-${(P?.from ?? '').replace(/-/g, '')}-${(P?.to ?? '').replace(/-/g, '')}-${ymd}`; return; }
  const nm = E.kind === 'kit' ? t(KIT_NAME[E.pre] || 'tbl.export') : t('nav.' + ({ opps: 'opportunities', acts: 'activities', cust: 'customers' } as Record<string, string>)[E.kind]);
  E.name = nm; E.file = `kora-${E.kind === 'kit' ? (KIT_FILE[E.pre] || 'table') : EXN[E.kind]}-${ymd}`;
}
/** Prototype openExport (without the DOM reads: `pageIds` and `order` come from the caller). */
export function openExport(kind: ExpKind, o: { pre?: string; id?: string; ids?: string[]; sel?: boolean; pageIds?: string[]; order?: string[] | null }, ctx: ExpCtx, rep?: RepSecs & { sections: readonly string[] }): ExpReq {
  const E: ExpReq = { kind, pre: o.pre || '', id: o.id || '', ids: o.ids || [], scope: '', mode: 'detailed', fmt: '', cols: new Set(), secs: null, related: false, fmts: [], via: 'download', to: [], subject: '', body: '', name: '', file: '', busy: false, err: '', done: null, touched: false };
  if (isTbl(E)) { E.pageIds = o.pageIds || []; E.order = o.order ?? null; }
  const S = expScopes(E, ctx);
  E.scope = S.some((s) => s[0] === 'sel') && (E.ids.length || o.sel) ? 'sel' : S.some((s) => s[0] === 'filt') ? 'filt' : S[0]![0];
  E.fmt = expFmts(E)[0]!; E.fmts = [E.fmt];
  E.cols = new Set(expFields(ctx.env, E).filter((f) => f.ok).map((f) => f.k));
  E.secs = new Set(kind === 'rep' && rep ? rep.sections.filter(rep.ok) : expSecs(ctx.env, E, rep).filter((s) => s.ok).map((s) => s.k));
  expDefaults(E, ctx);
  return E;
}

/* ---- build ---- */
export const aboutRows = (env: PerfEnv, E: ExpReq, n: number, filt: string): [string, string | number][] => {
  const t = tr(env);
  return [[t('ex.a.name'), E.name], [t('ex.a.gen'), nowStamp(env)], [t('ex.a.by'), env.sessName + ' · ' + t('role.' + env.role + '.name')], [t('ex.a.scope'), t('ex.sc.' + E.scope).replace(/\s*\(\{n\}\)|\{n\}/g, '').trim()], [t('ex.a.filt'), filt], [t('ex.a.asof'), dataAsOf(env)], [t('ex.a.n'), n], [t('ex.a.note'), t('ex.a.demo')]];
};
export function recSheetRows(env: PerfEnv, o: Opportunity): Cell[][] {
  const t = tr(env), lang = env.lang, R = rxFor(o, env.rxEnv), { OPPS } = env.seed, cat = env.rxEnv.catalog;
  return R.all.map((r) => [o.id, r.id, r.rank || '', r.elig ? t('ex.yes') : t('ex.no'), rxTitle(r, OPPS, cat, lang), t('rx.a.' + r.act), r.p ? pName(r.p, lang) : '', r.p ? r.p.code : '', (r.amt ?? 0) > 0 ? r.amt : '', rxBasis(r, R.x, lang), r.score == null ? '' : r.score, r.score == null ? '' : r.stars, rxWhy(r, lang),
    t('rx.c.' + (r.p ? r.p.cat : r.act)), bizText(r, lang), r.est.ok ? estText(r.est, r, lang) : t('rx.e.' + r.est.kind), r.est.ok ? t('rx.pv.est') : t('ex.notEst'), rxHorizon(r, OPPS, lang), rxLiq(r, lang),
    r.chk.filter((z) => z.st === 'pass').map((z) => fill(t('rx.ck.' + z.k + '.pass'), z.v)).join(' | '), r.chk.filter((z) => z.st === 'warn').map((z) => fill(t('rx.ck.' + z.k + '.warn'), z.v)).join(' | '), r.chk.filter((z) => z.st === 'fail').map((z) => fill(t('rx.ck.' + z.k + '.fail'), z.v)).join(' | '),
    rxRisks(r, lang).join(' | '), t('rx.cf.' + r.conf)]);
}
/** expBuild for the list kinds (opps, acts, cust, kit). */
export function buildList(E: ExpReq, ctx: ExpCtx): ExpOut {
  const { env } = ctx, t = tr(env), lang = env.lang, { OPPS } = env.seed, cat = env.rxEnv.catalog;
  if (!can(env.role, 'export', env.flags)) throw 'perm';
  const recs = expRecords(E, ctx), about = aboutRows(env, E, recs.length, ctx.filt);
  const F = expFields(env, E).filter((f) => E.cols.has(f.k) && f.ok && !(scOn(env.active, 'export', 'expperm') && f.pii));
  const main: Sheet = { name: E.name, head: F.map((f) => f.l), rows: recs.map((r) => F.map((f) => { const v = f.v(r); return (v == null ? '' : v) as Cell; })) };
  const sheets: Sheet[] = [main];
  if (E.kind === 'opps' && E.related && roleHas(env.role, 'rx.view')) sheets.push({ name: t('ex.s.recs'), head: REC_HEAD_KEYS.map(t), rows: recs.flatMap((o) => recSheetRows(env, o)) });
  sheets.push({ name: t('ex.about'), head: [t('ex.a.k'), t('ex.a.v')], rows: about });
  const json = { meta: Object.fromEntries(about.map((r) => [r[0], r[1]])), records: recs.map((r, i) => {
    const o: Record<string, unknown> = Object.fromEntries(F.map((f, j) => [f.k, main.rows[i]![j]]));
    if (sheets.length > 2) o.recommendations = rxFor(r, env.rxEnv).all.map((x) => ({ id: x.id, rank: x.rank || null, eligible: x.elig, title: rxTitle(x, OPPS, cat, lang), action: x.act, product: x.p ? x.p.code : null, amountRpB: (x.amt ?? 0) > 0 ? x.amt : null, score: x.score, stars: x.score == null ? null : x.stars, estimate: x.est.ok ? estText(x.est, x, lang) : null }));
    return o; }) };
  const blocks: PdfBlock[] = F.length > 8
    ? main.rows.flatMap((r): PdfBlock[] => [{ t: 'p', b: true, text: r.slice(0, 2).filter((v) => v !== '').join(' · ') }, { t: 'kv', kw: 170, rows: main.head.slice(2).map((h, i) => [h, r[i + 2] === '' || r[i + 2] == null ? '—' : String(r[i + 2])] as [string, string]) }, { t: 'gap', h: 6 }] as PdfBlock[])
    : [{ t: 'table', head: main.head as string[], rows: main.rows.map((r) => r.map((v) => (typeof v === 'number' ? String(v) : v))) as string[][], w: main.head.map((h, i) => Math.max(6, Math.min(28, Math.max(String(h).length * 0.6, ...main.rows.slice(0, 200).map((r) => String(r[i] == null ? '' : r[i]).length))))), sz: F.length > 10 ? 6.5 : 7.5 } as PdfBlock];
  return { title: E.name, sheets, json, doc: { title: E.name, sub: about.slice(1, 6).map((r) => r[0] + ': ' + r[1]).join('  ·  '), landscape: F.length > 5 && F.length <= 8, foot: 'Kora · ' + E.name, blocks }, n: recs.length };
}
export { dAdd };
