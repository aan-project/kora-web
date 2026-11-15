// Recommendation texts of the detail drawers (prototype rxHorizon, rxLiq, rxBasis, rxRisks, rxEvidence, rxWhy, bizText). Pure: language and records are explicit.
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { riskLabel } from '../customers';
import { dAdd } from '../data/dates.ts';
import { dfmt, idr, nk, pp, rpm, rpv } from '../data/format.ts';
import type { Opportunity } from '../data/types.ts';
import type { Rec, RxCtx } from './engine.ts';
import { RX_F, type RxWeights } from './weights.ts';

type Src = Pick<Rec, 'p' | 'oid'>;
export function rxHorizon(r: Src, opps: readonly Opportunity[], lang: Lang): string {
  const t = (k: string) => translate(lang, k), p = r.p, o = opps.find((z) => z.id === r.oid) as Opportunity;
  if (!p) return fill(t('rx.h.eng'), { d: dfmt(o.due, lang) });
  if (p.cat === 'dep') return fill(t('rx.h.days'), { d: p.tenor ?? '' });
  if (p.cat === 'bond') return fill(t('rx.h.yrs'), { y: Math.round((p.tenor ?? 0) / 365), d: dfmt(dAdd(p.tenor ?? 0), lang) });
  return t('rx.h.' + p.cat);
}
export const rxLiq = (r: Pick<Rec, 'p'>, lang: Lang): string => translate(lang, 'rx.l.' + (r.p ? (r.p.liq || 'na') : 'na'));
export function rxBasis(r: Rec, x: RxCtx, lang: Lang): string {
  const t = (k: string) => translate(lang, k);
  if (!r.basis) return t(r.p ? 'rx.am.none' : 'rx.am.eng');
  const b = x.amtBase;
  return fill(t('rx.am.' + r.basis), { b: idr(b, lang), rest: idr(Math.max(0, b - (r.amt || 0)), lang), max: idr(r.p?.max || 0, lang), p: r.from || r.hold || '', h: idr(r.hv || 0, lang), src: t(x.verified ? 'rx.src.v' : 'rx.src.d'), pct: r.pct ?? '', rule: r.rc?.rule ?? '' });
}
const RISKS: Record<string, string[]> = { dep: ['rk.dep1', 'rk.dep2', 'rk.dep3'], bond: ['rk.bond1', 'rk.bond2', 'rk.bond3'], mm: ['rk.fund1', 'rk.fund2'], fif: ['rk.fund1', 'rk.fund2', 'rk.fund3'], bal: ['rk.fund1', 'rk.fund2', 'rk.fund3'], eq: ['rk.fund1', 'rk.eq', 'rk.fund3'], ins: ['rk.ins'] };
export function rxRisks(r: Rec, lang: Lang): string[] {
  const p = r.p, L: string[] = [];
  if (!p) L.push('rk.eng'); else if (p.credit) L.push('rk.cred1', 'rk.cred2');
  else { (RISKS[p.cat] || []).forEach((k) => L.push(k)); if (r.act === 'switch') L.push('rk.switch'); if (r.amt != null) L.push('rk.amt'); }
  return L.map((k) => fill(translate(lang, 'rx.' + k), { d: p && p.tenor ? p.tenor : '' }));
}
export function rxEvidence(r: Rec, x: RxCtx, lang: Lang): string[] {
  const t = (k: string) => translate(lang, k), o = x.o, L = [fill(t(nk(o, 'ev.' + o.type + '.1')), pp(o, lang))];
  if (r.hold) { const h = x.hold.find((y) => y[0] === r.hold); if (h) L.push(fill(t('rx.ev.hold'), { p: h[0], v: idr(h[1], lang) })); }
  if (r.p && !r.p.credit) L.push(fill(t('rx.ev.risk'), { r: riskLabel(x.c.risk, lang) }));
  if (r.p) L.push(fill(t('rx.ev.cat'), { c: r.p.code }));
  if (r.p && r.p.window != null) L.push(fill(t('rx.ev.window'), { d: dfmt(dAdd(r.p.window), lang) }));
  if (!r.p && x.missing.length) L.push(fill(t('rx.ev.miss'), { m: x.missing.map((k) => t('rx.ms.' + k)).join(', ') }));
  return L;
}
export function rxWhy(r: Rec, lang: Lang): string {
  const t = (k: string) => translate(lang, k);
  if (r.score == null) return t('rx.why.na');
  const W: RxWeights = r.W, f = RX_F.map((k) => ({ k, v: r.F[k].v })).filter((z) => W[z.k] > 0), hi = f.slice().sort((a, b) => b.v - a.v), lo = hi[hi.length - 1]!;
  return fill(t('rx.why'), { s: r.stars, n: r.score, a: t('rx.f.' + hi[0]!.k), b: t('rx.f.' + hi[1]!.k), c: t('rx.f.' + lo.k) }) + (r.needsVer ? ' ' + t('rx.why.ver') : '') + (r.rc ? ' ' + fill(t('rx.why.rc'), { rule: r.rc.rule, name: r.rc.name }) : '');
}
export function bizText(r: Rec, lang: Lang): string {
  const t = (k: string) => translate(lang, k), e = r.est;
  let s = fill(t('rx.b.' + (r.p ? (r.act === 'offer0' ? r.p.cat : r.act) : r.act)), { a: rpv(r.amt, lang), from: r.from });
  if (e.kind === 'fund') s += ' ' + (e.fee != null && e.fee > 0 && e.rev != null ? fill(t('rx.e.fee'), { v: rpm(e.rev, lang), f: e.fee, a: rpv(r.amt, lang) }) : t('rx.e.nofee'));
  if (e.kind === 'dep' || (e.kind === 'na' && r.p && r.p.cat === 'dep')) s += ' ' + t('rx.e.nim');
  return s;
}
