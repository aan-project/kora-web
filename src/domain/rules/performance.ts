// Signal rules, performance from outcomes (rules PM-01 to PM-08, PM-12, owner decision 2026-10-27): what happened to the opportunities a rule made, per rule and per rule version, the "Needs review" flag,
// the Ignore of a flag, and the history a run opportunity's recommendation score can use. Pure: no React, no DOM, no storage, no clock (`today` is an argument), the input is never changed.
import type { Activity, OppSource, Opportunity, Outcome } from '../data/types.ts';

/** The constants of the performance rules, in ONE place (PM-02, PM-03, PM-07). */
export const PERF_CFG = {
  /** the window, in days back from the demo date */ windowDays: 30,
  /** an opportunity is in the SAMPLE when it is at least this old */ matureDays: 14,
  /** the sample a rule needs before it is judged (5 for the seed; 10 or more is suggested for production) */ minSample: 5,
  /** Needs review when engaged is below this share of the sample ... */ engagedMin: 0.2,
  /** ... or converted is below this share ... */ convertedMin: 0.05,
  /** ... or dismissed is above this share */ dismissedMax: 0.5,
  /** the weight of the global rate in the shrunk rate (k) */ shrinkK: 10,
  /** the conversion rate that earns the full 100 as history */ fullRate: 0.3,
  /** the global rate when no rule has a sample */ prior: 0.15,
};
export type PerfCfg = typeof PERF_CFG;
/** Outcomes that count as Engaged (an activity counts too). */
export const PERF_ENGAGED_OUT: readonly string[] = ['interested', 'need_info', 'follow_up', 'converted'];
export type PerfCrit = 'engaged' | 'converted' | 'dismissed';
export const PERF_CRITS: readonly PerfCrit[] = ['engaged', 'converted', 'dismissed'];

/** One opportunity of a run with what happened to it. */
export interface PerfRow { id: string; created: string; status: string; src: OppSource; acts: number; outs: readonly string[] }
export interface PerfCounts { hit: number; engaged: number; converted: number; dismissed: number; expired: number; noResponse: number }
export interface PerfMetric {
  rule: string; ver: number;
  /** every opportunity of the window */ window: PerfCounts;
  /** the opportunities of the window at least `matureDays` old: the ratios and the flag are about these */ sample: PerfCounts;
  enough: boolean;
  ratio: { engaged: number; converted: number; dismissed: number; expired: number; noResponse: number };
  /** the criteria that fail (empty when the sample is not enough) */ failing: PerfCrit[];
  /** the counts of the sample as one text: it changes when the metrics change (the conflict check of Ignore) */ sig: string;
}
export type PerfState = 'insufficient' | 'ok' | 'review' | 'ignored';
export interface PerfDismissal { rule: string; ver: number; by: string; at: string; note: string; crit: PerfCrit[] }
export interface PerfView extends PerfMetric { state: PerfState; dismissal: PerfDismissal | null }

const dayN = (iso: string): number => Math.round(Date.parse(iso) / 864e5);
const none = (): PerfCounts => ({ hit: 0, engaged: 0, converted: 0, dismissed: 0, expired: 0, noResponse: 0 });
export const perfKey = (rule: string, ver: number): string => rule + '|' + ver;

/** The rows of the opportunities that carry a source marker, joined with their activities and outcomes (activities and outcomes point to an opportunity by its index). */
export function perfRows(opps: readonly Opportunity[], acts: readonly Activity[], outs: readonly Outcome[]): PerfRow[] {
  const nA = new Map<number, number>(), kO = new Map<number, string[]>();
  acts.forEach((a) => nA.set(a.oi, (nA.get(a.oi) ?? 0) + 1));
  outs.forEach((o) => { const l = kO.get(o.oi) ?? []; l.push(o.key); kO.set(o.oi, l); });
  const rows: PerfRow[] = [];
  opps.forEach((o, i) => { if (o.src) rows.push({ id: o.id, created: o.created, status: o.status, src: o.src, acts: nA.get(i) ?? 0, outs: kO.get(i) ?? [] }); });
  return rows;
}

/** PM-01: the six counts of a list of rows. */
export function perfCount(rows: readonly PerfRow[]): PerfCounts {
  const c = none();
  rows.forEach((r) => {
    c.hit++;
    if (r.acts > 0 || r.outs.some((k) => PERF_ENGAGED_OUT.includes(k))) c.engaged++;
    if (r.outs.includes('converted')) c.converted++;
    if (r.status === 'dismissed') c.dismissed++;
    if (r.status === 'expired') c.expired++;
    if (r.outs.includes('no_response')) c.noResponse++;
  });
  return c;
}

const share = (x: number, n: number): number => (n > 0 ? x / n : 0);
/** PM-01 to PM-03: the metrics of every (rule, version) that has an opportunity in the window. */
export function perfMetrics(rows: readonly PerfRow[], today: string, cfg: PerfCfg = PERF_CFG): PerfMetric[] {
  const groups = new Map<string, { rule: string; ver: number; rows: PerfRow[] }>(), t = dayN(today);
  rows.forEach((r) => {
    const age = t - dayN(r.created);
    if (age < 0 || age > cfg.windowDays) return;
    const seen = new Set<string>();
    r.src.signals.forEach((g) => {
      const k = perfKey(g.rule, g.ver); if (seen.has(k)) return; seen.add(k);
      const x = groups.get(k) ?? { rule: g.rule, ver: g.ver, rows: [] }; x.rows.push(r); groups.set(k, x);
    });
  });
  return [...groups.values()].sort((a, b) => (a.rule < b.rule ? -1 : a.rule > b.rule ? 1 : a.ver - b.ver)).map((g) => {
    const sample = g.rows.filter((r) => t - dayN(r.created) >= cfg.matureDays), w = perfCount(g.rows), s = perfCount(sample), n = s.hit, enough = n >= cfg.minSample;
    const ratio = { engaged: share(s.engaged, n), converted: share(s.converted, n), dismissed: share(s.dismissed, n), expired: share(s.expired, n), noResponse: share(s.noResponse, n) };
    const failing: PerfCrit[] = [];
    if (enough) { if (ratio.engaged < cfg.engagedMin) failing.push('engaged'); if (ratio.converted < cfg.convertedMin) failing.push('converted'); if (ratio.dismissed > cfg.dismissedMax) failing.push('dismissed'); }
    return { rule: g.rule, ver: g.ver, window: w, sample: s, enough, ratio, failing, sig: [n, s.engaged, s.converted, s.dismissed, s.expired, s.noResponse].join('.') + '/' + perfCfgSig(cfg) };
  });
}

/** PM-03 to PM-05: the state of one metric given the dismissals. An Ignore hides the flag while every failing criterion was already failing when it was made. */
export function perfView(m: PerfMetric, dismissals: readonly PerfDismissal[]): PerfView {
  const d = dismissals.find((x) => x.rule === m.rule && x.ver === m.ver) ?? null;
  const state: PerfState = !m.enough ? 'insufficient' : !m.failing.length ? 'ok' : d && m.failing.every((c) => d.crit.includes(c)) ? 'ignored' : 'review';
  return { ...m, state, dismissal: d };
}

/** PM-05: a criterion that recovered leaves the dismissal, so that it flags again when it fails again; a dismissal with no criterion left, or for a version no longer in the window, is dropped. Returns the same array when nothing changed. */
export function perfReconcile(dismissals: readonly PerfDismissal[], metrics: readonly PerfMetric[]): readonly PerfDismissal[] {
  let changed = false; const out: PerfDismissal[] = [];
  dismissals.forEach((d) => {
    const m = metrics.find((x) => x.rule === d.rule && x.ver === d.ver), crit = m ? d.crit.filter((c) => m.failing.includes(c)) : [];
    if (!crit.length) { changed = true; return; }
    if (crit.length !== d.crit.length) { changed = true; out.push({ ...d, crit }); } else out.push(d);
  });
  return changed ? out : dismissals;
}
export type PerfIgnore = { ok: true; dismissals: PerfDismissal[] } | { ok: false; err: 'note' | 'none' | 'conflict' };
/** PM-05: Ignore a flag. The note is required; `sig` is the signature the user saw when the drawer opened, and a different one now is a conflict (the metrics changed during the review). */
export function perfIgnore(dismissals: readonly PerfDismissal[], m: PerfMetric | undefined, sig: string, note: string, by: string, at: string): PerfIgnore {
  if (!m || !m.failing.length) return { ok: false, err: 'none' };
  if (!note.trim()) return { ok: false, err: 'note' };
  if (m.sig !== sig) return { ok: false, err: 'conflict' };
  return { ok: true, dismissals: [...dismissals.filter((d) => !(d.rule === m.rule && d.ver === m.ver)), { rule: m.rule, ver: m.ver, by, at, note: note.trim(), crit: [...m.failing] }] };
}

/** PM-07: the shrunk rate (c + k p0) / (n + k): near the rate of the rule when the sample is large, near the global rate when it is small. */
export const perfShrink = (c: number, n: number, p0: number, k: number): number => (n + k > 0 ? (c + k * p0) / (n + k) : p0);
/** PM-07: the global conversion rate: the converted share of every sample opportunity of every rule (each opportunity once), `prior` when there is none. */
export function perfGlobal(rows: readonly PerfRow[], today: string, cfg: PerfCfg = PERF_CFG): number {
  const t = dayN(today), s = rows.filter((r) => { const a = t - dayN(r.created); return a >= cfg.matureDays && a <= cfg.windowDays; });
  return s.length ? perfCount(s).converted / s.length : cfg.prior;
}
/** What the Outcome factor of a run opportunity gets from the history of its rules: pooled over the rules of the opportunity that have an enough sample. `null` when none has (the old factor then stays exactly as it is). */
export interface PerfHistory { c: number; n: number; p: number; hist: number }
export function perfHistory(src: OppSource, metrics: readonly PerfMetric[], p0: number, cfg: PerfCfg = PERF_CFG): PerfHistory | null {
  let c = 0, n = 0; const seen = new Set<string>();
  src.signals.forEach((g) => {
    const k = perfKey(g.rule, g.ver); if (seen.has(k)) return; seen.add(k);
    const m = metrics.find((x) => x.rule === g.rule && x.ver === g.ver); if (m && m.enough) { c += m.sample.converted; n += m.sample.hit; }
  });
  if (!n) return null;
  const p = perfShrink(c, n, p0, cfg.shrinkK);
  return { c, n, p, hist: Math.max(0, Math.min(100, Math.round(100 * Math.min(1, p / cfg.fullRate)))) };
}
/** The table the recommendation engine reads (`RxEnv.perf`). */
export interface PerfTable { metrics: readonly PerfMetric[]; p0: number; cfg?: PerfCfg }

/* ---------------- the thresholds an Administrator can change (PM-15 to PM-18, P2b) ---------------- */
export type PerfThKey = 'minSample' | 'matureDays' | 'windowDays' | 'engagedPct' | 'convertedPct' | 'dismissedPct';
/** The six values as whole numbers (the three shares in percent). */
export type PerfThresholds = Record<PerfThKey, number>;
export const PERF_TH_KEYS: readonly PerfThKey[] = ['minSample', 'matureDays', 'windowDays', 'engagedPct', 'convertedPct', 'dismissedPct'];
/** The defaults are `PERF_CFG` (PM-15, PM-19): nothing changes while no value was changed. */
export const PERF_DEFAULTS: PerfThresholds = { minSample: PERF_CFG.minSample, matureDays: PERF_CFG.matureDays, windowDays: PERF_CFG.windowDays, engagedPct: Math.round(PERF_CFG.engagedMin * 100), convertedPct: Math.round(PERF_CFG.convertedMin * 100), dismissedPct: Math.round(PERF_CFG.dismissedMax * 100) };
/** PM-17: the range of each value, both ends included. */
export const PERF_TH_RANGE: Readonly<Record<PerfThKey, readonly [number, number]>> = { minSample: [1, 100], matureDays: [0, 90], windowDays: [7, 180], engagedPct: [0, 100], convertedPct: [0, 100], dismissedPct: [0, 100] };
/** The i18n key of the message of a field that is out of range (one message per field, PM-17). */
export const PERF_TH_ERR: Readonly<Record<PerfThKey, string>> = { minSample: 'pt.err.sample', matureDays: 'pt.err.age', windowDays: 'pt.err.window', engagedPct: 'pt.err.pct', convertedPct: 'pt.err.pct', dismissedPct: 'pt.err.pct' };
export const PERF_ERR_INT = 'pt.err.int', PERF_ERR_ORDER = 'pt.err.order';

/** The config the metrics use for the stored values (`null`: the defaults). Everything that is not one of the six values (the shrinkage) stays as `PERF_CFG` has it (PM-15). */
export function perfCfgOf(th?: PerfThresholds | null): PerfCfg {
  if (!th) return PERF_CFG;
  return { ...PERF_CFG, minSample: th.minSample, matureDays: th.matureDays, windowDays: th.windowDays, engagedMin: th.engagedPct / 100, convertedMin: th.convertedPct / 100, dismissedMax: th.dismissedPct / 100 };
}
/** The thresholds of a config as a short text (part of the signature of the metrics: an Ignore refuses when they changed, PM-21). */
export const perfCfgSig = (c: PerfCfg): string => [c.minSample, c.matureDays, c.windowDays, Math.round(c.engagedMin * 100), Math.round(c.convertedMin * 100), Math.round(c.dismissedMax * 100)].join(',');
export const perfThEqual = (a: PerfThresholds | null | undefined, b: PerfThresholds | null | undefined): boolean => { const x = a ?? PERF_DEFAULTS, y = b ?? PERF_DEFAULTS; return PERF_TH_KEYS.every((k) => x[k] === y[k]); };

/** PM-17: the error (an i18n key) of each field of what was typed; nothing for a field that is fine. A value must be a whole number (digits, one optional leading minus), inside its range, and the window must be at least the minimum age. */
export function perfThErrors(raw: Readonly<Record<PerfThKey, string>>): Partial<Record<PerfThKey, string>> {
  const err: Partial<Record<PerfThKey, string>> = {}, n = {} as Record<PerfThKey, number>;
  PERF_TH_KEYS.forEach((k) => {
    const t = String(raw[k] ?? '').trim();
    if (!/^-?\d+$/.test(t)) { err[k] = PERF_ERR_INT; return; }
    n[k] = Number(t); const [lo, hi] = PERF_TH_RANGE[k]; if (n[k] < lo || n[k] > hi) err[k] = PERF_TH_ERR[k];
  });
  if (!err.windowDays && !err.matureDays && n.windowDays < n.matureDays) err.windowDays = PERF_ERR_ORDER;
  return err;
}
/** The values typed, as numbers, or `null` when any field has an error. */
export function perfThParse(raw: Readonly<Record<PerfThKey, string>>): PerfThresholds | null {
  if (Object.keys(perfThErrors(raw)).length) return null;
  return Object.fromEntries(PERF_TH_KEYS.map((k) => [k, Number(String(raw[k]).trim())])) as PerfThresholds;
}
/** The stored values are valid only when each is a whole number in its range and the window is not below the minimum age; anything else is ignored (PM-19). */
export const perfThValid = (th: unknown): th is PerfThresholds => {
  if (!th || typeof th !== 'object') return false; const o = th as Record<string, unknown>;
  return !Object.keys(perfThErrors(Object.fromEntries(PERF_TH_KEYS.map((k) => [k, typeof o[k] === 'number' ? String(o[k]) : 'x'])) as Record<PerfThKey, string>)).length;
};

/** PM-18: what new thresholds would change, from the rows alone and writing nothing: the rule versions that would be newly flagged (also one whose Ignore no longer covers its failing criteria) and the flags that would clear. */
export interface PerfImpact { flagged: string[]; cleared: string[] }
export function perfImpact(rows: readonly PerfRow[], today: string, dismissals: readonly PerfDismissal[], from: PerfCfg, to: PerfCfg): PerfImpact {
  const a = perfMetrics(rows, today, from), b = perfMetrics(rows, today, to), kept = perfReconcile(dismissals, b);
  const at = new Map(a.map((m) => [perfKey(m.rule, m.ver), perfView(m, dismissals).state])), bt = new Map(b.map((m) => [perfKey(m.rule, m.ver), perfView(m, kept).state]));
  const keys = [...new Set([...at.keys(), ...bt.keys()])].sort(), flagged: string[] = [], cleared: string[] = [];
  keys.forEach((k) => { const x = at.get(k), y = bt.get(k); if (y === 'review' && x !== 'review') flagged.push(k); else if (x === 'review' && y !== 'review') cleared.push(k); });
  return { flagged, cleared };
}
