// Audience criteria (prototype section 8): validation, summary text and matching of customers. Pure: language and data are passed in.
// Also holds the customer-level lookups the matching needs (sigsOf, engOf, lastEng).
import { translate, type Lang } from '../../i18n';
import { fill } from '../../i18n/fill.ts';
import { dAdd, diff, TODAY } from '../data/dates.ts';
import { aStatus, isActive } from '../data/derive.ts';
import { agoLabel, idr, oTitle } from '../data/format.ts';
import { holdings } from '../data/seed.ts';
import type { Customer, Opportunity, SeedData } from '../data/types.ts';
import { aTitle } from '../home/util.ts';
import type { Crit } from './seed.ts';

export interface CustSignal { key: string; date: string; oid: string | null }
export interface EngRow { date: string; ch: string; act: string; subj: string; out: string; fu: string; sched: boolean; ast?: string }
export interface AudMatch { c: Customer; reasons: string[]; manual: boolean }

export const sigsOf = (c: Customer, cus: readonly Customer[], opps: readonly Opportunity[]): CustSignal[] => {
  const i = cus.indexOf(c), o = opps.find((x) => x.cid === c.id), r: CustSignal[] = o ? [{ key: o.type, date: o.created, oid: o.id }] : [];
  if (i % 4 === 1) r.push({ key: 'digital', date: dAdd(-3 - (i % 5)), oid: null });
  return r;
};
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

export const CRITK = ['seg', 'product', 'otype', 'signal', 'eng', 'last', 'status', 'aumMin', 'aumMax'] as const;
export const critHas = (c: Crit): boolean => CRITK.some((k) => String(c[k] || '') !== '');
export function critErr(c: Crit): Record<string, string> {
  const e: Record<string, string> = {}, num = (v: unknown) => v === '' || (!isNaN(Number(v)) && Number(v) >= 0);
  if (!num(c.aumMin) || !num(c.aumMax)) e.aum = 'aud.v.num';
  else if (c.aumMin !== '' && c.aumMax !== '' && Number(c.aumMin) > Number(c.aumMax)) e.aum = 'aud.v.range';
  if (c.otype && c.eng === 'noopp') e.conflict = 'aud.v.conflict';
  return e;
}
export function critSummary(c: Crit, inc: readonly string[] | undefined, lang: Lang): string {
  const t = (k: string) => translate(lang, k), p: string[] = [], n = inc || [];
  if (c.seg) p.push(t('aud.c.seg') + ': ' + c.seg);
  if (c.product) p.push(t('aud.c.product') + ': ' + c.product);
  if (c.otype) p.push(t('aud.c.otype') + ': ' + t('type.' + c.otype));
  if (c.signal) p.push(t('aud.c.signal') + ': ' + t('sig.' + c.signal));
  if (c.eng) p.push(t('aud.c.eng') + ': ' + t('aud.eng.' + c.eng));
  if (c.last) p.push(t('aud.c.last') + ': ' + t('aud.last.' + c.last));
  if (c.status) p.push(t('aud.c.status') + ': ' + t('cst.' + c.status));
  if (c.aumMin !== '' || c.aumMax !== '') p.push('AUM ' + (c.aumMin !== '' ? '≥ ' + idr(Number(c.aumMin), lang) : '') + (c.aumMin !== '' && c.aumMax !== '' ? ' · ' : '') + (c.aumMax !== '' ? '≤ ' + idr(Number(c.aumMax), lang) : ''));
  if (n.length) p.push(fill(t('aud.c.inc'), { n: n.length }));
  return p.join(' · ') || t('aud.c.none');
}
export function audMatch(c: Crit, inc: readonly string[] | undefined, D: SeedData, lang: Lang): AudMatch[] {
  const t = (k: string) => translate(lang, k), I = inc || [], has = critHas(c), bad = Object.keys(critErr(c)).length > 0, out: AudMatch[] = [];
  D.CUS.forEach((cu) => {
    const R: string[] = [], opps = D.OPPS.filter((o) => o.cid === cu.id && isActive(o)); let ok = has && !bad;
    if (ok && c.seg) { ok = cu.seg === c.seg; R.push(cu.seg); }
    if (ok && c.product) { const h = holdings(cu, D.OPPS).find((x) => x[0] === c.product); ok = !!h; if (h) R.push(fill(t('aud.r.prod'), { p: h[0], a: idr(h[1], lang) })); }
    if (ok && c.otype) { const o = opps.find((x) => x.type === c.otype); ok = !!o; if (o) R.push(oTitle(o, lang)); }
    if (ok && c.signal) { const g = sigsOf(cu, D.CUS, D.OPPS).find((x) => x.key === c.signal); ok = !!g; if (g) R.push(t('sig.' + g.key)); }
    if (ok && c.eng) { ok = c.eng === 'withopp' ? opps.length > 0 : opps.length === 0; if (ok) R.push(t('aud.eng.' + c.eng)); }
    if (ok && c.last) {
      const le = lastEng(cu.id, D, lang), d = le ? -diff(le) : null;
      ok = c.last === 'never' ? d === null : d !== null && (c.last === 'over90' ? d > 90 : d <= Number(c.last));
      if (ok) R.push(le ? fill(t('aud.r.last'), { d: agoLabel(le, lang) }) : t('aud.last.never'));
    }
    if (ok && c.status) { ok = cu.status === c.status; if (ok) R.push(t('cst.' + cu.status)); }
    if (ok && c.aumMin !== '') ok = cu.aum >= Number(c.aumMin);
    if (ok && c.aumMax !== '') ok = cu.aum <= Number(c.aumMax);
    if (ok && (c.aumMin !== '' || c.aumMax !== '')) R.push('AUM ' + idr(cu.aum, lang));
    const man = I.includes(cu.id);
    if (ok || man) out.push({ c: cu, reasons: ok ? R : [t('aud.r.manual')], manual: man && !ok });
  });
  return out;
}
