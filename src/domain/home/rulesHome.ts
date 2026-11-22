// The Signal rules & data card of every Home (rule HM-03, owner decision 2026-11-03): what the rules, the daily run and the source systems mean for the signed-in person today.
// Pure: it reads the rules, the demo records, the state of the daily run and the state of the sources it is given; the card (features/home/HomeRulesCard.tsx) words it.
import { srSubstitute } from '../rules/sub.ts';
import type { SeedData } from '../data/types.ts';
import { intRows, type IntState } from '../integration/status.ts';
import { srEval, type SrRule } from '../rules';
import type { RunState } from '../rules/runStore.ts';
import { inScope, roleHas } from '../roles/access.ts';
import { ROLES, type RoleKey } from '../roles/roles.ts';

/** A live rule with the customers it matches today in the person's scope; `open` of them already have an active opportunity of its type. */
export interface HomeRuleLive { id: string; name: string; n: number; open: number }
/** A rule (or an open revision) of the person that is not live: a draft, a proposal waiting for a decision, or a rejected proposal to revise. */
export interface HomeRuleOwn { id: string; name: string; st: 'draft' | 'proposed' | 'approved' | 'rejected' }
export interface HomeRulesView {
  live: HomeRuleLive[]; liveN: number;
  own: HomeRuleOwn[];
  /** what waits for this role (rule RL-02): a Branch Manager (`sig.approve`) decides on the proposals of others (rules and revisions with status proposed), an Administrator publishes what was approved; null for any other role */
  decide: { kind: 'approve' | 'publish'; ids: string[] } | null;
  /** the last daily run of the demo; null for a role that does not run it */
  run: { st: 'none' | 'done' | 'held'; date: string; created: number; held: string[] } | null;
  /** the source systems; null for a role that does not manage them */
  src: { conn: number; total: number; notFresh: number; age: number } | null;
}
const OWN_ORDER: Record<HomeRuleOwn['st'], number> = { rejected: 0, draft: 1, proposed: 2, approved: 3 };

export function homeRules(role: RoleKey, sessName: string | null, rules: readonly SrRule[], d: SeedData, run: RunState, int: IntState, today: string, max = 3): HomeRulesView {
  const data = { CUS: d.CUS, OPPS: d.OPPS, TXN: d.TXN, INT: int };
  const liveRules = srSubstitute(rules).filter((r) => r.status === 'active');
  const live = liveRules.map((r): HomeRuleLive => {
    const all = ROLES[role].scope === 'none', rows = srEval(r, data).rows.filter((x) => all || inScope(role, (x.c as { rm: string }).rm, sessName));   // a role without a data scope (the Administrator) sees every customer, as in the result (rule DT-13)
    return { id: r.id, name: r.name, n: rows.length, open: rows.filter((x) => !!x.ex).length };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || (a.id < b.id ? -1 : 1));
  const own: HomeRuleOwn[] = [];
  if (roleHas(role, 'sig.propose') && sessName) {
    for (const r of rules) {
      if (r.owner === sessName && (r.status === 'draft' || r.status === 'proposed' || r.status === 'approved' || r.status === 'rejected')) own.push({ id: r.id, name: r.name, st: r.status });
      const w = r.rev as { owner?: string; status?: string } | null;
      if (w && w.owner === sessName && (w.status === 'draft' || w.status === 'proposed' || w.status === 'approved' || w.status === 'rejected')) own.push({ id: r.id, name: r.name, st: w.status });
    }
    own.sort((a, b) => OWN_ORDER[a.st] - OWN_ORDER[b.st] || (a.id < b.id ? -1 : 1));
  }
  const pub = roleHas(role, 'sig.publish');
  const wk = (r: SrRule) => (r.rev as { status?: string; owner?: string; submitted?: { by?: string } } | null) ?? null, by = (x: { owner?: string; submitted?: { by?: string } }) => x.submitted?.by ?? x.owner ?? '';
  const decide = roleHas(role, 'sig.approve') ? { kind: 'approve' as const, ids: rules.filter((r) => (r.status === 'proposed' && by(r as never) !== sessName) || (wk(r)?.status === 'proposed' && by(wk(r) as never) !== sessName)).map((r) => r.id) }
    : pub ? { kind: 'publish' as const, ids: rules.filter((r) => r.status === 'approved' || wk(r)?.status === 'approved').map((r) => r.id) } : null;
  const last = run.runs[run.runs.length - 1];
  const runV = !pub ? null : !last ? { st: 'none' as const, date: run.today, created: 0, held: [] }
    : { st: last.held.length ? 'held' as const : 'done' as const, date: last.date, created: last.totals.created, held: last.held.map((id) => rules.find((r) => r.id === id)?.name ?? id) };
  const rows = intRows(int, today);
  const src = roleHas(role, 'adm.data') ? { conn: rows.filter((x) => x.conn === 'connected').length, total: rows.length, notFresh: rows.filter((x) => x.data !== 'fresh').length, age: Math.max(0, ...rows.map((x) => x.age)) } : null;
  return { live: live.slice(0, max), liveN: liveRules.length, own: own.slice(0, max), decide, run: runV, src };
}
