// Harness of the Signal-rules stress test: turns a scenario case into synthetic demo data, runs the REAL evaluator (`srEval`) and reports what it did. No evaluation logic of its own:
// the only logic here is building the data, picking the leaves the schema can hold, and reading the result. The date is the demo TODAY (2026-10-03); no clock is read.
import { dAdd } from '../../../../src/domain/data/dates';
import type { Customer, Opportunity, Transaction } from '../../../../src/domain/data/types';
import { srDerive, srEval, srFacts, type SrData, type SrGroup, type SrLeaf, type SrRule } from '../../../../src/domain/rules';
import { evalExpr, expected, type Case, type Out, type Scenario } from '../../../fixtures/stress/scenarios';

export const GUARD = { cool: 30, stale: 2, cap: 10 };
/** The leaves the schema can hold for this scenario, in order, with the condition each one stands for. Deterministic ids (c<n*100+i>, g<n*100>) so the exported JSON is stable. */
export function buildTree(s: Scenario): { tree: SrGroup; ids: string[] } | null {
  const n = Number(s.id.slice(3)), cs = s.conds.filter((c) => c.leaf);
  if (!cs.length) return null;
  const kids: SrLeaf[] = cs.map((c, i) => ({ t: 'c', id: 'c' + (n * 100 + i + 1), f: (c.leaf as { f: string }).f, op: (c.leaf as { op: string }).op, v: String((c.leaf as { v: string }).v), v2: String((c.leaf as { v2?: string }).v2 ?? '') }));
  return { tree: { t: 'g', id: 'g' + n * 100, op: 'and', kids }, ids: cs.map((c) => c.id) };
}
export interface Trace {
  rule: boolean; exp: Out; act: Out | 'blocked'; ok: boolean | null; row?: string; facts?: Record<string, unknown>; leaves: { cond: string; text: string; st: string; truth: boolean | null }[];
  ignored: string[]; suppressed: string; evalError: string; featOk: boolean | null;
}
function dataOf(c: Case): SrData {
  const f = c.feed!, id = 'CUS-S001', rm = 'RM Stress';
  const cus: Customer = { id, name: 'Stress Customer', seg: 'Affluent', risk: f.risk, aum: f.aum, ten: 5, rm, last: dAdd(-10), st: 'new', age: 40, status: 'active', since: dAdd(-1000) };
  const mk = (i: number, t: string, a: number, b: number, created: number): Opportunity => ({ id: 'OPP-S' + (100 + i), cid: id, type: t as Opportunity['type'], pri: 'medium', score: 50, status: 'completed', created: dAdd(created), expiry: dAdd(created + 30), due: dAdd(created + 10), product: 'Fixed Income', a, b, ch: 'phone', rm });
  const opps = [mk(0, f.opp?.type ?? 'campaign', f.opp?.a ?? 0, f.opp?.b ?? 0, -200), ...(f.prior ?? []).map((p, i) => mk(i + 1, p.type, 0, 0, -p.createdAgo))];
  const txn: Transaction[] = (f.txns ?? []).map((t, i) => ({ id: 'TRX-S' + i, cid: id, type: t.type, product: 'Cash', amt: t.amt, date: dAdd(-t.ago), cur: 'IDR', cat: 'cat.cash', st: 'settled' }));
  return { CUS: [cus], OPPS: opps, TXN: txn };
}
export function runCase(s: Scenario, c: Case): Trace {
  const exp = expected(s, c), b = buildTree(s);
  // ignored = conditions the rule could not hold that DECIDE this case (flipping the condition changes the business result), whatever their polarity (NOT included)
  const dec = (id: string): boolean => evalExpr(s.expr, { ...c.truth, [id]: true }) !== evalExpr(s.expr, { ...c.truth, [id]: false });
  const base = { exp, ignored: s.conds.filter((k) => !k.leaf && dec(k.id)).map((k) => k.id) };
  if (!b || !c.feed) return { rule: false, act: 'blocked', ok: null, leaves: [], suppressed: '', evalError: '', featOk: null, ...base };
  const d = dataOf(c), R = { type: s.type, miss: 'ne', g: GUARD, tree: b.tree };
  try {
    const ev = srEval(R as never, d, c.feed.preset ? { preset: c.feed.preset } : {}), row = ev.all[0]!, F = srFacts(d.CUS[0]!, d);
    const sup = row.st === 'match' ? [row.ex ? 'active' : '', row.cool ? 'cooldown' : '', row.def ? 'deferred' : ''].filter(Boolean).join('+') : '';
    const act: Out = row.st === 'ne' ? 'ne' : row.st === 'nomatch' ? 'nosignal' : sup ? 'nosignal' : 'signal';
    const kids = row.res?.kids ?? [], lf = b.tree.kids as SrLeaf[];
    const leaves = b.ids.map((id, i) => ({ cond: id, text: `${lf[i]!.f} ${lf[i]!.op} ${lf[i]!.v}${lf[i]!.v2 ? '–' + lf[i]!.v2 : ''}`, st: kids[i]?.st ?? (row.st === 'ne' ? 'not-evaluated:' + row.why : '?'), truth: c.truth[id] ?? null }));
    const want = c.feed.expectFacts, featOk = want ? Object.entries(want).every(([k, v]) => (F[k] ?? null) === v || (typeof v === 'number' && typeof F[k] === 'number' && Math.abs((F[k] as number) - v) < 1e-9)) : null;
    return { rule: true, act, ok: act === exp, row: row.st, facts: F, leaves, suppressed: sup, evalError: '', featOk, ...base };
  } catch (e) { return { rule: true, act: 'blocked', ok: false, leaves: [], suppressed: '', evalError: String(e), featOk: null, ...base }; }
}
export const verdict = (t: Trace): 'Lulus' | 'Gagal' | 'Terblokir' => (t.act === 'blocked' && !t.evalError ? 'Terblokir' : t.ok ? 'Lulus' : 'Gagal');

/** The exported configuration of a scenario: a draft rule in the stored rule shape, marked stress-test. A scenario with no representable condition exports an empty draft, marked blocked. */
export function ruleDoc(s: Scenario, today: string): SrRule {
  const b = buildTree(s), n = Number(s.id.slice(3)), blocked = !b;
  const tree: SrGroup = b ? b.tree : { t: 'g', id: 'g' + n * 100, op: 'and', kids: [] };
  const rep = s.conds.filter((c) => c.leaf).map((c) => c.id), non = s.conds.filter((c) => !c.leaf).map((c) => c.id);
  const r = {
    id: 'STRESS-' + s.id.replace('-', ''), name: `[stress-test] ${s.id} ${s.title}`.slice(0, 80), type: s.type, kind: 'signal', status: 'draft', ver: 0, owner: 'Stress test', ownerRole: 'adm', created: today, updated: today,
    tree, sev: s.sev, why: '', from: '', to: '', g: { ...GUARD }, w: null, recs: null, miss: 'ne', obj: s.obj, tags: blocked ? ['stress-test', 'blocked'] : ['stress-test'], review: '',
    note: `Stress test ${s.id}: ${s.logic}. ${blocked ? 'No condition can be represented; empty draft.' : `Only a necessary-condition pre-filter: represented ${rep.join(', ')}; NOT represented ${non.join(', ')}. It over-matches by design.`}`,
    rej: '', hist: [], ev: [], rev: null, conds: [], mode: 'all' as const,
    stress: { scenario: s.id, logic: s.logic, represented: rep, notRepresented: non, blocked, outOfScope: !!s.oos },
  };
  srDerive(r as never);
  return r as unknown as SrRule;
}

/** The appendix of the report (docs/signal-rules-stress-cases.md): every condition and every case with expected, actual and the trace the evaluator really gave. Generated; do not edit by hand. */
export function renderCases(S: readonly Scenario[]): string {
  const esc = (x: string): string => x.replace(/\|/g, '\\|');
  const out: string[] = ['# Signal rules stress test: conditions and cases', '', 'Generated by `STRESS_WRITE=1 npx vitest run tests/unit/rules/stress` from `tests/fixtures/stress/scenarios.ts`. Do not edit by hand.', '',
    'Reading guide: **Expected** comes from the truth vector of the case (fixed before the run) and the formula alone. **Actual** is what the real evaluator (`srEval`) returned for the closest rule. `signal` = a match that would create a signal; `nosignal` = no match, or a match suppressed by an active opportunity / cooldown / RM cap; `ne` = not evaluated (cannot be evaluated); `blocked` = no rule can be built, so the evaluator was not run. **Ignored (deciding)** = conditions the schema could not hold whose truth decides the business result of the case. Window, count, baseline and threshold: the evaluator reports none of these (it has none); the thresholds in the rule are the constants shown.', ''];
  S.forEach((s) => {
    const b = buildTree(s);
    out.push(`## ${s.id} ${s.title}${s.oos ? ' (di luar cakupan produk)' : ''}`, '', `Logic: \`${s.logic}\` · rule type used: ${s.type} · closest rule: ${b ? 'AND of ' + b.ids.join(', ') + ' (necessary-condition pre-filter)' : 'none (no condition can be represented)'}`, '',
      '| Cond | Business condition | Representable | Gap | Note |', '|---|---|---|---|---|');
    s.conds.forEach((c) => out.push(`| ${c.id} | ${esc(c.text)} | ${c.repr === 'none' ? 'Tidak' : c.repr === 'full' ? 'Ya' : 'Sebagian: `' + c.leaf!.f + ' ' + c.leaf!.op + ' ' + c.leaf!.v + (c.leaf!.v2 ? '–' + c.leaf!.v2 : '') + '`'} | ${c.gaps.join(', ')} | ${esc(c.note)} |`));
    out.push('', '| Case | Kind | Case description | Truth | Expected | Actual | Result | Conditions evaluated by the engine | Final logic | Ignored (deciding) |', '|---|---|---|---|---|---|---|---|---|---|');
    s.cases.forEach((c) => {
      const t = runCase(s, c), tv = s.conds.map((k) => `${k.id}=${c.truth[k.id] === null ? '?' : c.truth[k.id] ? 'T' : 'F'}`).join(' ');
      const lv = t.leaves.length ? t.leaves.map((l) => `${l.cond}: ${l.text} → ${l.st}`).join('; ') : '—';
      const fin = !t.rule ? 'no rule' : `${t.row}${t.suppressed ? ' (suppressed: ' + t.suppressed + ')' : ''}`;
      out.push(`| ${c.id} | ${c.kind} | ${esc(c.label)} | ${tv} | ${t.exp} | ${t.act} | **${verdict(t)}** | ${esc(lv)} | ${fin} | ${t.ignored.join(', ') || '—'} |`);
    });
    out.push('');
  });
  return out.join('\n');
}
