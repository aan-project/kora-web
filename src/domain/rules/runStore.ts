// Signal rules, the state of the daily run and its commands (rules RN-07 to RN-12, owner decision 2026-10-27): the run log, the signals, the opportunities the runs made and the demo date,
// kept as ONE json under `kora.react.rundaily` with a schema version. Commands are pure: they return the new state and what happened; the host writes the browser and the shared records.
import { readRaw, removeKey, writeJSON } from '../../lib/reactStorage.ts';
import { isActive } from '../data/derive.ts';
import { pad } from '../data/dates.ts';
import type { Activity, Customer, OppStatus, Opportunity, Outcome, SeedData } from '../data/types.ts';
import { nextActId } from '../ids.ts';
import { roleHas } from '../roles/access.ts';
import type { RoleKey } from '../roles/roles.ts';
import { isXsKey, xsMergeSum, xsRunIn, type ExtState, type XsRunSum } from '../integration/external.ts';
import type { RunInt } from '../integration/status.ts';
import { BASE_TODAY, setToday } from '../time.ts';
import type { FreezeIn } from '../freeze/freeze.ts';
import type { Product } from '../rx/catalog.ts';
import type { SrData, SrFx } from './eval.ts';
import type { SrRule } from './model.ts';
import { PERF_CFG, PERF_DEFAULTS, perfCfgOf, perfGlobal, perfIgnore, perfImpact, perfKey, perfMetrics, perfReconcile, perfRows, perfThEqual, perfThValid, perfView, type PerfCfg, type PerfDismissal, type PerfImpact, type PerfMetric, type PerfRow, type PerfThresholds, type PerfView } from './performance.ts';
import { runDaily, runId, runTotals, type RunConfig, type RunDeferred, type RunNe, type RunOut, type RunRcSkip, type RunRuleRes, type RunSignal, type RunTotals } from './run.ts';

export const RUN_KEY = 'rundaily', RUN_SCHEMA = 3, RUN_PERM = 'sig.publish';
/** One run of one business date. `held` lists the rules waiting for an administrator's confirmation. */
export interface RunRecord { id: string; date: string; by: string; rules: RunRuleRes[]; held: string[]; deferred: RunDeferred[]; notEvaluable: RunNe[]; totals: RunTotals; /** candidates left out at this run (rule RC-06); absent when none */ rcSkipped?: RunRcSkip[]; /** rule DI-05: the state of the sources at the run and its impact; absent on a run made before it existed */ int?: RunInt; /** rules XS-04 to XS-07: what the run did with the external events; absent when there were none */ ext?: XsRunSum }
/** An opportunity that expired when the demo date moved, with the status it had (Reset puts it back). */
export interface RunExpired { id: string; was: OppStatus }
/** What happened to an opportunity of a run after it was made (rule PM-10): its status and owner when they differ from the record, and its activities and outcomes (they point to the opportunity by its id here, by its index in the live records). */
export interface OppOverlay { status: OppStatus; rm: string; dismissReason?: string; acts: Omit<Activity, 'oi'>[]; outs: Omit<Outcome, 'oi'>[] }
/** Schema 2 (rules PM-05, PM-10, PM-11): `ov` the overlays by opportunity id, `flags` the Ignore decisions, `seen` the last flag state per rule version (an event is written when it goes into review), `sim` the opportunities that have demo outcomes.
 * Schema 3 (rules PM-15, PM-19, P2b): `th` the six thresholds an Administrator changed, `null` while they are the defaults. */
export interface RunState { v: number; today: string; runs: RunRecord[]; signals: RunSignal[]; opps: Opportunity[]; exp: RunExpired[]; ov: Record<string, OppOverlay>; flags: PerfDismissal[]; seen: Record<string, string>; sim: string[]; th: PerfThresholds | null }
export const emptyRunState = (): RunState => ({ v: RUN_SCHEMA, today: BASE_TODAY, runs: [], signals: [], opps: [], exp: [], ov: {}, flags: [], seen: {}, sim: [], th: null });

const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
/** Rule RN-10: any stored value becomes a valid state. Version 1 is read as it is, an older shape without `v` that still has the three lists is upgraded, anything else (a newer version, a damaged value) is ignored. */
const validFlag = (x: unknown): boolean => { const d = x as Partial<PerfDismissal>; return !!d && typeof d === 'object' && typeof d.rule === 'string' && typeof d.ver === 'number' && typeof d.note === 'string' && Array.isArray(d.crit); };
function cleanOverlay(raw: unknown): { ov: Record<string, OppOverlay>; bad: boolean } {
  if (raw === undefined) return { ov: {}, bad: false };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ov: {}, bad: true };
  const ov: Record<string, OppOverlay> = {}; let bad = false;
  for (const [k, v] of Object.entries(raw as Record<string, Partial<OppOverlay>>)) {
    if (v && typeof v === 'object' && typeof v.status === 'string' && typeof v.rm === 'string' && Array.isArray(v.acts) && Array.isArray(v.outs)) ov[k] = v as OppOverlay; else bad = true;
  }
  return { ov, bad };
}
export function migrateRunState(raw: unknown): { state: RunState; recovered: boolean } {
  if (raw == null) return { state: emptyRunState(), recovered: false };
  const o = raw as Record<string, unknown>;
  const lists = typeof raw === 'object' && Array.isArray(o.runs) && Array.isArray(o.signals) && Array.isArray(o.opps);
  const ok = lists && (o.v === RUN_SCHEMA || o.v === 2 || o.v === 1 || o.v === undefined || o.v === 0) && (o.today === undefined || isDate(o.today));
  if (!ok) return { state: emptyRunState(), recovered: true };
  // schema 2 adds the overlay, the Ignore decisions, the last flag states and the demo list; a damaged piece is dropped (rule PM-10), the rest is kept
  const ov = cleanOverlay(o.ov), flags = Array.isArray(o.flags) ? (o.flags as unknown[]).filter(validFlag) as PerfDismissal[] : [], thBad = o.th !== undefined && o.th !== null && !perfThValid(o.th), bad = ov.bad || thBad || (o.flags !== undefined && (!Array.isArray(o.flags) || flags.length !== (o.flags as unknown[]).length));
  return { state: { v: RUN_SCHEMA, today: isDate(o.today) ? o.today : BASE_TODAY, runs: o.runs as RunRecord[], signals: o.signals as RunSignal[], opps: o.opps as Opportunity[], exp: Array.isArray(o.exp) ? (o.exp as RunExpired[]) : [], ov: ov.ov, flags,
    seen: o.seen && typeof o.seen === 'object' && !Array.isArray(o.seen) ? (o.seen as Record<string, string>) : {}, sim: Array.isArray(o.sim) ? (o.sim as unknown[]).filter((x): x is string => typeof x === 'string') : [], th: perfThValid(o.th) ? { ...(o.th as PerfThresholds) } : null }, recovered: bad };
}
export function loadRunState(): { state: RunState; recovered: boolean } {
  const raw = readRaw(RUN_KEY); if (raw == null) return { state: emptyRunState(), recovered: false };
  try { return migrateRunState(JSON.parse(raw)); } catch { return { state: emptyRunState(), recovered: true }; }
}
export const saveRunState = (s: RunState): boolean => writeJSON(RUN_KEY, s);
/** Writes any value as the stored state (the scenario of a damaged overlay: the app then reads it back and rebuilds it). */
export const writeRunRaw = (v: unknown): boolean => writeJSON(RUN_KEY, v);
export const clearRunState = (): void => { removeKey(RUN_KEY); };

export interface RunCtx {
  rules: readonly SrRule[]; d: SrData; role: RoleKey; actor: string; fx: SrFx; config?: Partial<RunConfig>;
  score?: (o: Opportunity, c: Customer) => number;
  /** product catalogue for the candidates of the rules (rule RC-06) */
  catalog?: readonly Product[];
  /** rule FZ-05: the freeze windows of the recorded outcomes (absent: no freeze) */
  freeze?: FreezeIn;
  /** rules XS-01 to XS-07: the external signals state (events, mappings, priority, freshness); the events earlier runs consumed are read from the run records */
  xs?: ExtState;
}
export type RunKind = 'ran' | 'held' | 'duplicate' | 'denied' | 'failed' | 'advanced' | 'reset' | 'nothing' | 'simulated' | 'ignored' | 'conflict' | 'note' | 'thapplied' | 'invalid';
export interface RunCmd { ok: boolean; kind: RunKind; state: RunState; out?: RunOut; /** opportunities to add to the shared records */ created: Opportunity[]; /** ids of opportunities that expired */ expired: string[]; denied?: string; /** the demo outcomes to write into the shared records (PM-11) */ sim?: SimEffect[]; /** the rule versions whose flag state changed with new thresholds (PM-18, PM-20) */ impact?: PerfImpact }
const done = (kind: RunKind, state: RunState, x: Partial<RunCmd> = {}): RunCmd => ({ ok: ['ran', 'held', 'advanced', 'reset', 'simulated', 'ignored', 'thapplied'].includes(kind), kind, state, created: [], expired: [], ...x });
/** Rule RN-11. A scenario can also revoke the permission (`runnoperm`). */
export const runCan = (role: RoleKey): boolean => roleHas(role, RUN_PERM);
const allowed = (c: RunCtx): boolean => runCan(c.role) && !c.fx('runnoperm');
/** The effects of the Monitoring scenarios on the evaluation: old data and a flood reuse the ones of the result drawer. */
const fxOf = (c: RunCtx): SrFx => (k) => c.fx(k) || (k === 'srstale' && c.fx('runstale')) || (k === 'srflood' && c.fx('runflood'));

/** Rule RN-07 and RN-08: the run of the demo date. A date that already has a run creates nothing; a failure leaves the state as it was. */
export function runToday(s: RunState, c: RunCtx): RunCmd {
  if (!allowed(c)) return done('denied', s, { denied: RUN_PERM });
  const date = s.today;
  if (s.runs.some((r) => r.date === date)) return done('duplicate', s);
  const out = runDaily({ rules: c.rules, d: c.d, date, signals: s.signals, config: c.config, fx: fxOf(c), score: c.score, catalog: c.catalog, ...(c.freeze ? { freeze: c.freeze } : {}), ...(c.xs ? { ext: xsRunIn(c.xs, s.runs) } : {}) });
  if (c.fx('runfail')) return done('failed', s);   // the run broke midway: nothing that it computed is kept
  const rec: RunRecord = { id: runId(date), date, by: c.actor, rules: out.runSummary.rules, held: out.held.map((h) => h.rule), deferred: out.deferred, notEvaluable: out.notEvaluable, totals: out.runSummary.totals, ...(out.rcSkipped.length ? { rcSkipped: out.rcSkipped } : {}), ...(out.int ? { int: out.int } : {}), ...(out.ext ? { ext: out.ext } : {}) };
  const state: RunState = { ...s, runs: [...s.runs, rec], signals: [...s.signals, ...out.signals], opps: [...s.opps, ...out.opportunities] };
  return done(out.held.length ? 'held' : 'ran', state, { out, created: out.opportunities });
}

/** Rule RN-06 and RN-07: an administrator confirms held rules; only those rules run, inside the run of the same date. */
export function runConfirm(s: RunState, c: RunCtx, ids: readonly string[]): RunCmd {
  if (!allowed(c)) return done('denied', s, { denied: RUN_PERM });
  const i = s.runs.findIndex((r) => r.date === s.today), rec = s.runs[i];
  const todo = rec ? ids.filter((x) => rec.held.includes(x)) : [];
  if (!rec || !todo.length) return done('nothing', s);
  const out = runDaily({ rules: c.rules, d: c.d, date: s.today, signals: s.signals, config: c.config, fx: fxOf(c), score: c.score, catalog: c.catalog, ...(c.freeze ? { freeze: c.freeze } : {}), only: todo, confirm: todo, ...(c.xs ? { ext: xsRunIn(c.xs, s.runs) } : {}) });
  if (c.fx('runfail')) return done('failed', s);
  const rules = rec.rules.map((r) => out.runSummary.rules.find((x) => x.rule === r.rule) ?? r), nopp = rec.totals.opportunities + out.opportunities.length;
  const xext = xsMergeSum(rec.ext, out.ext), next: RunRecord = { ...rec, rules, held: rec.held.filter((x) => !todo.includes(x)), deferred: [...rec.deferred, ...out.deferred], totals: runTotals(rules, nopp), ...(xext ? { ext: xext } : {}) };
  const runs = s.runs.slice(); runs[i] = next;
  return done('ran', { ...s, runs, signals: [...s.signals, ...out.signals], opps: [...s.opps, ...out.opportunities] }, { out, created: out.opportunities });
}

/** Rules XS-02, XS-04: an Administrator processes the external events that are still waiting (for example after mapping them) inside the run of the same date: no rule is evaluated, only the events are, and their summary joins the record of the run. */
export function runExternal(s: RunState, c: RunCtx): RunCmd {
  if (!allowed(c)) return done('denied', s, { denied: RUN_PERM });
  const i = s.runs.findIndex((r) => r.date === s.today), rec = s.runs[i];
  if (!rec || !c.xs || !c.xs.events.length) return done('nothing', s);
  const out = runDaily({ rules: c.rules, d: c.d, date: s.today, signals: s.signals, config: c.config, fx: fxOf(c), score: c.score, catalog: c.catalog, ...(c.freeze ? { freeze: c.freeze } : {}), only: [], ext: xsRunIn(c.xs, s.runs) });
  if (c.fx('runfail')) return done('failed', s);
  if (!out.ext || !out.ext.consumed.length) return done('nothing', s);
  const nopp = rec.totals.opportunities + out.opportunities.length, xext = xsMergeSum(rec.ext, out.ext) as XsRunSum;
  const runs = s.runs.slice(); runs[i] = { ...rec, totals: runTotals(rec.rules, nopp), ext: xext };
  return done('ran', { ...s, runs, signals: [...s.signals, ...out.signals], opps: [...s.opps, ...out.opportunities] }, { out, created: out.opportunities });
}

/** The opportunities that are still active and whose expiry date has passed on `today`. */
export const runExpired = (opps: readonly Opportunity[], today: string): string[] => opps.filter((o) => isActive(o) && o.expiry < today).map((o) => o.id);

/** Rule RN-12: one more day. Whatever expires on the new date is marked expired (the cooldown needs no change: it counts days). */
export function runAdvance(s: RunState, c: RunCtx): RunCmd {
  if (!allowed(c)) return done('denied', s, { denied: RUN_PERM });
  const today = (() => { const a = new Date(s.today + 'T00:00:00Z'); a.setUTCDate(a.getUTCDate() + 1); return a.toISOString().slice(0, 10); })();
  const expired = runExpired([...c.d.OPPS], today), gone = new Set(expired), opps = s.opps.map((o) => (gone.has(o.id) ? { ...o, status: 'expired' as const } : o));
  const exp = [...s.exp, ...c.d.OPPS.filter((o) => gone.has(o.id)).map((o) => ({ id: o.id, was: o.status }))];
  return done('advanced', { ...s, today, opps, exp }, { expired });
}

/** Rule RN-09: back to the seed. */
export function runReset(): RunCmd { return done('reset', emptyRunState()); }

/** Puts the stored state into the records of a session: the demo clock, the opportunities the runs made, and what expired on the way (rule RN-09; an empty state changes nothing). The seed must have been built on BASE_TODAY. */
export function runHydrate(seed: SeedData, s: RunState): void {
  if (s.today !== BASE_TODAY) setToday(s.today);
  s.opps.forEach((o) => { if (!seed.OPPS.some((x) => x.id === o.id)) seed.OPPS.push({ ...o, src: o.src ? { ...o.src, signals: o.src.signals.map((x) => ({ ...x })), F: { ...o.src.F } } : undefined }); });
  const gone = new Set(s.exp.map((e) => e.id)); seed.OPPS.forEach((o, i) => { if (gone.has(o.id) && o.status !== 'expired') seed.OPPS[i] = { ...o, status: 'expired' }; });
  // PM-10: what happened to the opportunities of the runs (status, owner, activities, outcomes); the ids of the records are made unique in the live lists
  Object.entries(s.ov).forEach(([id, v]) => {
    const i = seed.OPPS.findIndex((x) => x.id === id); if (i < 0) return;
    const o = seed.OPPS[i] as Opportunity; seed.OPPS[i] = { ...o, status: v.status, rm: v.rm, ...(v.dismissReason ? { dismissReason: v.dismissReason } : {}) };
    const aid = new Map<string, string>();
    v.acts.forEach((a) => { const nid = seed.ACTS.some((x) => x.id === a.id) ? nextActId(seed.ACTS) : a.id; aid.set(a.id, nid); seed.ACTS.push({ ...a, id: nid, oi: i }); });
    v.outs.forEach((x) => { seed.OUTS.push({ ...x, id: pad('OUT', seed.OUTS.length + 1), aid: aid.get(x.aid) ?? x.aid, oi: i }); });
  });
}

/** Rule RN-14: each rule a run touched gets one event in its activity log (`run`, or `runheld` when the flood hold kept it back); the actor is the administrator who ran it and the note is the run id. Changes the rules in place, like the workflow commands. */
export function runEvents(rules: readonly SrRule[], out: RunOut, by: string, role: string): void {
  out.runSummary.rules.forEach((r) => { const x = rules.find((z) => z.id === r.rule); if (x) x.ev.push({ at: out.runSummary.date, by, role, act: r.held ? 'runheld' : 'run', v: r.ver, note: out.runSummary.run, k: 'audit' }); });
}

/** Rule PM-10: the overlays of the opportunities of the runs, read from the live records (an opportunity appears only when something differs from its record). */
export function runOverlayOf(seed: SeedData, s: RunState): Record<string, OppOverlay> {
  const ov: Record<string, OppOverlay> = {};
  s.opps.forEach((base) => {
    const i = seed.OPPS.findIndex((x) => x.id === base.id); if (i < 0) return;
    const o = seed.OPPS[i] as Opportunity, acts = seed.ACTS.filter((a) => a.oi === i).map(({ oi, ...a }) => { void oi; return a; }), outs = seed.OUTS.filter((x) => x.oi === i).map(({ oi, ...x }) => { void oi; return x; });
    if (o.status === base.status && o.rm === base.rm && o.dismissReason === base.dismissReason && !acts.length && !outs.length) return;
    ov[o.id] = { status: o.status, rm: o.rm, ...(o.dismissReason ? { dismissReason: o.dismissReason } : {}), acts, outs };
  });
  return ov;
}
/** The state with its overlays brought up to date, or null when nothing changed (also when there is no opportunity of a run: nothing happens before one exists, PM-12). */
export function runSync(seed: SeedData, s: RunState): RunState | null {
  if (!s.opps.length && !Object.keys(s.ov).length) return null;
  const ov = runOverlayOf(seed, s); return JSON.stringify(ov) === JSON.stringify(s.ov) ? null : { ...s, ov };
}

/* ---------------- demo outcomes (PM-11) ---------------- */
export interface SimEffect { oid: string; status: OppStatus; reason?: string; outcome?: string; date: string }
type Tok = 'untouched' | 'dismissed' | 'expired' | 'interested' | 'need_info' | 'follow_up' | 'no_response' | 'converted';
/** Three demo profiles, picked by the rule id: poor (almost nothing happens), healthy, mixed (engaged, but nothing converts). The n-th opportunity of a rule gets the (n mod 10)-th token. */
const SIM_PROFILES: readonly (readonly Tok[])[] = [
  ['untouched', 'untouched', 'dismissed', 'dismissed', 'untouched', 'expired', 'untouched', 'dismissed', 'interested', 'untouched'],
  ['converted', 'interested', 'interested', 'need_info', 'follow_up', 'no_response', 'converted', 'interested', 'dismissed', 'untouched'],
  ['interested', 'interested', 'need_info', 'untouched', 'untouched', 'no_response', 'dismissed', 'untouched', 'interested', 'follow_up'],
];
export const runSimProfile = (rule: string): number => [...rule].reduce((n, c) => n + c.charCodeAt(0), 0) % 3;
const addDays = (iso: string, n: number): string => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayN = (iso: string): number => Math.round(Date.parse(iso) / 864e5);
/** The demo outcomes still to make: opportunities of the runs that are active, at least `matureDays` old on `today` and not simulated yet. Deterministic: the same records give the same plan. */
export function runSimPlan(opps: readonly Opportunity[], sim: readonly string[], today: string): SimEffect[] {
  const nth = new Map<string, number>(), out: SimEffect[] = [];
  opps.forEach((o) => {
    if (!o.src || !o.src.signals.length) return;
    const rule = (o.src.signals[0] as { rule: string }).rule, k = nth.get(rule) ?? 0; nth.set(rule, k + 1);
    if (sim.includes(o.id) || !['new', 'in_progress'].includes(o.status) || dayN(today) - dayN(o.created) < PERF_CFG.matureDays) return;
    const t = (SIM_PROFILES[runSimProfile(rule)] as readonly Tok[])[k % 10] as Tok, date = addDays(o.created, 3);
    out.push(t === 'untouched' ? { oid: o.id, status: o.status, date } : t === 'dismissed' ? { oid: o.id, status: 'dismissed', reason: 'declined', date } : t === 'expired' ? { oid: o.id, status: 'expired', date }
      : { oid: o.id, status: t === 'converted' ? 'completed' : 'in_progress', outcome: t, date });
  });
  return out;
}
/** The note every demo activity and outcome carries (PM-11: a demo is marked as one). */
export const SIM_NOTE = 'Demo outcome (simulated)';
/** Writes the demo outcomes into the live records (in place): the status of the opportunity, one done activity and one outcome. */
export function runApplySim(seed: SeedData, effects: readonly SimEffect[]): void {
  effects.forEach((e) => {
    const i = seed.OPPS.findIndex((o) => o.id === e.oid); if (i < 0) return;
    const o = seed.OPPS[i] as Opportunity; if (e.status !== o.status) seed.OPPS[i] = { ...o, status: e.status, ...(e.reason ? { dismissReason: e.reason } : {}) };
    if (!e.outcome) return;
    const aid = nextActId(seed.ACTS), conv = e.outcome === 'converted';
    seed.ACTS.push({ id: aid, oi: i, ch: 'phone', due: e.date, at: '10:00', state: 'done', rm: o.rm, created: e.date, outcome: e.outcome, title: '', notes: SIM_NOTE, done: e.date });
    seed.OUTS.push({ id: pad('OUT', seed.OUTS.length + 1), aid, oi: i, key: e.outcome, remarks: SIM_NOTE, nextFu: '', cs: conv ? 'converted' : 'pending', product: conv ? o.product : '', amt: conv ? o.a : 0, date: e.date });
  });
}
/** Rule PM-11: the Administrator makes the demo outcomes. A second press finds nothing left and changes nothing. */
export function runSimulate(s: RunState, c: RunCtx): RunCmd {
  if (!allowed(c)) return done('denied', s, { denied: RUN_PERM });
  const sim = runSimPlan(c.d.OPPS, s.sim, s.today); if (!sim.length) return done('nothing', s);
  return done('simulated', { ...s, sim: [...s.sim, ...sim.map((e) => e.oid)] }, { sim });
}

/* ---------------- performance of the rules (PM-01 to PM-05) ---------------- */
export interface RunPerf { rows: PerfRow[]; metrics: PerfMetric[]; views: PerfView[]; p0: number; /** rule XS-09: the same metrics per external mapping (key EXT:<source>:<code>); the rule metrics above never include them */ ext: PerfView[] }
/** The metrics, the views (with the Ignore decisions) and the global rate of the opportunities of the runs, on the demo date of the state. */
export function runPerf(seed: SeedData, s: RunState, cfg: PerfCfg = perfCfgOf(s.th)): RunPerf {
  const rows = perfRows(seed.OPPS, seed.ACTS, seed.OUTS), all = perfMetrics(rows, s.today, cfg), metrics = all.filter((m) => !isXsKey(m.rule));
  return { rows, metrics, views: metrics.map((m) => perfView(m, s.flags)), p0: perfGlobal(rows, s.today, cfg), ext: all.filter((m) => isXsKey(m.rule)).map((m) => perfView(m, [])) };
}
/** Brings the Ignore decisions and the last flag states up to date; `flagged` are the rule versions that went into review now (the host writes their events). Same state back when nothing changed. */
export function runPerfStep(s: RunState, metrics: readonly PerfMetric[]): { state: RunState; flagged: PerfMetric[] } {
  const flags = perfReconcile(s.flags, metrics) as PerfDismissal[], seen: Record<string, string> = { ...s.seen }, flagged: PerfMetric[] = [];
  metrics.forEach((m) => {
    const st = perfView(m, flags).state, k = m.rule + '|' + m.ver;
    if (st === 'review' && seen[k] !== 'review') flagged.push(m);
    if (st === 'review' || st === 'ignored' || seen[k] !== undefined) seen[k] = st;   // a version that never needed review leaves no trace (PM-12)
  });
  const same = flags === s.flags && JSON.stringify(seen) === JSON.stringify(s.seen);
  return { state: same ? s : { ...s, flags, seen }, flagged };
}
/** Rule PM-05: Ignore a flag. Permission `sig.publish`, a note, and the signature of the metrics the user saw (a scenario can force the conflict or revoke the permission). */
export function runIgnore(s: RunState, c: RunCtx, metrics: readonly PerfMetric[], rule: string, ver: number, sig: string, note: string): RunCmd {
  if (!allowed(c) || c.fx('perfnoperm')) return done('denied', s, { denied: RUN_PERM });
  const m = metrics.find((x) => x.rule === rule && x.ver === ver);
  const r = perfIgnore(s.flags, m, c.fx('perfconflict') ? sig + '!' : sig, note, c.actor, s.today);
  if (!r.ok) return done(r.err === 'conflict' ? 'conflict' : r.err === 'note' ? 'note' : 'nothing', s);
  return done('ignored', { ...s, flags: r.dismissals, seen: { ...s.seen, [perfKey(rule, ver)]: 'ignored' } });
}

/** The signature of what a thresholds drawer saw: the values and the Ignore decisions. Apply refuses when it differs (PM-21). */
export const runThSig = (s: RunState): string => JSON.stringify([s.th, s.flags]);
/** Rule PM-15 to PM-21: an Administrator applies new thresholds (`null`: back to the defaults). Refused: no permission, not valid, conflict (the drawer saw other values or other Ignore decisions; a scenario can force it), a failed save (scenario).
 * The flags are recomputed with the new thresholds; the rule versions whose state changes go into `impact` and into `seen`, so that the generic "flagged" event is not written a second time. */
export function runThresholdsApply(s: RunState, c: RunCtx, th: PerfThresholds | null, expect: string, rows: readonly PerfRow[]): RunCmd {
  if (!allowed(c)) return done('denied', s, { denied: RUN_PERM });
  if (th && !perfThValid(th)) return done('invalid', s);
  if (c.fx('thconflict') || expect !== runThSig(s)) return done('conflict', s);
  if (perfThEqual(th, s.th)) return done('nothing', s);
  if (c.fx('thsavefail')) return done('failed', s);
  const to = perfCfgOf(th), from = perfCfgOf(s.th), impact = perfImpact(rows, s.today, s.flags, from, to), metrics = perfMetrics(rows, s.today, to);
  const flags = perfReconcile(s.flags, metrics) as PerfDismissal[], seen: Record<string, string> = { ...s.seen };
  metrics.forEach((m) => { const st = perfView(m, flags).state, k = perfKey(m.rule, m.ver); if (st === 'review' || st === 'ignored' || seen[k] !== undefined) seen[k] = st; });
  impact.cleared.forEach((k) => { if (seen[k] !== undefined) seen[k] = 'ok'; });
  const stored = th && !perfThEqual(th, PERF_DEFAULTS) ? { ...th } : null;
  return done('thapplied', { ...s, th: stored, flags, seen }, { impact });
}
