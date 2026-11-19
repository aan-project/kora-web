// Export builders for one opportunity, one customer (360) and Analytics / Reports (prototype expOpp, expC360, perfExport). Pure: the same `PerfEnv` as the list kinds.
import { REP_SECS, repModel, repSecOk, type RepPreview } from '../reports/model.ts';
import { translate } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { AN_MAP, perfSec, whyTxt, type Sec } from '../analytics/content.ts';
import { filtText, perText, type Model, type PerfEnv } from '../analytics/perf.ts';
import { aStatus } from '../data/derive.ts';
import { dAdd } from '../data/dates.ts';
import { idr, nk, oReason, oTitle, pp } from '../data/format.ts';
import { txOf } from '../data/seed.ts';
import { classesOf, portfolioOf } from '../products/portfolio.ts';
import { aTitle } from '../home/util.ts';
import { engOf } from '../marketing/audience.ts';
import { sigsOf } from '../cust360.ts';
import { inScope, roleHas } from '../roles/access.ts';
import { kyc, rxFor } from '../rx/engine.ts';
import { rxTitle } from '../rx/title.ts';
import { aOut, aboutRows, oActs, recSheetRows, REC_HEAD_KEYS, type ExpCtx, type ExpOut, type ExpReq } from './model.ts';
import type { PdfBlock } from './pdf.ts';
import type { Cell, Sheet } from './xlsx.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
const tr = (env: PerfEnv) => (k: string): string => translate(env.lang, k);
const secOn = (E: ExpReq, k: string): boolean => !!E.secs && E.secs.has(k) && (E.mode === 'detailed' || !['acts', 'outs', 'tx', 'sig', 'eng'].includes(k));
const kvObj = (rows: readonly (readonly unknown[])[]) => Object.fromEntries(rows.map((r) => [r[0] as string, r[1]]));
const headObj = (head: readonly string[], r: readonly unknown[]) => Object.fromEntries(head.map((h, i) => [h, r[i]]));

export function buildOpp(E: ExpReq, ctx: ExpCtx): ExpOut {
  const { env } = ctx, t = tr(env), lang = env.lang, { OPPS, CUS, ACTS, OUTS } = env.seed;
  const o = OPPS.find((z) => z.id === E.id);
  if (!o || !inScope(env.role, o.rm, env.sessName, env.flags)) throw 'perm';
  const c = CUS.find((z) => z.id === o.cid)!, R = rxFor(o, env.rxEnv), x = R.x, sheets: Sheet[] = [], blocks: PdfBlock[] = [], riskL = (r: string) => t('risk.' + r), about = aboutRows(env, E, 1, ctx.filt);
  const sum: [string, Cell][] = [[t('ex.f.oid'), o.id], [t('ex.o.title'), oTitle(o, lang)], [t('ex.f.type'), t('type.' + o.type)], [t('ex.f.status'), t('os.' + o.status)], [t('ex.f.pri'), t('pri.' + o.pri)], [t('ex.f.score'), o.score], [t('ex.f.created'), o.created], [t('ex.f.expiry'), o.expiry], [t('ex.f.owner'), o.rm],
    [t('ex.f.cid'), o.cid], [t('ex.f.cname'), c.name], [t('ex.f.seg'), c.seg], [t('ex.f.risk'), riskL(c.risk) + ' · ' + fill(t(x.rpExp ? 'rx.s.rpExp' : 'rx.s.rpOk'), { d: x.k.valid })], [t('ex.f.signal'), t('sig.' + o.type)], [t('ex.f.detected'), o.created],
    [t('ex.o.evid'), [1, 2, 3].map((i) => fill(t(nk(o, 'ev.' + o.type + '.' + i)), pp(o, lang))).join(' | ')], [t('ex.o.reason'), oReason(o, lang)],
    [t('ex.o.expl'), fill(t(nk(o, 'rx.x.' + o.type)), { n: c.name, a: idr(o.a, lang), b: o.b, p: o.product, r: riskL(c.risk), e: o.expiry, d: dAdd(o.b), acct: x.k.acct, lc: c.last })], [t('ex.o.missing'), x.missing.map((k) => t('rx.ms.' + k)).join('; ') || '—']];
  if (roleHas(env.role, 'cust.source')) sum.push([t('ex.f.acct'), x.k.acct]);
  sheets.push({ name: t('ex.s.sum'), head: [t('ex.a.k'), t('ex.a.v')], rows: sum });
  blocks.push({ t: 'h', text: t('ex.s.sum') }, { t: 'kv', rows: sum as any });
  const json: Record<string, unknown> = { meta: kvObj(about), opportunity: kvObj(sum) };
  if (secOn(E, 'recs') && roleHas(env.role, 'rx.view')) {
    const all = recSheetRows(env, o), rows = E.mode === 'summary' ? all.filter((r) => r[2] === 1) : all, H = REC_HEAD_KEYS.map(t);
    sheets.push({ name: t('ex.s.recs'), head: H, rows }); json.recommendations = rows.map((r) => headObj(H, r));
    blocks.push({ t: 'h', text: t('ex.s.recs') });
    rows.forEach((r) => {
      blocks.push({ t: 'p', b: true, text: (r[2] ? '#' + r[2] + ' ' : '') + r[4] + (r[3] === t('ex.no') ? ' (' + t('ex.excl') + ')' : '') },
        { t: 'kv', rows: [[t('ex.r.id'), r[1]], [t('ex.r.prod'), [r[6], r[7]].filter(Boolean).join(' · ') || '—'], [t('ex.r.act'), r[5]], [t('ex.r.amt'), r[8] !== '' ? idr(r[8] as number, lang) : '—'], [t('ex.r.basis'), r[9]], [t('ex.r.score'), r[10] === '' ? '—' : r[11] + '/5 · ' + r[10] + '/100'], [t('ex.r.why'), r[12]], [t('ex.r.cust'), r[13]], [t('ex.r.biz'), r[14]], [t('ex.r.est'), r[15]], [t('ex.r.verify'), r[20] || '—'], [t('ex.r.fail'), r[21] || '—'], [t('ex.r.risk'), r[22]]] as any }, { t: 'gap' });
    });
  }
  if (secOn(E, 'acts') && roleHas(env.role, 'act.view')) {
    const A = oActs(env, o), head = ['ex.f.oid', 'ex.f.aid', 'ex.f.atitle', 'ex.f.ch', 'ex.f.owner', 'ex.f.created', 'ex.f.sched', 'ex.f.done', 'ex.f.status', 'ex.f.outcome', 'ex.f.fu', 'ex.f.recs'].map(t);
    const rows: Cell[][] = A.map((a) => { const ou = OUTS.find((z) => z.aid === a.id); return [o.id, a.id, aTitle(a, lang), t('ch.' + a.ch), a.rm, a.created || '', a.due + (a.at ? ' ' + a.at : ''), a.state === 'done' ? (a.done || a.due) : '', t('as.' + aStatus(a)), aOut(env, a) ? t('out.' + aOut(env, a)) : '', ou && ou.nextFu ? ou.nextFu : '', (a.recIds || []).join(', ')]; });
    sheets.push({ name: t('ex.s.acts'), head, rows }); json.activities = rows.map((r) => headObj(head, r));
    blocks.push({ t: 'h', text: t('ex.s.acts') }, rows.length ? { t: 'table', head: head.slice(1), rows: rows.map((r) => r.slice(1)), sz: 7 } : { t: 'p', gray: true, text: t('ex.none') });
  }
  if (secOn(E, 'outs') && roleHas(env.role, 'act.view')) {
    const oi = OPPS.indexOf(o), head = ['ex.f.oid', 'ex.u.id', 'ex.f.aid', 'ex.f.outcome', 'ex.u.cs', 'ex.u.prod', 'ex.u.amt', 'ex.u.date', 'ex.f.recs', 'ex.u.exp', 'ex.u.diff'].map(t), cat = env.rxEnv.catalog;
    const rows: Cell[][] = OUTS.filter((z) => z.oi === oi).map((u) => {
      const a = ACTS.find((z) => z.id === u.aid), ex = ((a && a.exp ? a.exp : []) as any[]), ea = ex.reduce((n: number, s: any) => n + (s.amt > 0 ? s.amt : 0), 0), cmp = u.cs === 'converted' && u.amt > 0 && ea > 0;
      return [o.id, u.id, u.aid, t('out.' + u.key), t('cs.' + u.cs), u.product || '', u.amt > 0 ? u.amt : '', u.date, (u.recIds || []).join(', '), ex.length ? ex.map((s: any) => rxTitle(s, OPPS, cat, lang) + (s.amt > 0 ? ' · ' + idr(s.amt, lang) : '')).join(' + ') : '', cmp ? Math.round((u.amt - ea) * 100) / 100 : (ex.length ? t('ex.u.nc') : '')];
    });
    sheets.push({ name: t('ex.s.outs'), head, rows }); json.outcomes = rows.map((r) => headObj(head, r));
    blocks.push({ t: 'h', text: t('ex.s.outs') }, rows.length ? { t: 'table', head: head.slice(1), rows: rows.map((r) => r.slice(1).map(String)), sz: 7 } : { t: 'p', gray: true, text: t('ex.none') });
  }
  sheets.push({ name: t('ex.about'), head: [t('ex.a.k'), t('ex.a.v')], rows: about });
  return { title: E.name, sheets, json, doc: { title: oTitle(o, lang), sub: o.id + ' · ' + c.name + ' · ' + about[1]![1], foot: 'Kora · ' + o.id, blocks }, n: 1 };
}

export function buildC360(E: ExpReq, ctx: ExpCtx): ExpOut {
  const { env } = ctx, t = tr(env), lang = env.lang, { CUS, OPPS, TXN } = env.seed, riskL = (r: string) => t('risk.' + r);
  const c = CUS.find((z) => z.id === E.id);
  if (!c || !inScope(env.role, c.rm, env.sessName, env.flags)) throw 'perm';
  const k = kyc(CUS.indexOf(c)), sheets: Sheet[] = [], blocks: PdfBlock[] = [], about = aboutRows(env, E, 1, ctx.filt), json: Record<string, unknown> = { meta: kvObj(about) };
  const add = (key: string, head: readonly string[], rows: Cell[][], asKv?: boolean) => {
    sheets.push({ name: t('ex.s.' + key), head, rows }); json[key] = asKv ? kvObj(rows) : rows.map((r) => headObj(head, r));
    blocks.push({ t: 'h', text: t('ex.s.' + key) }, asKv ? { t: 'kv', rows: rows as any } : rows.length ? { t: 'table', head, rows: rows.map((r) => r.map(String)), sz: 7.5 } : { t: 'p', gray: true, text: t('ex.none') });
  };
  if (secOn(E, 'prof')) {
    const rows: Cell[][] = [[t('ex.f.cid'), c.id], [t('ex.f.cname'), c.name], [t('ex.f.seg'), c.seg], [t('ex.f.status'), t('cst.' + c.status)], [t('ex.f.risk'), riskL(c.risk)], [t('rk.valid'), k.valid], [t('ex.f.aum'), c.aum], [t('ex.f.rm'), c.rm], [t('c360.tenure'), fill(t('det.tenv'), { n: c.ten })], [t('ex.f.last'), c.last],
      [t('rx.s.obj'), k.obj ? t('obj.' + k.obj) : t('rx.s.nr')], [t('rx.s.liq'), k.liq ? t('liq.' + k.liq) : t('rx.s.nr')]];
    if (roleHas(env.role, 'cust.source')) rows.push([t('ex.f.acct'), k.acct]);
    add('prof', [t('ex.a.k'), t('ex.a.v')], rows, true);
  }
  if (secOn(E, 'pf')) add('pf', [t('tx.product'), t('ex.f.aum'), t('pf.alloc')], classesOf(portfolioOf(c, { opps: OPPS, reqs: env.reqs ?? [] })).map((h) => [t('pd.cat.' + h.cat), Math.round(h.value / 1e7) / 100, Math.round(h.value / (c.aum * 1e9) * 100) + '%']));
  if (secOn(E, 'tx')) add('tx', ['ID', t('tx.date'), t('tx.type'), t('tx.product'), t('ex.u.amt'), t('tbl.status')], txOf(TXN, c.id).map((x) => [x.id, x.date, t('txn.' + x.type), x.product, x.amt, x.st]));
  if (secOn(E, 'sig')) {
    const rx = roleHas(env.role, 'rx.view'), head = [t('rx.s.sig'), t('ex.f.detected'), t('ex.f.oid'), t('ex.o.title'), t('ex.f.status')].concat(rx ? [t('ex.f.toprec')] : []);
    add('sig', head, sigsOf(c, CUS, OPPS).map((s) => { const o = s.oid ? OPPS.find((z) => z.id === s.oid) : undefined; return ([t('sig.' + s.key), s.date, o ? o.id : '', o ? oTitle(o, lang) : '', o ? t('os.' + o.status) : ''] as Cell[]).concat(rx ? [o && rxFor(o, env.rxEnv).ranked[0] ? rxTitle(rxFor(o, env.rxEnv).ranked[0]!, OPPS, env.rxEnv.catalog, lang) : ''] : []); }));
  }
  if (secOn(E, 'eng')) add('eng', [t('tx.date'), t('ex.f.ch'), t('ex.f.atitle'), t('ex.e.subj'), t('ex.f.outcome'), t('ex.e.sched')], engOf(c.id, env.seed, lang).map((e) => [e.date, t('ch.' + e.ch), e.act, e.subj, e.out ? t('out.' + e.out) : '', e.sched ? t('ex.yes') : t('ex.no')]));
  sheets.push({ name: t('ex.about'), head: [t('ex.a.k'), t('ex.a.v')], rows: about });
  return { title: E.name, sheets, json, doc: { title: c.name + ' · ' + c.id, sub: t('ex.n.c360d') + ' · ' + about[1]![1], foot: 'Kora · ' + c.id, blocks }, n: 1 };
}

/** Analytics (and, later, Reports) export. `keys` = the report sections to include; `R` = the Reports preview (its scope label), absent for Analytics. */
export function buildPerf(E: ExpReq, ctx: ExpCtx, M: Model, title: string, keys: readonly string[], R?: { scopeLabel: string }): ExpOut {
  const { env } = ctx, t = tr(env);
  if (M.empty) throw 'empty';
  const secs: Sec[] = keys.map((k) => perfSec(env, k, M));
  const meta: [string, string][] = [[t('ex.a.name'), E.name], [t('pm.period'), perText(env, M.P)], [t('pm.scope'), R ? R.scopeLabel : filtText(env, M.F)], [t('pm.filters'), filtText(env, M.F)], [t('pm.status'), t('pm.st.' + M.st.st)], [t('pm.basis'), t('pm.basisV')],
    [t('pm.gen'), M.gen + ' · ' + env.sessName + ' · ' + t('role.' + env.role + '.name')], [t('pm.asof'), M.asof], [t('ex.a.note'), t('ex.a.demo')]];
  const sheets: Sheet[] = [{ name: t('ex.about'), head: [t('ex.a.k'), t('ex.a.v')], rows: meta }];
  secs.forEach((s) => {
    const rows: Cell[][] = []; let head: readonly string[] | null = null;
    s.parts.forEach((p: any) => {
      if (p.t === 'table') { if (!head) head = p.head; else rows.push([], p.head); p.rows.forEach((r: Cell[]) => rows.push(r)); }
      else if (p.t === 'kv') p.rows.forEach((r: Cell[]) => rows.push(r));
      else if (p.t === 'ul') p.items.forEach((i: string) => rows.push([i]));
      else if (p.t === 'p') rows.push([p.text]);
      else if (p.t === 'bars') p.items.forEach((i: any) => rows.push([i[0], i[1]]));
    });
    sheets.push({ name: s.title, head: head || [t('ex.a.k'), t('ex.a.v')], rows });
  });
  const kpiS: any = perfSec(env, 'kpi', M).parts[0], csv = { head: kpiS.head as string[], rows: kpiS.rows as Cell[][] };
  const blocks: PdfBlock[] = [{ t: 'kv', rows: meta.slice(1, 8) }];
  secs.forEach((s, i) => {
    blocks.push({ t: 'h', text: (i + 1) + '. ' + s.title });
    s.parts.forEach((p: any) => blocks.push(p.t === 'table' ? { t: 'table', head: p.head, rows: p.rows.map((r: any[]) => r.map((v) => (v == null ? '' : String(v)))), w: p.w, sz: 7.5 } : p.t === 'p' ? { t: 'p', text: p.text, b: p.b, gray: p.gray } : p));
  });
  const json = { meta: Object.fromEntries(meta), kpis: M.rows.map((r: any) => ({ kpi: r.k, label: t('pm.k.' + r.k), unit: r.unit, current: r.cur ? r.cur.v : null, currentNumerator: r.cur && r.cur.n != null ? r.cur.n : undefined, currentDenominator: r.cur && r.cur.d != null ? r.cur.d : undefined,
    previous: r.cmp && r.prev ? r.prev.v : null, change: r.ch, changePct: r.unit === 'rate' ? undefined : r.pc, changePp: r.unit === 'rate' ? r.ch : undefined, comparable: r.cmp, trend: r.cls, note: whyTxt(env, r) || null, definition: t('pm.d.' + r.k) })),
    status: M.st.st, sections: Object.fromEntries(secs.map((s) => [s.k, { title: s.title, content: s.parts }])) };
  return { title, sheets, csv, json, doc: { title, sub: meta.slice(1, 3).map((r) => r[1]).join('  ·  '), foot: 'Kora · ' + title, blocks }, n: 1 };
}
/** Analytics sections the user ticked → report sections (prototype `[...E.secs].flatMap(k=>AN_MAP[k]||[])`). */
export const anKeys = (secs: ReadonlySet<string>): string[] => [...secs].flatMap((k) => AN_MAP[k] || []);

/** expFiltText for the single-record kinds and Analytics. */
export const detailFilt = (env: PerfEnv, kind: 'opp' | 'c360' | 'an', M?: Model): string => (kind === 'an' && M ? perText(env, M.P) + ' · ' + filtText(env, M.F) : translate(env.lang, 'ex.ff.one'));
/** Report sections the user ticked, in report order (prototype `REP_SECS.filter(k=>E.secs.has(k)&&repSecOk(k))`). */
export const repKeys = (env: PerfEnv, secs: ReadonlySet<string>): string[] => REP_SECS.filter((k) => secs.has(k) && repSecOk(env, k));
/** expFiltText for a report preview. */
export const repFiltText = (env: PerfEnv, R: RepPreview): string => perText(env, repModel(env, R).P) + ' · ' + R.scopeLabel;
/** expBuild for every kind but the list ones (those go through buildList). `M` = the Analytics / report model, `R` = the report preview. */
export function buildDetail(E: ExpReq, ctx: ExpCtx, M?: Model, R?: RepPreview): ExpOut {
  if (E.kind === 'rep' && M && R) return buildPerf(E, ctx, M, translate(ctx.env.lang, 'rp.title'), repKeys(ctx.env, E.secs ?? new Set()), R);
  if (E.kind === 'opp') return buildOpp(E, ctx);
  if (E.kind === 'c360') return buildC360(E, ctx);
  if (E.kind === 'an' && M) return buildPerf(E, ctx, M, translate(ctx.env.lang, 'ex.n.an'), anKeys(E.secs ?? new Set()));
  throw 'gen';
}
