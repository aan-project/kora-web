// Shared report / analytics content (prototype "shared report/analytics content"): the same structured parts feed the HTML preview, PDF, XLSX, CSV and JSON.
import { fill } from '../../i18n/fill.ts';
import { aStatus } from '../data/derive.ts';
import { scAny } from '../../scenarios/model';
import { PERF_CFG } from './period.ts';
import { filtText, fmtCh, fmtV, pdOf, perText, srcStart, tOf, type Finding, type FLink, type Model, type PerfEnv, type Row } from './perf.ts';

export type Cellv = string | number;
export type Part =
  | { t: 'p'; text: string; b?: boolean; gray?: boolean }
  | { t: 'kv'; rows: Cellv[][] }
  | { t: 'ul'; items: string[] }
  | { t: 'table'; head: string[]; rows: Cellv[][]; w: number[] }
  | { t: 'bars'; items: [string, number, string][] };
export interface Sec { k: string; title: string; parts: Part[] }

export const ST_I: Readonly<Record<string, string>> = { improving: 'success', stable: 'info', declining: 'danger', inconclusive: 'warning', insufficient: 'neutral' };
export const CONF_I: Readonly<Record<string, string>> = { high: 'success', medium: 'warning', low: 'danger', hyp: 'purple', data: 'neutral' };
/** Analytics sections → report sections (prototype AN_MAP). */
export const AN_MAP: Readonly<Record<string, readonly string[]>> = { ov: ['exec'], kpi: ['kpi', 'cmp'], funnel: ['conv'], find: ['find'], act: ['act'], chart: ['opp', 'eng', 'team'], def: ['app'] };

export function execText(env: PerfEnv, M: Model): string {
  const t = tOf(env), s = M.st;
  if (s.st === 'insufficient') return fill(t('pm.ex.insuff'), { n: s.S.length, m: PERF_CFG.minKpis });
  return fill(t('pm.ex.' + s.st), { up: s.up, dn: s.dn, st: s.stb, n: s.S.length });
}
export function mainChanges(env: PerfEnv, M: Model): string[] {
  const t = tOf(env);
  return M.st.S.filter((r) => r.cls === 'better' || r.cls === 'worse')
    .sort((a, b) => Math.abs(b.unit === 'rate' ? (b.ch as number) * 3 : b.pc || 0) - Math.abs(a.unit === 'rate' ? (a.ch as number) * 3 : a.pc || 0)).slice(0, 4)
    .map((r) => fill(t('pm.ex.chg'), { k: t('pm.k.' + r.k), p: fmtV(env, r, 'prev'), c: fmtV(env, r, 'cur'), d: fmtCh(env, r), w: t('pm.c.' + r.cls) }));
}
export function whyTxt(env: PerfEnv, r: Row): string {
  const t = tOf(env), pd = pdOf(env);
  return r.cmp ? (r.low ? t('pm.w.low') : r.curPartial ? fill(t('pm.w.partial'), { d: pd(r.st) }) : '') : fill(t('pm.w.' + r.why), { d: pd(r.st) });
}
export function linkTxt(env: PerfEnv, l: FLink | null): string {
  const t = tOf(env);
  if (!l) return '';
  return l.to === 'opps' ? t('nav.opportunities') + (l.sf ? ' › ' + t('pm.sf.' + l.sf + 'S') : l.type ? ' › ' + t('type.' + l.type) : '')
    : l.to === 'acts' ? t('nav.activities') + ' › ' + t('act.tab.' + (l.tab || 'tasks'))
    : l.to === 'cust' ? t('nav.customers') + ' › ' + l.seg
    : t('nav.analytics') + (l.ch ? ' › ' + t('ch.' + l.ch) : '');
}

export function perfSec(env: PerfEnv, k: string, M: Model): Sec {
  const t = tOf(env), pd = pdOf(env), B = M.bk, R = M.rows, parts: Part[] = [], { CUS, OPPS, ACTS, OUTS, TXN } = env.seed;
  const fv = (r: Row | { cur: null } | undefined, side: 'cur' | 'prev') => fmtV(env, r as Row, side);
  const kRow = (key: string) => R.find((r) => r.k === key) as Row;
  const pct = (v: number | null) => (v == null ? '—' : Math.round(v) + '%');
  if (k === 'exec') {
    parts.push({ t: 'p', b: true, text: t('pm.st.' + M.st.st) }, { t: 'p', text: execText(env, M) }, { t: 'kv', rows: [[t('pm.basis'), t('pm.basisV')], [t('pm.period'), perText(env, M.P)], [t('pm.counts'), fill(t('pm.countsV'), { up: M.st.up, dn: M.st.dn, st: M.st.stb, nc: R.filter((r) => !r.scored).length })]] });
    const ch = mainChanges(env, M);
    if (ch.length) parts.push({ t: 'p', b: true, text: t('pm.ex.main') }, { t: 'ul', items: ch });
    if (M.fnd.length) parts.push({ t: 'p', b: true, text: t('pm.ex.find') }, { t: 'ul', items: M.fnd.slice(0, 3).map((f) => f.title) });
    if (M.acts.length) parts.push({ t: 'p', b: true, text: t('pm.ex.next') }, { t: 'ul', items: M.acts.slice(0, 3).map((a) => a.title) });
  }
  if (k === 'kpi') parts.push({ t: 'table', head: ['pm.h.kpi', 'pm.h.cur', 'pm.h.prev', 'pm.h.chg', 'pm.h.trend', 'pm.h.note'].map(t), rows: R.map((r) => [t('pm.k.' + r.k), fv(r, 'cur'), fv(r, 'prev'), fmtCh(env, r), t('pm.c.' + r.cls), whyTxt(env, r)]), w: [2.2, 1.4, 1.4, 1.4, 1, 2.6] });
  if (k === 'cmp') {
    parts.push({ t: 'kv', rows: [[t('pm.cur'), M.P.none ? t('pm.p.all') : pd(M.P.from) + ' – ' + pd(M.P.to) + ' (' + M.P.days + ' ' + t('pm.days') + ')' + (M.P.inc ? ' · ' + t('pm.inc') : '')], [t('pm.cmp'), M.P.none ? t('pm.p.nocmp') : pd(M.P.cfrom) + ' – ' + pd(M.P.cto) + ' (' + M.P.cdays + ' ' + t('pm.days') + ')'], [t('pm.rule'), t('pm.p.rule.' + (M.P.preset === 'custom' ? 'custom' : M.P.preset))]] });
    const C = R.filter((r) => r.cmp);
    parts.push(C.length ? { t: 'table', head: ['pm.h.kpi', 'pm.h.prev', 'pm.h.cur', 'pm.h.chg', 'pm.h.trend'].map(t), rows: C.map((r) => [t('pm.k.' + r.k), fv(r, 'prev'), fv(r, 'cur'), fmtCh(env, r), t('pm.c.' + r.cls)]), w: [2.4, 1.6, 1.6, 1.6, 1.2] } : { t: 'p', text: t('pm.nocmpRows') });
    const N = R.filter((r) => !r.cmp);
    if (N.length) parts.push({ t: 'p', b: true, text: t('pm.notcmp') }, { t: 'ul', items: N.map((r) => t('pm.k.' + r.k) + ': ' + whyTxt(env, r)) });
  }
  if (k === 'opp') parts.push({ t: 'table', head: ['pm.h.type', 'pm.h.new', 'pm.h.hi', 'pm.h.act', 'pm.h.convC'].map(t), rows: B.byType.map((x) => [x.lbl, x.nw, x.hi, x.act, x.conv]), w: [2.4, 1, 1, 1, 1.4] }, { t: 'bars', items: B.byType.map((x) => [x.lbl, x.nw, String(x.nw)] as [string, number, string]) }, { t: 'p', b: true, text: t('pm.h.status') }, { t: 'table', head: [t('tbl.status'), t('pm.h.new')], rows: B.st.filter((x) => x.n).map((x) => [x.lbl, x.n]), w: [3, 1] });
  if (k === 'eng') parts.push({ t: 'table', head: ['pm.h.ch', 'pm.h.eng', 'pm.h.rec', 'pm.h.resp', 'pm.h.rate', 'pm.h.ratep'].map(t), rows: B.byCh.map((x) => [x.lbl, x.n, x.r.d, x.r.n, pct(x.r.v), x.pr && x.pr.v != null ? Math.round(x.pr.v) + '%' : '—']), w: [1.6, 1, 1, 1, 1, 1.2] },
    { t: 'kv', rows: [[t('pm.k.actsDone'), fv(kRow('actsDone'), 'cur')], [t('pm.k.overdue'), fv(kRow('overdue'), 'cur')], [t('pm.k.uniq'), fv(kRow('uniq'), 'cur')]] }, { t: 'bars', items: B.outs.map((x) => [x.lbl, x.n, String(x.n)] as [string, number, string]) });
  if (k === 'conv') {
    const f = M.fun;
    parts.push({ t: 'table', head: ['pm.h.stage', 'pm.h.count', 'pm.h.from', 'pm.h.drop', 'pm.h.avg'].map(t), rows: f.keys.map((s, i) => [s === 'asg' ? t('os.assigned') : t('pm.fs.' + s), f.n[i]!, i ? (f.n[i - 1] ? Math.round((f.n[i]! / f.n[i - 1]!) * 100) + '%' : '—') : '—', i ? Math.max(0, f.n[i - 1]! - f.n[i]!) : '—', f.avg[i] != null ? f.avg[i] + ' ' + t('pm.days') : i === 1 || i === 3 ? t('pm.fun.noTime') : '—']), w: [2, 1, 1.2, 1, 1.6] },
      { t: 'kv', rows: [[t('pm.fun.overall'), f.n[0] ? Math.round((f.n[4]! / f.n[0]) * 100) + '% (' + f.n[4] + '/' + f.n[0] + ')' : '—'], [t('pm.fun.events'), String(f.events)], [t('pm.k.value'), fv(kRow('value'), 'cur')]] }, { t: 'p', gray: true, text: t('pm.fun.note') });
    if (f.bad) parts.push({ t: 'p', b: true, text: t('pm.fun.bad') });
    parts.push({ t: 'p', gray: true, text: t('pm.fun.lim') });
  }
  if (k === 'rec') {
    const sc = M.cur.base, sel = sc.filter((o) => env.rxsel[o.id]), conf = sel.filter((o) => env.rxsel[o.id]!.status === 'confirmed');
    const outs = conf.filter((o) => { const a = ACTS.find((z) => z.id === env.rxsel[o.id]!.actId); return a && OUTS.some((z) => z.aid === a.id); }), dec = sc.filter((o) => env.rxdec[o.id]), by: Record<string, number> = {};
    dec.forEach((o) => { const r = env.rxdec[o.id]!.reason; by[r] = (by[r] || 0) + 1; });
    parts.push({ t: 'kv', rows: [[t('pm.k.recSel'), fv(R.find((r) => r.k === 'recSel') || { cur: null }, 'cur')], [t('pm.rec.sel'), String(sel.length)], [t('pm.rec.conf'), String(conf.length)], [t('pm.rec.out'), String(outs.length)], [t('pm.rec.dec'), String(dec.length)]] });
    if (dec.length) parts.push({ t: 'table', head: [t('rx.no.reason'), t('pm.h.count')], rows: Object.entries(by).map((e) => [t('rx.nr.' + e[0]), e[1]]), w: [3, 1] });
    parts.push({ t: 'p', gray: true, text: t('pm.rec.note') });
  }
  if (k === 'team') {
    if (env.role === 'sup') parts.push({ t: 'table', head: ['f.rm', 'pm.h.new', 'pm.h.act', 'pm.h.done', 'pm.h.over', 'pm.h.eng', 'pm.h.convC'].map(t), rows: B.byRm.map((x) => [x.lbl, x.nw, x.act, x.done, x.over, x.eng, x.conv]), w: [2, 1, 1, 1, 1, 1, 1] }, { t: 'bars', items: B.byRm.map((x) => [x.lbl, x.done, String(x.done)] as [string, number, string]) });
    else if (env.role === 'rm') parts.push({ t: 'p', text: t('pm.team.rm') }, { t: 'kv', rows: B.byRm.map((x) => [x.lbl, fill(t('pm.team.rmV'), x as unknown as Record<string, number>)]) });
    else if (env.role === 'mkt') parts.push({ t: 'p', text: t('pm.team.mkt') }, { t: 'table', head: ['pm.h.seg', 'pm.h.new', 'pm.h.act', 'pm.h.eng', 'pm.h.rate', 'pm.h.convC'].map(t), rows: B.bySeg.map((x) => [x.lbl, x.nw, x.act, x.eng, pct(x.r.v), x.conv]), w: [1.6, 1, 1, 1, 1, 1] });
    else parts.push({ t: 'p', text: t('pm.team.adm') }, { t: 'kv', rows: [[t('nav.customers'), fill(t('ah.inactive'), { n: CUS.filter((c) => c.status === 'inactive').length }) + ' · ' + CUS.length], [t('nav.opportunities'), fill(t('ah.expired'), { n: OPPS.filter((o) => o.status === 'expired').length }) + ' · ' + OPPS.length], [t('nav.activities'), fill(t('ah.overdue'), { n: ACTS.filter((a) => aStatus(a) === 'overdue').length }) + ' · ' + ACTS.length], [t('ah.outs'), fill(t('ah.conv'), { n: OUTS.filter((o) => o.key === 'converted').length }) + ' · ' + OUTS.length], [t('ah.tx'), fill(t('ah.failed'), { f: TXN.filter((x) => x.st === 'failed').length, p: TXN.filter((x) => x.st === 'pending').length }) + ' · ' + TXN.length], [t('ah.src'), t('ah.srcT')]] });
  }
  if (k === 'find') parts.push(M.fnd.length ? { t: 'table', head: ['pm.h.find', 'pm.h.evid', 'pm.h.aff', 'pm.h.conf', 'pm.h.per'].map(t), rows: M.fnd.map((f: Finding) => [f.title, f.ev, f.aff, t('pm.cf.' + f.conf), f.per]), w: [2, 3, 1.2, 1, 1.4] } : { t: 'p', text: t('pm.noFind') });
  if (k === 'act') parts.push(M.acts.length ? { t: 'table', head: ['pm.h.action', 'pm.h.why', 'pm.h.owner', 'pm.h.pri', 'pm.h.eff', 'pm.h.link'].map(t), rows: M.acts.map((a) => [a.title, a.evid, a.owner, t('pri.' + a.pri), a.eff, linkTxt(env, a.link)]), w: [2, 2.6, 1.2, 0.8, 1.4, 1.4] } : { t: 'p', text: t('pm.noAct') }, { t: 'p', gray: true, text: t('pm.act.note') });
  if (k === 'app') {
    parts.push({ t: 'p', b: true, text: t('pm.app.def') }, { t: 'table', head: ['pm.h.kpi', 'pm.h.def', 'pm.h.src', 'pm.h.dir'].map(t), rows: R.map((r) => [t('pm.k.' + r.k), t('pm.d.' + r.k), t('pm.src.' + r.src), t('pm.dir.' + r.dir)]), w: [1.6, 3.6, 1, 0.9] },
      { t: 'p', b: true, text: t('pm.app.filt') }, { t: 'kv', rows: [[t('pm.period'), perText(env, M.P)], [t('pm.filters'), filtText(env, M.F)], [t('pm.gen'), M.gen], [t('pm.asof'), M.asof]] },
      { t: 'p', b: true, text: t('pm.app.src') }, { t: 'table', head: ['pm.h.src', 'pm.h.since', 'pm.h.used'].map(t), rows: ['opp', 'act', 'eng', 'out', 'rx'].map((s) => [t('pm.src.' + s), pd(srcStart(env, s)), t('pm.used.' + s)]), w: [1.4, 1, 3] },
      { t: 'p', b: true, text: t('pm.app.dq') }, { t: 'ul', items: [t('pm.dq.1'), t('pm.dq.2'), fill(t('pm.dq.3'), { n: kRow('value').cur.miss || 0 }), fill(t('pm.dq.5'), PERF_CFG)].concat(M.X.badcmp ? [t('pm.dq.badcmp')] : []).concat(scAny(env.active, 'stale') || scAny(env.active, 'rppartial') ? [fill(t('pm.dq.stale'), { d: M.asof })] : []) });
  }
  return { k, title: t('rp.s.' + k), parts };
}
