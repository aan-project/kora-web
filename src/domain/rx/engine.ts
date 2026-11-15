// Recommendation engine (prototype section 9): Signal -> Opportunity -> ranked recommendations. Deterministic, rule-based demo scoring.
// Pure: the scenario flags, weights, catalog, language and the "full amount" toggles are explicit inputs. Selecting a recommendation never
// sends anything; it only prefills an activity that the RM must confirm.
import { RISK_SCALE, riskKeyOf } from '../risk/scale.ts';
import { rcFromSource } from '../rules/recommendation.ts';
import { perfHistory, type PerfTable } from '../rules/performance.ts';
import type { Lang } from '../../i18n';
import { translate } from '../../i18n';
import { TODAY, dAdd, diff } from '../data/dates.ts';
import { dfmt, idr, rpm } from '../data/format.ts';
import { holdings } from '../data/seed.ts';
import type { Customer, Opportunity } from '../data/types.ts';
import { pName, prodOf, type Product } from './catalog.ts';
import { SR_STUB, srRuleFor, type SrRuleLite } from './srRules.ts';
import { RX_F, starsOf, type RxFactor, type RxWeights } from './weights.ts';

export type RxFlag = 'insuff' | 'riskexp' | 'noheld' | 'overalloc' | 'stalebal' | 'norate' | 'noscore' | 'norec' | 'unavail';
export interface RxEnv {
  lang: Lang;
  /** Active scenario flags of the opportunity-detail screen (prototype rxf(x)). */
  flags: Readonly<Partial<Record<RxFlag, boolean>>>;
  weights: RxWeights;
  catalog: readonly Product[];
  customers: readonly Customer[];
  opps: readonly Opportunity[];
  /** Opportunity ids for which the RM chose to use the full amount despite over-allocation (prototype ui.rxCap). */
  capped?: ReadonlySet<string>;
  rules?: readonly SrRuleLite[];
  /** the performance of the rules, for the Outcome factor of the opportunities of the daily run (rule PM-07); absent = the old factor */
  perf?: PerfTable;
}

/** The highest product level a profile can hold: its level on the scale (rule RK-01). */
export const RMAX: Readonly<Record<string, number>> = Object.fromEntries(RISK_SCALE.map((r) => [r.key, r.level]));
export const OBJ_FIT: Readonly<Record<string, readonly string[]>> = { dep: ['preservation'], mm: ['preservation'], fif: ['income', 'preservation'], bond: ['income'], bal: ['growth', 'income'], eq: ['growth'] };
export const REL: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  investment: { dep: 85, mm: 80, fif: 75, bond: 70, bal: 55, eq: 45, verify: 70, verifyrp: 70 }, maturity: { renew: 90, bond: 75, fif: 70, mm: 65, verify: 70, verifyrp: 70 },
  inactivity: { reengage: 85, mm: 55, cc: 45, loan: 30 }, retention: { review: 85, switch: 70, dep: 50 }, campaign: { ins: 85, fif: 80, verify: 60, cc: 50, loan: 30 },
};
export const fl10 = (v: number): number => Math.floor(v * 10 + 1e-9) / 10;

export interface Kyc { assessed: string; valid: string; obj: string; liq: string; acct: string; asof: string }
/** Customer data the engine needs beyond the base record (risk-profile dates match the Customer 360 Risk tab). `i` = index of the customer. */
export function kyc(i: number): Kyc {
  return {
    assessed: dAdd(-(60 + i * 11)), valid: dAdd(305 - i * 11), obj: i % 2 === 1 ? ['income', 'growth', 'preservation'][Math.floor(i / 2) % 3] : '',
    liq: i % 3 === 2 ? ['medium', 'high', 'low'][Math.floor(i / 3) % 3] : '', acct: '••••' + String(4417 + i * 137).slice(-4), asof: dAdd(-1),
  };
}

export interface RxCtx {
  o: Opportunity; c: Customer; k: Kyc; obj: string; liq: string; hold: [string, number][]; rpExp: boolean; verified: boolean; base: number; avail: number; over: boolean; cap: boolean;
  stale: boolean; ins: boolean; missing: string[]; conf: string; amtBase: number; off: string[]; offName?: string; srKeys?: string[] | null; srW?: boolean; srRule?: string; /** candidates made from the rules' blocks; replace the built-in product candidates */ rcCands?: Cand[] | null;
}
export interface Cand { key: string; p: Product | null; act: string; amt: number | null; basis: string; ch?: string; hold?: string; from?: string; hv?: number; /** set when the candidate comes from a rule's Recommendation candidates (rules RC-04, RC-09) */ rc?: { rule: string; ver: number; name: string; sev: 'high' | 'medium' | 'low' }; pct?: number; tp?: string }
export interface Check { k: string; st: 'pass' | 'warn' | 'fail'; v: Record<string, string> }
/** `hist`: the Outcome factor used the history of the rule(s) of a run opportunity: c converted of n (rules PM-07, PM-08) */
export interface Factor { v: number; r: string[]; hist?: { c: number; n: number } }
export interface Est { kind: string; ok?: boolean; g?: number; n?: number; rate?: number | null; tax?: number; days?: number; yrs?: number; amt?: number | null; fee?: number; rev?: number | null }
export interface Rec extends Cand {
  W: RxWeights; srW: boolean; srRule: string; id: string; oid: string; chk: Check[]; elig: boolean; needsVer: boolean; F: Record<RxFactor, Factor>;
  score: number | null; stars: number; est: Est; conf: string; from: string; ch: string; rank?: number;
}
export interface RxResult { all: Rec[]; ranked: Rec[]; excluded: Rec[]; x: RxCtx }

export function rxCtx(o: Opportunity, env: RxEnv): RxCtx {
  const f = env.flags, c = env.customers.find((z) => z.id === o.cid) as Customer, k = kyc(env.customers.indexOf(c));
  const ins = !!f.insuff, rpExp = !!f.riskexp || k.valid < TODAY;
  const obj = ins ? '' : k.obj, liq = ins ? '' : k.liq;
  let hold: [string, number][] = ins ? [] : holdings(c, env.opps);
  if (f.noheld) hold = hold.filter((h) => h[0] !== o.product);
  const verified = o.type === 'investment' || o.type === 'maturity';
  const base = verified ? o.a : ((holdings(c, env.opps).find((h) => h[0] === 'Cash') || [0, 0])[1]);
  const over = !!f.overalloc, avail = over ? fl10(base * 0.6) : base, cap = !!env.capped?.has(o.id), stale = !!f.stalebal;
  const missing: string[] = [];
  if (!obj) missing.push('obj'); if (!liq) missing.push('liq'); if (rpExp) missing.push('rp'); if (ins) missing.push('hold', 'eng'); if (stale) missing.push('bal');
  const conf = stale || ins || missing.length >= 3 ? 'low' : missing.length ? 'medium' : 'high';
  return { o, c, k, obj, liq, hold, rpExp, verified, base, avail, over, cap, stale, ins, missing, conf, amtBase: over && !cap ? base : avail, off: [] };
}

export function rxCands(x: RxCtx, env: RxEnv): Cand[] {
  const o = x.o, c = x.c, A = x.amtBase, L: Cand[] = [];
  const P = (key: string, code: string, act: string, amt: number | null, basis: string, ex?: Partial<Cand>) => { L.push({ key, p: prodOf(env.catalog, code), act, amt, basis, ...(ex || {}) }); };
  const V = (key: string, act: string, ch: string) => { L.push({ key, p: null, act, amt: null, basis: '', ch }); };
  if (o.type === 'investment') {
    P('DEP', 'TD-01M', 'offer', fl10(A * 2 / 3), 'dep2', { ch: 'phone' });
    P('FIF', 'RDPT-D02', 'subscribe', fl10(A / 3), 'fif3', { ch: 'meeting' });
    P('BND', 'SBR-D25', 'buy', Math.min(fl10(A * 0.2), 5), 'bond20', { ch: 'meeting' });
    P('EQF', 'RDS-D04', 'subscribe', fl10(A / 3), 'fif3', { ch: 'meeting' });
    V('VFY', x.rpExp ? 'verifyrp' : 'verify', 'phone');
  } else if (o.type === 'maturity') {
    if (o.product === 'Time Deposit') P('RNW', 'TD-03M', 'renew', A, 'full', { ch: 'phone', hold: o.product });
    else P('RNB', 'SBR-D25', 'buy', Math.min(A, 5), 'full', { ch: 'meeting', hold: o.product });
    P('FIF', 'RDPT-D02', 'subscribe', fl10(A / 2), 'half', { ch: 'meeting' });
    P('MMF', 'RDPU-D01', 'subscribe', A, 'full', { ch: 'phone' });
    V('VFY', x.rpExp ? 'verifyrp' : 'verify', 'phone');
  } else if (o.type === 'inactivity') {
    V('VFY', 'reengage', 'phone');
    P('MMF', 'RDPU-D01', 'subscribe', fl10(A / 2), 'cash50', { ch: 'phone' });
    P('CCD', 'CC-D01', 'offer0', null, '', { ch: 'phone' });
    P('PLN', 'PL-D01', 'offer0', null, '', { ch: 'phone' });
  } else if (o.type === 'retention') {
    V('VFY', 'review', 'meeting');
    const h = x.hold.find((y) => y[0] === o.product), to = RMAX[c.risk] >= 2 ? 'RDC-D03' : 'RDPT-D02';
    P('SWT', to, 'switch', h ? fl10(h[1] / 4) : null, 'hold25', { ch: 'meeting', hold: o.product, from: o.product, hv: h ? h[1] : 0 });
    P('DEP', 'TD-03M', 'offer', fl10(A / 2), 'cash50', { ch: 'phone' });
  } else {
    if (o.product === 'Insurance') P('INS', 'INS-D01', 'offer0', null, '', { ch: 'meeting' });
    else P('CMP', 'RDPT-D02', 'subscribe', fl10(A / 2), 'cash50', { ch: 'whatsapp' });
    V('VFY', 'verify', 'phone');
    P('CCD', 'CC-D01', 'offer0', null, '', { ch: 'phone' });
    P('PLN', 'PL-D01', 'offer0', null, '', { ch: 'phone' });
  }
  return L;
}

export function rxEst(_x: RxCtx, cd: Cand, env: RxEnv): Est {
  const p = cd.p;
  if (!p) return { kind: 'eng' };
  if (p.credit) return { kind: 'cred' };
  if (p.cat === 'ins') return { kind: 'ins' };
  if (p.cat === 'dep' || p.cat === 'bond') {
    if (p.rate == null || env.flags.norate || cd.amt == null) return { kind: 'na' };
    const tenor = p.tenor as number, tax = p.tax as number;
    const g = p.cat === 'dep' ? cd.amt * 1e9 * p.rate / 100 * tenor / 365 : cd.amt * 1e9 * p.rate / 100;
    return { kind: p.cat, ok: true, g, n: g * (1 - tax / 100), rate: p.rate, tax, days: tenor, yrs: Math.round(tenor / 365), amt: cd.amt };
  }
  return { kind: 'fund', fee: p.fee, rev: cd.amt != null ? cd.amt * 1e9 * (p.fee as number) / 100 : null, amt: cd.amt };
}

export function rxEval(x: RxCtx, cd: Cand, env: RxEnv, W: RxWeights, srW: boolean, srRule: string): Rec {
  const o = x.o, c = x.c, p = cd.p, prodR = !!p && !p.credit, cred = !!p && !!p.credit, eng = !p, chk: Check[] = [], lang = env.lang, f = env.flags;
  const t = (k: string) => translate(lang, k);
  const add = (k: string, st: Check['st'], v?: Record<string, string>) => { chk.push({ k, st, v: v || {} }); };
  if (f.norec && p) add('none', 'fail');
  if (p) {
    add('avail', p.avail && !x.off.includes(p.code) ? 'pass' : 'fail', { p: pName(p, lang) });
    if (prodR) {
      if (p.rp) add('rp', x.rpExp ? 'fail' : 'pass', { d: dfmt(x.k.valid, lang) });
      add('risk', (p.risk as number) <= RMAX[c.risk] ? 'pass' : 'fail', { l: t('risk.' + riskKeyOf(p.risk as number)), r: t('risk.' + c.risk) });
      if (cd.hold) add('hold', x.hold.some((h) => h[0] === cd.hold) ? 'pass' : 'fail', { p: cd.hold });
      if (cd.amt != null) {
        if (cd.amt <= 0) add('cash', 'fail');
        else { add('min', cd.amt >= (p.min as number) ? 'pass' : 'fail', { m: rpm((p.min as number) * 1e9, lang) }); add('funds', cd.amt <= x.avail + 1e-9 ? 'pass' : 'fail', { a: idr(x.avail, lang) }); }
      }
      if (p.window != null) add('window', 'pass', { d: dfmt(dAdd(p.window), lang) });
      if (p.liq === 'lock' || p.liq === 'early') add(x.liq === 'high' ? 'liqhigh' : 'liq', x.liq && x.liq !== 'high' ? 'pass' : 'warn', { l: x.liq ? t('liq.' + x.liq) : '' });
      if (OBJ_FIT[p.cat]) { const fit = !!x.obj && OBJ_FIT[p.cat].includes(x.obj); add(x.obj && !fit ? 'objmis' : 'obj', fit ? 'pass' : 'warn', { o: x.obj ? t('obj.' + x.obj) : '' }); }
      if ('rate' in p) add('rate', p.rate != null && !f.norate ? 'pass' : 'warn');
      if (x.stale && cd.amt != null) add('bal', 'warn');
    }
    if (cred) {
      if (p.segs) add('seg', p.segs.includes(c.seg) ? 'pass' : 'fail', { s: c.seg });
      if (p.income) add('income', 'fail'); else add('prescreen', 'warn');
    }
  } else add('noprod', 'pass');
  const elig = !chk.some((z) => z.st === 'fail'), needsVer = !eng && chk.some((z) => z.st === 'warn');
  /* ----- factor scores (0-100) with the reason shown to the user ----- */
  const F = {} as Record<RxFactor, Factor>, clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const sk = eng ? cd.act : cd.act === 'renew' || cd.act === 'switch' ? cd.act : (p as Product).cat;
  let nd: number; const ndr: string[] = [];
  if (eng) { nd = x.missing.length ? 90 : 55; ndr.push(x.missing.length ? 'nd.engmiss' : 'nd.engok'); }
  else if (cred) { nd = 50; ndr.push('nd.cred'); }
  else {
    const pr = p as Product, risk = pr.risk as number;
    nd = risk < RMAX[c.risk] ? 80 : 70; ndr.push(risk <= RMAX[c.risk] ? (risk < RMAX[c.risk] ? 'nd.below' : 'nd.top') : 'nd.over');
    if (OBJ_FIT[pr.cat]) { if (x.obj) { const fit = OBJ_FIT[pr.cat].includes(x.obj); nd += fit ? 10 : -15; ndr.push(fit ? 'nd.objfit' : 'nd.objmis'); } else ndr.push('nd.objunk'); }
    if (pr.liq === 'lock' || pr.liq === 'early') {
      if (!x.liq) { nd -= (pr.tenor || 0) > 91 ? 15 : 5; ndr.push('nd.liqunk'); } else if (x.liq === 'high') { nd -= 25; ndr.push('nd.liqhigh'); } else ndr.push('nd.liqok');
    } else if (pr.cat === 'mm') { nd += 5; ndr.push('nd.liquid'); }
  }
  F.needs = { v: clamp(nd), r: ndr };
  F.signal = { v: clamp((REL[o.type] || {})[sk] || 50), r: ['sg.' + o.type] };
  const est = rxEst(x, cd, env); let oc: number; const ocr: string[] = [];
  if (eng) { oc = 40; ocr.push('oc.eng'); } else if (cred) { oc = 50; ocr.push('oc.cred'); } else if (cd.amt == null) { oc = 55; ocr.push('oc.noamt'); }
  else { oc = 40 + 45 * Math.min(1, cd.amt / (x.base || 1)); ocr.push('oc.amt'); if (est.ok || (est.kind === 'fund' && (est.fee as number) > 0)) { oc += 10; ocr.push('oc.est'); } else ocr.push('oc.noest'); }
  F.outcome = { v: clamp(oc), r: ocr };
  const hist = env.perf && o.src ? perfHistory(o.src, env.perf.metrics, env.perf.p0, env.perf.cfg) : null;   // PM-07: only a run opportunity whose rule has an enough sample; the old factor stays as it is otherwise
  if (hist) F.outcome = { v: clamp((oc + hist.hist) / 2), r: ocr, hist: { c: hist.c, n: hist.n } };
  const T0 = ({ investment: o.b >= 60 ? 90 : o.b >= 30 ? 80 : 60, maturity: o.b <= 10 ? 90 : o.b <= 20 ? 80 : 65, inactivity: Math.min(90, 60 + Math.round(o.b / 3)), retention: Math.min(90, 65 + o.b), campaign: diff(o.expiry) <= 7 ? 85 : 70 } as Record<string, number>)[o.type];
  const win = !!(p && p.window != null && p.window <= 14);
  F.timing = { v: clamp(T0 + (win ? 10 : 0)), r: ['tm.' + o.type].concat(win ? ['tm.window'] : []) };
  let dt = 100; const dtr: string[] = [];
  if (eng) dtr.push('dt.eng');
  else {
    if (!x.liq && prodR) { dt -= 25; dtr.push('dt.liq'); } if (!x.obj && prodR) { dt -= 15; dtr.push('dt.obj'); }
    if (p && 'rate' in p && (p.rate == null || f.norate)) { dt -= 30; dtr.push('dt.rate'); }
    if (x.stale) { dt -= 30; dtr.push('dt.stale'); } if (!x.verified && cd.amt != null) { dt -= 10; dtr.push('dt.derived'); } if (cred) { dt -= 30; dtr.push('dt.cred'); } if (x.ins) { dt -= 40; dtr.push('dt.ins'); }
    if (!dtr.length) dtr.push('dt.ok');
  }
  F.data = { v: clamp(dt), r: dtr };
  const score = f.noscore ? null : Math.round(RX_F.reduce((n, k) => n + W[k] * F[k].v, 0) / 100);
  const conf = eng ? 'high' : (F.data.v >= 80 && x.conf === 'high' ? 'high' : F.data.v >= 55 && x.conf !== 'low' ? 'medium' : 'low');
  return { ...cd, W, srW, srRule, id: 'RX-' + o.id.slice(4) + '-' + cd.key, oid: o.id, chk, elig, needsVer, F, score, stars: starsOf(score), est, conf, from: cd.from || '', ch: cd.ch === 'meeting' ? 'phone' : (cd.ch as string) };
}

export function rxRun(x: RxCtx, env: RxEnv, W: RxWeights): RxResult {
  let L = rxCands(x, env);
  if (x.rcCands && x.rcCands.length) L = [...x.rcCands, ...L.filter((c) => !c.p)];
  if (env.flags.norec) L = L.filter((c) => c.p);
  if (x.srKeys && !(x.rcCands && x.rcCands.length)) L = L.filter((c) => (x.srKeys as string[]).includes(c.key));
  const all = L.map((cd) => rxEval(x, cd, env, W, !!x.srW, x.srRule || '')), ord = all.slice();
  const ranked = all.filter((r) => r.elig).sort((a, b) => (b.score == null || a.score == null) ? ord.indexOf(a) - ord.indexOf(b) : ((b.score - a.score) || ((a.p ? a.p.risk as number : 0) - (b.p ? b.p.risk as number : 0))));
  ranked.forEach((r, i) => { r.rank = i + 1; });
  return { all, ranked, excluded: all.filter((r) => !r.elig), x };
}

/** Ranked recommendations of one opportunity. An active signal rule of the same type may replace the weights and limit the candidates. */
export function rxFor(o: Opportunity, env: RxEnv): RxResult {
  const x = rxCtx(o, env), sr = srRuleFor(o.type, env.rules ?? SR_STUB);
  let W = env.weights;
  if (sr) { if (sr.w) W = sr.w; x.srKeys = sr.recs && sr.recs.length ? sr.recs : null; x.srW = !!sr.w; x.srRule = sr.id; }
  x.rcCands = rcFromSource(x, env.catalog);
  let R = rxRun(x, env, W);
  if (env.flags.unavail) {
    const top = R.ranked.find((r) => r.p && !r.p.credit);
    if (top) { x.off = [(top.p as Product).code]; x.offName = pName(top.p, env.lang); R = rxRun(x, env, W); }
  }
  return R;
}
