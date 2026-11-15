/* Profile drawer statistics (prototype profStats). The prototype computes every value from its live data; here the caller passes that data in
   (`ProfCtx`), so nothing is read from storage in the domain. A value whose source is not available is null and renders as "—" (the prototype
   also shows "—" when a stat cannot be computed). Definitions are the app's own: scope = inScope, active = isActive, due = isDueNow (the same as the
   menu badge navCount), overdue = aStatus, rules = srSeedView. */
import { aStatus } from '../../domain/activities/list.ts';
import type { Activity, Customer, Opportunity } from '../../domain/data/types.ts';
import { isActive, isDueNow } from '../../domain/data/derive.ts';
import type { MktStore } from '../../domain/marketing/seed.ts';
import { inScope, teamMembers } from '../../domain/roles/access.ts';
import { DEMO_USERS, ROLE_KEYS, type RoleKey } from '../../domain/roles/roles.ts';
import { srSeedView, type SrListCtx } from '../../domain/rules/list.ts';

export const PROF_STAT_KEYS: Readonly<Record<RoleKey, readonly string[]>> = {
  rm: ['cust', 'opp', 'due'], sup: ['team', 'opp', 'over'], mkt: ['seg', 'brief', 'req'], adm: ['users', 'roles', 'rules'],
};

export interface ProfCtx {
  role: RoleKey; sessName: string | null;
  /** scenario flag "no team" (teamMembers is empty) */
  noteam?: boolean;
  opps?: readonly Opportunity[]; custs?: readonly Customer[]; acts?: readonly Activity[];
  mkt?: Pick<MktStore, 'segs' | 'briefs' | 'reqs'>;
  /** the rules context of the signed-in user (RulesApi.ctx()) */
  rules?: SrListCtx;
  /** activity log entries, seed + written (LogApi.all) */
  log?: readonly { cat: string }[];
}

export function profStats(c: ProfCtx): [string, number | null][] {
  const { role, sessName } = c, inS = (rm: string) => inScope(role, rm, sessName, { noteam: c.noteam });
  const live = (): readonly { status: string }[] | null => (c.rules ? srSeedView(c.rules.rules, c.rules.fx) : null);
  const V: Record<string, () => number | null> = {
    cust: () => (c.custs ? c.custs.filter((x) => inS(x.rm)).length : null),
    opp: () => (c.opps ? c.opps.filter((o) => inS(o.rm) && isActive(o)).length : null),
    due: () => (c.acts ? c.acts.filter((a) => inS(a.rm) && isDueNow(a)).length : null),
    team: () => teamMembers({ noteam: c.noteam }, c.sessName).length,
    over: () => (c.acts ? c.acts.filter((a) => inS(a.rm) && aStatus(a) === 'overdue').length : null),
    seg: () => (c.mkt ? c.mkt.segs.length : null),
    brief: () => (c.mkt ? c.mkt.briefs.length : null),
    req: () => (c.mkt ? c.mkt.reqs.filter((r) => r.status === 'submitted').length : null),
    users: () => DEMO_USERS.length,
    roles: () => ROLE_KEYS.length,
    rules: () => { const v = live(); return v ? v.filter((r) => r.status === 'active').length : null; },
  };
  return PROF_STAT_KEYS[role].map((k): [string, number | null] => { try { return [k, V[k]!()]; } catch { return [k, null]; } });
}
