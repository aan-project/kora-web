// Signal rules, the daily run (rules RN-01 to RN-13, owner decision 2026-10-27): live rules are evaluated on the demo customers and produce Signals and Opportunities.
// Pure: no React, no DOM, no storage, no random value, no clock. The business date is an argument; the facts of the demo data are relative to "today", so the run sets the demo clock to
// that date while it computes and puts it back before it returns (also when it throws). The same input gives the same output; the input is never mutated.
import { srSubstitute } from './sub.ts';
import { TODAY, dAdd } from '../data/dates.ts';
import { RANK } from '../data/derive.ts';
import { holdings } from '../data/seed.ts';
import type { Customer, OppSignalRef, OppSource, OppType, Opportunity, Priority } from '../data/types.ts';
import { xsAge, xsEvKey, xsFactKey, xsLabel, xsOrder, xsRank, type ExtEvent, type ExtMapping, type XsConsumed, type XsOrigin, type XsRunIn, type XsRunSum } from '../integration/external.ts';
import { intRows, type IntImpact, type RunInt } from '../integration/status.ts';
import { setToday } from '../time.ts';
import { frozenOn, type FreezeIn } from '../freeze/freeze.ts';
import type { Product } from '../rx/catalog.ts';
import { rcClone, rcLive } from './recommendation.ts';
import { srEval, SR_NOFX, type SrData, type SrEntEv, type SrEval, type SrFx } from './eval.ts';
import { srLeaves, srTreeOf, SR_FLOOD, type SrPreset, type SrRule } from './model.ts';

/** Settings of the run. `cool` and `cap` are the defaults; a rule's own value (`g.cool`, `g.cap`) wins for that rule. */
export interface RunConfig { cool: number; cap: number; floodPct: number; floodMin: number; days: number }
export const RUN_CFG: RunConfig = { cool: 30, cap: 10, floodPct: SR_FLOOD.pct, floodMin: SR_FLOOD.min, days: 30 };

/** One signal: one rule matched one customer on one business date (rule RN-02). `opp` is the opportunity it was merged into. */
export interface RunSignal { id: string; rule: string; ver: number; run: string; cid: string; type: OppType; sev: Priority; date: string; opp: string; /** rule PE-07: the instance of the entity a signal of a scoped rule is about; the key of the dedupe and the cooldown is (rule, customer, instance); absent for a customer rule */ ent?: string; /** rule XS-03: an external signal names its source and reference (`rule` is then the mapping key EXT:<source>:<code>); a rule signal has none of these */ origin?: 'external'; source?: string; ref?: string }
export interface RunDeferred { cid: string; type: OppType; rm: string; score: number; rules: string[] }
export interface RunSkip { rule: string; cid: string; type: OppType; /** rule PE-07: the instance, for a scoped rule */ ent?: string; /** rule FZ-05: the freeze of an outcome (the outcome and the last day), not the cooldown of the rule */ frozen?: { key: string; until: string } }
export interface RunRcSkip { rule: string; item: string; code: string }
/** `badOp` (rule DQ-03): customers not evaluated because a condition has an unknown operator; absent while there is none */
export interface RunNe { rule: string; ver: number; stale: number; missing: number; badOp?: number }
export interface RunHeld { rule: string; hits: number; evaluated: number; pct: number }
/** The numbers of one rule in one run. */
export interface RunRuleRes {
  rule: string; ver: number; name: string; type: OppType; evaluated: number; hits: number; created: number; skippedActive: number; skippedCooldown: number; deferred: number;
  stale: number; missing: number; /** rule DQ-03; absent while there is none */ badOp?: number; held: boolean;
  /** rule PE-09: the instances of a rule scoped to an entity (evaluated = matched + not matched); absent for a customer rule */ inst?: { kind: string; evaluated: number; matched: number; nomatch: number; ne: number };
}
export interface RunTotals { rules: number; evaluated: number; hits: number; created: number; opportunities: number; skippedActive: number; skippedCooldown: number; deferred: number; notEvaluable: number; held: number }
export interface RunSummary { run: string; date: string; rules: RunRuleRes[]; totals: RunTotals }

export interface RunInput {
  rules: readonly SrRule[]; d: SrData; date: string;
  /** the signals of the earlier runs: the cooldown looks at them */
  signals: readonly RunSignal[];
  config?: Partial<RunConfig>;
  /** rule FZ-05: the freeze windows of the outcomes recorded so far; absent, the run is exactly as before */
  freeze?: FreezeIn;
  /** rules whose flood hold an administrator confirmed */
  confirm?: readonly string[];
  /** evaluate only these rules (the completion of a run after a confirmation) */
  only?: readonly string[];
  preset?: SrPreset; fx?: SrFx;
  /** rules XS-01 to XS-07: the events of the source systems, their mappings and what earlier runs consumed; absent or without events, the run is exactly as before */
  ext?: XsRunIn;
  /** product catalogue: a rule with Recommendation candidates keeps the ones that are available at the run (rule RC-06, RC-09) */
  catalog?: readonly Product[];
  /** the score of a draft opportunity (the recommendation engine in the app); the default is a plain function of severity and size */
  score?: (o: Opportunity, c: Customer) => number;
}
export interface RunOut {
  signals: RunSignal[]; opportunities: Opportunity[]; deferred: RunDeferred[]; notEvaluable: RunNe[]; skippedCooldown: RunSkip[]; skippedActive: RunSkip[]; held: RunHeld[]; runSummary: RunSummary; /** candidates left out because their product is missing or unavailable (rule RC-06); empty for rules without the block */ rcSkipped: RunRcSkip[]; /** rule DI-05: the state of the five sources when the run ran and what it cost the rules; absent when the data has no source state */ int?: RunInt; /** rules XS-04 to XS-07: what the run did with the external events; absent when there were none */ ext?: XsRunSum;
}

/** Rule DI-05: which source made the customers of a rule "cannot be evaluated", and how many (none while every source is fine). */
export function impactOf(rule: Pick<SrRule, 'id' | 'ver' | 'name'>, ev: Pick<SrEval, 'srcs' | 'ne' | 'neStale'>): IntImpact[] {
  if (!ev.srcs) return [];
  const base = { rule: rule.id, ver: rule.ver, name: rule.name };
  return [...ev.srcs.down.map((s) => ({ ...base, source: s, cause: 'down' as const, customers: ev.ne })), ...ev.srcs.stale.map((s) => ({ ...base, source: s, cause: 'stale' as const, customers: ev.neStale }))];
}
/** The live rules the sources hurt on a date: the Monitoring card "Data sources impact" (rule DI-07). Empty without a source state. */
export function runImpact(rules: readonly SrRule[], d: SrData, date: string, fx: SrFx = SR_NOFX, ext?: XsRunIn): IntImpact[] {
  if (!d.INT) return [];
  const prev = TODAY; setToday(date);
  try { return [...srSubstitute(rules).filter((r) => runIsLive(r, date)).slice().sort((a, b) => (a.id < b.id ? -1 : 1)).flatMap((r) => impactOf(r, srEval(r, d, {}, fx))), ...extImpact(d, date, ext)]; } finally { setToday(prev); }
}
/** Rule XS-07: the external events that wait because their source is not connected, one row per source (the number is events, not customers). */
export function extImpact(d: Pick<SrData, 'INT'>, date: string, ext?: XsRunIn): IntImpact[] {
  if (!d.INT || !ext || !ext.events.length) return [];
  const down = new Set(intRows(d.INT, date).filter((r) => r.conn !== 'connected').map((r) => r.name)), gone = new Set(ext.done), n = new Map<string, number>();
  ext.events.forEach((e) => { if (down.has(e.source) && !gone.has(e.id) && !ext.keys.includes(xsEvKey(e))) n.set(e.source, (n.get(e.source) ?? 0) + 1); });
  return [...n.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([source, customers]) => ({ rule: 'EXT:' + source, ver: 0, name: source, source, cause: 'down' as const, customers, ext: true as const }));
}

export const runId = (date: string): string => 'RUN-' + date;
/** Rule RN-01: live = published and running on that date. A working copy (`rev`) and every other status are never run. */
export const runIsLive = (r: SrRule, date: string): boolean => r.status === 'active' && !(r.from && r.from > date) && !(r.to && r.to < date);
const dayN = (iso: string): number => Math.round(Date.parse(iso) / 864e5);
const oppNo = (id: string): number => Number(/(\d+)$/.exec(id)?.[1] ?? 0);
const posNum = (v: unknown): number | null => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };

/** Score used when the caller gives none: severity first, then the size of the opportunity. Whole number 1 to 99. */
export function runDefaultScore(o: Opportunity): number {
  const base = o.pri === 'high' ? 80 : o.pri === 'medium' ? 60 : 40;
  return Math.max(1, Math.min(99, base + Math.min(19, Math.round(o.a * 3 + Math.min(o.b, 60) / 10))));
}

/** The facts a signal needs later: the fields of the rule's conditions and of its "Why?" template, only what is a plain value. */
function factsOf(rule: SrRule, F: Record<string, any>): Record<string, string | number | boolean | null> {
  const keys = new Set<string>(srLeaves(srTreeOf(rule)).flatMap((c) => (c.ref ? [c.f, c.ref.f] : [c.f])));   // rule FT-07: the value of both sides of a field-to-field condition and of every derived feature is kept as evidence
  for (const m of String(rule.why || '').matchAll(/\{(\w+)\}/g)) keys.add(m[1] as string);
  const o: Record<string, string | number | boolean | null> = {};
  const ev = (F['~ev'] ?? {}) as Record<string, unknown>;
  [...keys].sort().forEach((k) => { if (k in ev) return; const v = F[k];   // rule PE-08: a field of an instance is evidence of its signal, not a fact of the customer
 o[k] = v == null ? null : typeof v === 'number' || typeof v === 'boolean' ? v : String(v); });
  return o;
}

/** The opportunity a customer gets for one type: the same product, amount and days as the simulation of the result drawer (srVO), dated at the business date. */
function draftOpp(c: Customer, type: OppType, F: Record<string, any>, pri: Priority, d: SrData, date: string): Opportunity {
  const h = holdings(c, d.OPPS), hv = (n: string): number => (h.find((x) => x[0] === n) || ['', 0])[1] as number;
  return {
    id: '', cid: c.id, type, pri, score: 0, status: 'new', created: date, expiry: dAdd(30), due: date,
    product: ({ investment: 'Fixed Income', maturity: 'Time Deposit', inactivity: 'Mutual Fund', retention: 'Mutual Fund', campaign: 'Mutual Fund' } as Record<string, string>)[type] as string,
    a: type === 'investment' ? Math.round(hv('Cash') * 10) / 10 : type === 'maturity' ? Math.round(hv('Time Deposit') * 10) / 10 : 0,
    b: type === 'investment' ? (F.idle_days || 0) : type === 'maturity' ? (F.maturity_days || 0) : type === 'retention' ? (F.aum_drop_pct || 0) : type === 'inactivity' ? (F.days_since_txn || 0) : 0,
    ch: 'phone', rm: c.rm,
  } as Opportunity;
}

interface Cand { c: Customer; type: OppType; F: Record<string, any>; sigs: { rule: SrRule; F: Record<string, any>; ent?: SrEntEv }[]; ex: { ev: ExtEvent; m: ExtMapping }[] }
/** One item of the evidence of an opportunity: a rule signal or an external one, in one shape (rules RN-02, XS-04, XS-05). */
interface Sg { id: string; ver: number; sev: Priority; name: string; why: string; origin: XsOrigin; rule?: SrRule; F: Record<string, any>; ev?: ExtEvent; m?: ExtMapping; ent?: SrEntEv }

/** Rules XS-02, XS-04, XS-06, XS-07: the pass over the external events of a run. Events that are already consumed are skipped; a repeat of a reference is counted and consumed; an event of a source that is not
 * connected, with no mapping or with the mapping off, waits; an old event or one of an unknown customer is consumed and counted; a customer with an active opportunity of the type, or in cooldown for the mapping,
 * is skipped and consumed; the others join the candidate of their (customer, type) next to the rule signals. Returns the counts (undefined when there is no event), pushes the waiting sources to `impact`. */
function extPass(inp: RunInput, d: SrData, cfg: RunConfig, date: string, cands: Map<string, Cand>, impact: IntImpact[]): XsRunSum | undefined {
  const X = inp.ext; if (!X || !X.events.length) return undefined;
  const sum: XsRunSum = { processed: 0, merged: 0, dedupe: 0, stale: 0, unmapped: 0, down: 0, unknown: 0, skipped: 0, deferred: 0, consumed: [] };
  const claimed = new Set(X.keys), done = new Set(X.done), batch = new Set<string>(), cus = new Map(d.CUS.map((c) => [c.id, c] as const));
  const down = new Set(d.INT ? intRows(d.INT, date).filter((r) => r.conn !== 'connected').map((r) => r.name) : []), downN = new Map<string, number>();
  const eat = (id: string, why: XsConsumed['why']): void => { sum.consumed.push({ id, why }); };
  for (const ev of [...X.events].sort(xsOrder)) {
    if (done.has(ev.id)) continue;
    const key = xsEvKey(ev);
    if (claimed.has(key) || batch.has(key)) { sum.dedupe++; eat(ev.id, 'dupe'); continue; }   // XS-04: one reference is processed once
    if (down.has(ev.source)) { sum.down++; downN.set(ev.source, (downN.get(ev.source) ?? 0) + 1); continue; }   // XS-07
    const m = X.maps.find((z) => z.source === ev.source && z.code === ev.code);
    if (!m || !m.active) { sum.unmapped++; continue; }   // XS-02
    if (xsAge(ev, date) > X.stale) { sum.stale++; eat(ev.id, 'stale'); continue; }   // XS-06
    const c = cus.get(ev.cid); if (!c) { sum.unknown++; eat(ev.id, 'unknown'); continue; }
    const type = m.oppType; batch.add(key);
    if (d.OPPS.some((o) => o.cid === c.id && o.type === type && ['new', 'in_progress'].includes(o.status))) { sum.skipped++; eat(ev.id, 'active'); continue; }
    if (frozenOn(inp.freeze, c.id, type, date)) { sum.skipped++; eat(ev.id, 'cooldown'); continue; }   // FZ-05
    if (inp.signals.some((s) => s.rule === m.key && s.cid === c.id && dayN(date) - dayN(s.date) < cfg.cool)) { sum.skipped++; eat(ev.id, 'cooldown'); continue; }
    const fk = xsFactKey(type), k = c.id + '|' + type, x = cands.get(k) ?? { c, type, F: fk && ev.n !== undefined ? { [fk]: ev.n } : {}, sigs: [], ex: [] };
    x.ex.push({ ev, m }); cands.set(k, x);
  }
  [...downN.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).forEach(([source, customers]) => impact.push({ rule: 'EXT:' + source, ver: 0, name: source, source, cause: 'down', customers, ext: true }));
  return sum;
}

function compute(inp: RunInput): RunOut {
  const date = inp.date, cfg: RunConfig = { ...RUN_CFG, ...inp.config }, d = inp.d, fx = inp.fx ?? SR_NOFX, rid = runId(date), confirm = new Set(inp.confirm ?? []);
  const live = srSubstitute(inp.rules).filter((r) => runIsLive(r, date) && (!inp.only || inp.only.includes(r.id))).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const res: RunRuleRes[] = [], notEvaluable: RunNe[] = [], held: RunHeld[] = [], skippedActive: RunSkip[] = [], skippedCooldown: RunSkip[] = [], cands = new Map<string, Cand>(), rcSkipped: RunRcSkip[] = [];
  const resOf = new Map<string, RunRuleRes>(), impact: IntImpact[] = [];

  for (const rule of live) {
    const ev = srEval(rule, d, { preset: inp.preset }, fx);
    const r: RunRuleRes = { rule: rule.id, ver: rule.ver, name: rule.name, type: rule.type as OppType, evaluated: ev.evald, hits: ev.matched, created: 0, skippedActive: 0, skippedCooldown: 0, deferred: 0, stale: ev.neStale, missing: ev.neMiss, ...(ev.neOp ? { badOp: ev.neOp } : {}), ...(ev.ent ? { inst: ev.ent } : {}), held: false };
    res.push(r); resOf.set(rule.id, r);
    if (ev.ne) notEvaluable.push({ rule: rule.id, ver: rule.ver, stale: ev.neStale, missing: ev.neMiss, ...(ev.neOp ? { badOp: ev.neOp } : {}) });
    impact.push(...impactOf(rule, ev));   // DI-05: a stale or missing source only skips the rules that read it   // RN-05: no signal, only a count with its cause
    if (ev.matched && ev.flood && !confirm.has(rule.id)) {   // RN-06: held until an administrator confirms
      r.held = true; held.push({ rule: rule.id, hits: ev.matched, evaluated: ev.evald, pct: ev.pct }); continue;
    }
    const cool = posNum(rule.g?.cool) ?? cfg.cool;
    for (const row of ev.rows) {
      const c = row.c, type = rule.type as OppType;
      const inst = row.ent?.id, at = inst ? { ent: inst } : {};   // rule PE-07: the key of a scoped rule has the instance as its third part
      if (d.OPPS.some((o) => o.cid === c.id && o.type === type && ['new', 'in_progress'].includes(o.status))) { r.skippedActive++; skippedActive.push({ rule: rule.id, cid: c.id, type, ...at }); continue; }   // RN-03
      const fz = frozenOn(inp.freeze, c.id, type, date); if (fz) { r.skippedCooldown++; skippedCooldown.push({ rule: rule.id, cid: c.id, type, ...at, frozen: { key: fz.key, until: fz.until } }); continue; }   // FZ-05: the freeze of the last outcome; it counts with the cooldown
      if (inp.signals.some((s) => s.rule === rule.id && s.cid === c.id && (s.ent ?? '') === (inst ?? '') && dayN(date) - dayN(s.date) < cool)) { r.skippedCooldown++; skippedCooldown.push({ rule: rule.id, cid: c.id, type, ...at }); continue; }
      const k = c.id + '|' + type, x = cands.get(k) ?? { c, type, F: row.F, sigs: [], ex: [] };
      x.sigs.push({ rule, F: row.F, ...(row.ent ? { ent: row.ent } : {}) }); cands.set(k, x);
    }
  }

  // the events of the source systems (rules XS-01 to XS-07): mapped, fresh, known, not repeated, not active, not in cooldown; the ones left join the candidates of the rules
  const prio: readonly XsOrigin[] = inp.ext?.prio ?? ['rule', 'external'], xsum = extPass(inp, d, cfg, date, cands, impact);

  // drafts, scored and ordered: highest score first, then customer id (RN-04)
  const score = inp.score ?? ((o: Opportunity) => runDefaultScore(o));
  const sgOf = (x: Cand): Sg[] => [
    ...x.sigs.map((s): Sg => ({ id: s.rule.id, ver: s.rule.ver, sev: s.rule.sev as Priority, name: s.rule.name, why: s.rule.why, origin: 'rule', rule: s.rule, F: s.F, ...(s.ent ? { ent: s.ent } : {}) })),
    ...x.ex.map(({ ev, m }): Sg => ({ id: m.key, ver: m.ver, sev: m.sev, name: xsLabel(m), why: ev.summary, origin: 'external', F: {}, ev, m })),
  ].sort((a, b) => xsRank(prio, a.origin) - xsRank(prio, b.origin));   // XS-05: by source priority; the order inside a source is kept
  const drafts = [...cands.values()].map((x) => {
    const pri = sgOf(x).reduce<Priority>((p, s) => ((RANK[s.sev] ?? 0) > (RANK[p] ?? 0) ? s.sev : p), 'low');
    const o = draftOpp(x.c, x.type, x.F, pri, d, date); o.score = Math.max(1, Math.min(99, Math.round(score(o, x.c)))); return { x, o };
  }).sort((a, b) => (b.o.score - a.o.score) || (a.x.c.id < b.x.c.id ? -1 : a.x.c.id > b.x.c.id ? 1 : a.x.type < b.x.type ? -1 : 1));

  // what the RM and each rule already received on this date (a run completed after a confirmation)
  const byRm = new Map<string, number>(), byRuleRm = new Map<string, number>();
  d.OPPS.filter((o) => o.src && o.src.date === date).forEach((o) => { byRm.set(o.rm, (byRm.get(o.rm) ?? 0) + 1); new Set((o.src as OppSource).signals.map((s) => s.rule)).forEach((r) => byRuleRm.set(r + '|' + o.rm, (byRuleRm.get(r + '|' + o.rm) ?? 0) + 1)); });   // rule PE-06: an opportunity counts once for a rule, whatever its number of instances
  const ruleCap = (r: SrRule): number => posNum(r.g?.cap) ?? cfg.cap;
  const signals: RunSignal[] = [], opportunities: Opportunity[] = [], deferred: RunDeferred[] = [];
  let next = d.OPPS.reduce((m, o) => Math.max(m, oppNo(o.id)), 0);
  for (const { x, o } of drafts) {
    const L = sgOf(x), capOf = (g: Sg): number => (g.rule ? ruleCap(g.rule) : cfg.cap);
    const full = (byRm.get(o.rm) ?? 0) >= cfg.cap || L.some((g) => (byRuleRm.get(g.id + '|' + o.rm) ?? 0) >= capOf(g));   // (the rules of L are counted once each below)
    if (full) {   // deferred to the next run, never dropped (an external event that is deferred is not consumed: it comes again)
      deferred.push({ cid: x.c.id, type: x.type, rm: o.rm, score: o.score, rules: [...new Set(L.map((g) => g.id))] }); L.forEach((g) => { const rr = resOf.get(g.id); if (rr && g.rule) rr.deferred++; }); if (xsum) xsum.deferred += x.ex.length; continue;
    }
    byRm.set(o.rm, (byRm.get(o.rm) ?? 0) + 1); new Set(L.map((g) => g.id)).forEach((id) => byRuleRm.set(id + '|' + o.rm, (byRuleRm.get(id + '|' + o.rm) ?? 0) + 1));
    next += 1; o.id = 'OPP-' + String(next).padStart(4, '0');
    const refs: OppSignalRef[] = L.map((g) => {
      if (!g.rule) {   // XS-03: an external signal names its source, reference and event code
        const ev = g.ev as ExtEvent, m = g.m as ExtMapping;
        return { id: 'SIG-' + date + '-' + m.key + '-' + x.c.id + '-' + ev.ref, rule: m.key, ver: m.ver, sev: m.sev, name: g.name, why: g.why, origin: 'external', source: ev.source, ref: ev.ref, code: ev.code, sigType: m.sigType };
      }
      const s = g as Sg & { rule: SrRule };
      const ref: OppSignalRef = { id: 'SIG-' + date + '-' + s.rule.id + '-' + x.c.id + (s.ent ? '-' + s.ent.id : ''), rule: s.rule.id, ver: s.rule.ver, sev: s.rule.sev as Priority, name: s.rule.name, why: s.rule.why };
      if (s.rule.rc && inp.catalog) { const K = rcLive(s.rule.rc.items, inp.catalog); K.skipped.forEach((k) => { if (!rcSkipped.some((z) => z.rule === s.rule.id && z.item === k.id)) rcSkipped.push({ rule: s.rule.id, item: k.id, code: k.code }); }); if (K.keep.length) ref.rc = rcClone({ items: K.keep }).items; }
      if (s.ent) ref.ent = JSON.parse(JSON.stringify(s.ent));   // rule PE-08
      return ref;
    });
    const F: Record<string, string | number | boolean | null> = {}; L.forEach((g) => { if (g.rule) Object.assign(F, factsOf(g.rule, g.F)); });
    L.forEach((g) => { const fk = g.ev ? xsFactKey(x.type) : null; if (g.ev && fk && g.ev.n !== undefined && F[fk] == null) F[fk] = g.ev.n; });   // an event brings the number its source reports when no rule gave that fact
    const fk0 = xsFactKey(x.type), nn = !!fk0 && x.sigs.length > 0 && x.F[fk0] == null && F[fk0] == null;   // rule DQ-08: made by a rule, and the customer has no number of its type (b is then a placeholder 0)
    o.src = { run: rid, date, signals: refs, F, ...(nn ? { nn: true as const } : {}) };
    opportunities.push(o);
    L.forEach((g, i) => {
      const ref = refs[i] as OppSignalRef;
      signals.push({ id: ref.id, rule: g.id, ver: g.ver, run: rid, cid: x.c.id, type: x.type, sev: g.sev, date, opp: o.id, ...(g.ent ? { ent: g.ent.id } : {}), ...(g.ev ? { origin: 'external' as const, source: g.ev.source, ref: g.ev.ref } : {}) });
      const rr = resOf.get(g.id); if (rr && g.rule) rr.created++;
    });
    if (xsum) { xsum.processed += x.ex.length; if (x.sigs.length) xsum.merged += x.ex.length; x.ex.forEach(({ ev }) => xsum.consumed.push({ id: ev.id, why: 'created' })); }
  }
  const totals: RunTotals = runTotals(res, opportunities.length);
  return { signals, opportunities, deferred, notEvaluable, skippedCooldown, skippedActive, held, runSummary: { run: rid, date, rules: res, totals }, rcSkipped, ...(d.INT ? { int: { at: date, sources: intRows(d.INT, date), impact } } : {}), ...(xsum ? { ext: xsum } : {}) };
}

/** The totals of a list of rule results (also used when a confirmed rule completes a held run). */
export function runTotals(rules: readonly RunRuleRes[], opportunities: number): RunTotals {
  const sum = (f: (r: RunRuleRes) => number): number => rules.reduce((n, r) => n + f(r), 0);
  return { rules: rules.length, evaluated: sum((r) => r.evaluated), hits: sum((r) => r.hits), created: sum((r) => r.created), opportunities, skippedActive: sum((r) => r.skippedActive), skippedCooldown: sum((r) => r.skippedCooldown), deferred: sum((r) => r.deferred), notEvaluable: sum((r) => r.stale + r.missing + (r.badOp ?? 0)), held: rules.filter((r) => r.held).length };
}

/** The daily run for one business date (see the header). */
export function runDaily(inp: RunInput): RunOut {
  const prev = TODAY; setToday(inp.date);
  try { return compute(inp); } finally { setToday(prev); }
}
