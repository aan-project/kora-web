// The files an RM takes to a contact (rule SH-01, owner decisions 2026-11-22 and 2026-11-23): the consolidated statement of the customer (from WMS) and the file of the opportunity, so that the RM reads them from an email instead of opening Kora next to a customer,
// where the data of another customer could show. Pure: the language and the data come in; nothing is read from the browser here.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { certGap, certName } from '../certs/certs.ts';
import { dfmt, idr, oReason, oTitle, oWhat, rpv } from '../data/format.ts';
import { holdings } from '../data/seed.ts';
import type { Customer, Opportunity, SeedData } from '../data/types.ts';
import { engOf } from '../engagement.ts';
import { kyc, rxFor, type RxEnv } from '../rx/engine.ts';
import { rxTitle } from '../rx/title.ts';
import type { Product } from '../rx/catalog.ts';

export interface BriefCtx { lang: Lang; seed: SeedData; catalog: readonly Product[]; rxEnv: RxEnv; today: string }
export type Row = readonly [string, string];
export interface Section { title: string; rows?: readonly Row[]; table?: { head: readonly string[]; rows: readonly (readonly string[])[]; w?: readonly number[] }; bullets?: readonly string[]; note?: string }
export interface BriefDoc { title: string; sub: string; customer: string; sections: readonly Section[]; file: string }
const T = (l: Lang, k: string, v?: Record<string, string | number>): string => { const s = translate(l, k); return v ? fill(s, v) : s; };
const cusOf = (c: BriefCtx, id: string): Customer => c.seed.CUS.find((x) => x.id === id) as Customer;

/* ---------------- WMS: the consolidated statement ---------------- */
/** What WMS gives for a customer: the positions at the end of the last period and its movements. The provider is the seam of production: the demo answers from the demo data; a client connects its own (the same shape, one call per customer). */
export interface Statement { cid: string; /** the last day of the period the statement covers */ to: string; from: string; asOf: string; positions: { family: string; value: number }[]; total: number; moves: { date: string; type: string; product: string; amt: number; st: string }[]; source: 'demo' | 'wms' }
export interface StatementProvider { latest(cid: string, c: BriefCtx): Statement | null }
/** The demo provider: the positions of the demo portfolio and the movements of the last three months. In production it is replaced by the connector of WMS (return null while WMS cannot answer: the files then say that the statement is not available). */
export const demoStatementProvider: StatementProvider = {
  latest(cid, c) {
    const cu = c.seed.CUS.find((x) => x.id === cid); if (!cu) return null;
    const h = holdings(cu, c.seed.OPPS), tot = h.reduce((s, x) => s + x[1], 0) || 1, end = c.today.slice(0, 8) + '01', to = new Date(Date.parse(end) - 86400000).toISOString().slice(0, 10), from = to.slice(0, 8) + '01';
    return { cid, from, to, asOf: to, source: 'demo', total: tot, positions: h.map(([family, value]) => ({ family, value })), moves: c.seed.TXN.filter((x) => x.cid === cid && x.date >= from && x.date <= to).map((x) => ({ date: x.date, type: x.type, product: x.product, amt: x.amt, st: x.st })) };
  },
};
let provider: StatementProvider = demoStatementProvider;
export const setStatementProvider = (p: StatementProvider): void => { provider = p; };
export const statementOf = (cid: string, c: BriefCtx): Statement | null => provider.latest(cid, c);

export function statementDoc(cid: string, c: BriefCtx): BriefDoc {
  const l = c.lang, cu = cusOf(c, cid), s = statementOf(cid, c), file = T(l, 'bf.s.file', { id: cid });
  if (!s) return { title: T(l, 'bf.s.title'), sub: T(l, 'bf.s.none'), customer: cu.name, sections: [{ title: T(l, 'bf.s.title'), note: T(l, 'bf.s.none') }], file };
  const pct = (v: number) => Math.round((v / s.total) * 100) + '%';
  return {
    title: T(l, 'bf.s.title'), sub: T(l, 'bf.s.sub', { a: dfmt(s.from, l), b: dfmt(s.to, l) }), customer: cu.name, file,
    sections: [
      { title: T(l, 'bf.s.acct'), rows: [[T(l, 'bf.s.name'), cu.name], [T(l, 'bf.s.cif'), cu.id.replace('CUS', 'CIF')], [T(l, 'bf.s.period'), dfmt(s.from, l) + ' – ' + dfmt(s.to, l)], [T(l, 'bf.s.asof'), dfmt(s.asOf, l)], [T(l, 'bf.s.tot'), idr(s.total, l)]] },
      { title: T(l, 'bf.s.pos'), table: { head: [T(l, 'bf.p.fam'), T(l, 'bf.p.val'), T(l, 'bf.p.pct')], rows: s.positions.map((p) => [p.family, idr(p.value, l), pct(p.value)]), w: [90, 50, 30] } },
      { title: T(l, 'bf.s.mov'), ...(s.moves.length ? { table: { head: [T(l, 'bf.p.date'), T(l, 'bf.s.type'), T(l, 'bf.s.prod'), T(l, 'bf.s.amt'), T(l, 'bf.s.stat')], rows: s.moves.map((m) => [dfmt(m.date, l), m.type, m.product, idr(m.amt, l), m.st]), w: [32, 36, 44, 34, 24] } } : { note: T(l, 'bf.s.nomove') }) },
      { title: T(l, 'bf.s.src'), note: T(l, s.source === 'demo' ? 'bf.s.srcDemo' : 'bf.s.srcWms') },
    ],
  };
}

/* ---------------- the file of an opportunity ---------------- */
/** The action the RM planned (the form of Take Action) as it is saved on the activity. */
export interface PlannedAction { id: string; ch: string; due: string; at: string; rm: string; title: string; notes: string }
export function plannedOf(o: Opportunity, c: BriefCtx): PlannedAction | null {
  const i = c.seed.OPPS.indexOf(o), a = c.seed.ACTS.filter((x) => x.oi === i && x.state !== 'done').sort((x, y) => y.created.localeCompare(x.created))[0];
  return a ? { id: a.id, ch: a.ch, due: a.due, at: a.at, rm: a.rm, title: a.title, notes: a.notes } : null;
}
/** Demo contact data of a customer (a phone, WhatsApp and email made up from the id): in production they come from the CRM. */
export const contactOf = (cu: Customer): { phone: string; wa: string; mail: string } => { const n = String(Number(cu.id.replace(/\D/g, '')) * 7919 % 100000000).padStart(8, '0'); return { phone: '+62 812-' + n.slice(0, 4) + '-' + n.slice(4), wa: '+62 812-' + n.slice(0, 4) + '-' + n.slice(4), mail: cu.name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '') + '@mail-demo.id' }; };

export function opportunityDoc(oid: string, c: BriefCtx, planned: PlannedAction | null = null): BriefDoc | null {
  const o = c.seed.OPPS.find((x) => x.id === oid); if (!o) return null;
  const l = c.lang, cu = cusOf(c, o.cid), k = kyc(c.seed.CUS.indexOf(cu)), file = T(l, 'bf.p.file', { id: o.id }), pa = planned ?? plannedOf(o, c), ct = contactOf(cu);
  let recs: string[] = []; try { recs = rxFor(o, c.rxEnv).ranked.slice(0, 3).map((r) => '#' + r.rank + ' ' + rxTitle(r, c.seed.OPPS, c.catalog, l) + (r.amt != null ? ' · ' + rpv(r.amt, l) : '') + ' · ' + T(l, 'bf.p.score', { n: Math.round(r.score ?? 0) })); } catch { recs = []; }
  const sigs = (o.src?.signals ?? []).map((g) => g.name + (g.sev ? ' · ' + T(l, 'pri.' + g.sev) : ''));
  const h = holdings(cu, c.seed.OPPS), tot = h.reduce((s, x) => s + x[1], 0) || 1, eng = engOf(cu.id, c.seed, l).filter((e) => !e.sched).slice(0, 6), gap = pa ? certGap(pa.rm, [o.product]) : certGap(o.rm, [o.product]);
  const sections: Section[] = [
    { title: T(l, 'bf.p.opp'), rows: [[T(l, 'bf.f.opp'), o.id + ' · ' + oTitle(o, l)], [T(l, 'bf.f.cust'), cu.name + ' (' + cu.id + ')'], [T(l, 'bf.f.prod'), o.product], [T(l, 'bf.p.pri'), T(l, 'pri.' + o.pri) + ' · ' + T(l, 'bf.p.score', { n: o.score })], [T(l, 'bf.p.due'), dfmt(o.due, l)], [T(l, 'bf.p.exp'), dfmt(o.expiry, l)], [T(l, 'bf.f.rm'), pa?.rm ?? o.rm]] },
    { title: T(l, 'bf.p.why'), rows: [[T(l, 'bf.p.reason'), oReason(o, l)], [T(l, 'bf.p.what'), oWhat(o, l)]], ...(sigs.length ? { bullets: sigs } : {}) },
    ...(recs.length ? [{ title: T(l, 'bf.p.rec'), bullets: recs } as Section] : []),
    { title: T(l, 'bf.p.plan'), ...(pa ? { rows: [[T(l, 'bf.f.act'), pa.title], [T(l, 'bf.f.ch'), T(l, 'ch.' + pa.ch)], [T(l, 'bf.f.when'), dfmt(pa.due, l) + (pa.at ? ' · ' + pa.at : '')], [T(l, 'bf.f.rm'), pa.rm], [T(l, 'bf.f.notes'), pa.notes || '—']] } : { note: T(l, 'bf.p.noplan') }) },
    { title: T(l, 'bf.p.tp'), bullets: [1, 2, 3].map((i) => T(l, 'bf.tp.' + o.type + '.' + i)) },
    { title: T(l, 'bf.p.prof'), rows: [[T(l, 'bf.p.seg'), cu.seg], [T(l, 'bf.p.aum'), idr(cu.aum, l)], [T(l, 'bf.p.risk'), T(l, 'risk.' + cu.risk)], [T(l, 'bf.p.riskValid'), dfmt(k.valid, l) + (k.valid < c.today ? ' · ' + T(l, 'bf.p.expired') : '')], [T(l, 'bf.p.since'), dfmt(cu.since, l)], [T(l, 'bf.p.last'), cu.last ? dfmt(cu.last, l) : '—'], [T(l, 'bf.p.status'), T(l, 'cst.' + cu.status)]] },
    { title: T(l, 'bf.p.hold'), table: { head: [T(l, 'bf.p.fam'), T(l, 'bf.p.val'), T(l, 'bf.p.pct')], rows: h.map(([f, v]) => [f, idr(v, l), Math.round((v / tot) * 100) + '%']), w: [90, 50, 30] } },
    { title: T(l, 'bf.p.eng'), ...(eng.length ? { table: { head: [T(l, 'bf.p.date'), T(l, 'bf.p.ch'), T(l, 'bf.p.act'), T(l, 'bf.p.out')], rows: eng.map((e) => [dfmt(e.date, l), T(l, 'ch.' + e.ch), e.act, e.out ? T(l, 'out.' + e.out) : '—']), w: [30, 28, 80, 32] } } : { note: T(l, 'bf.p.noeng') }) },
    ...(gap.length ? [{ title: T(l, 'bf.p.cert'), note: T(l, 'bf.p.certGap', { rm: pa?.rm ?? o.rm, c: gap.map((x) => certName(x.id, l)).join(', ') }) } as Section] : []),
    { title: T(l, 'bf.p.contact'), rows: [[T(l, 'bf.p.phone'), ct.phone], [T(l, 'bf.p.wa'), ct.wa], [T(l, 'bf.p.mail'), ct.mail]], note: T(l, 'bf.p.demoC') },
  ];
  return { title: T(l, 'bf.p.title'), sub: o.id + ' · ' + cu.name, customer: cu.name, sections, file };
}
