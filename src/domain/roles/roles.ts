/* Role, permission and scope model — ported from the prototype (the first prototype, ROLES/ACTION_PERMS/PERM_OF/SR_PERM).
   Prototype demonstration only: NOT production authorization.
   Data below is generated from baseline/golden/permissions.json (perms in golden order; membership is what matters);
   `icon` is not in the golden and is copied from the prototype source. */
export type RoleKey = 'rm' | 'sup' | 'adm';   // Marketing ('mkt') was removed on 2026-11-20 (keputusan owner; register RL-01)
//   // Approver ('apr') and Auditor ('aud') were removed on 2026-10-30 (keputusan owner; register RL-01); their rights went to Admin
export type RecordScope = 'own' | 'team' | 'all' | 'none';
export interface RoleDef { icon: string; nav: readonly string[]; scope: RecordScope; an: 'own' | 'team' | 'all'; perms: readonly string[] }

export const ROLE_KEYS: readonly RoleKey[] = ['rm', 'sup', 'adm'];
/** Roles that no longer exist but are written in old entries (the seed of the event log and of the rule history): such an entry keeps its role label (`role.<key>.name`); nobody can sign in as these (RL-01). */
export const LEGACY_ROLE_KEYS: readonly string[] = ['apr', 'aud', 'mkt'];

// permission lists keep the prototype's runtime order (the Users permission matrix and role table show them in that order)
export const ROLES: Readonly<Record<RoleKey, RoleDef>> = {
  rm: { icon: 'person_outline', nav: ['home', 'activities', 'opportunities', 'customers', 'catalog', 'rules', 'analytics', 'reports', 'help'],   // SB-16 (2026-12-02): My Tasks first, then the pipeline, the customers, the rates and the Signal rules
     scope: 'own', an: 'own',
    perms: ['opp.view', 'opp.take', 'opp.dismiss', 'cust.view', 'cust.source', 'act.view', 'act.complete', 'act.manage', 'an.view', 'rx.view', 'rx.select', 'rep.view', 'export', 'sig.view', 'sig.propose', 'log.view.own'] },
  // RL-10 (2026-12-08): the Branch Manager does not work tasks: no 'opp.take', no 'act.manage'
  sup: { icon: 'supervisor_account', nav: ['home', 'activities', 'opportunities', 'customers', 'catalog', 'rules', 'analytics', 'reports', 'help'], scope: 'team', an: 'team',
    perms: ['opp.view', 'opp.assign', 'opp.dismiss', 'cust.view', 'act.view', 'an.view', 'an.team', 'rx.view', 'cust.source', 'rep.view', 'export', 'sig.view', 'sig.propose', 'sig.approve', 'log.view.own', 'log.view.team', 'log.view.branch'] },
  adm: { icon: 'admin_panel_settings', nav: ['home', 'rules', 'integration', 'users', 'issues', 'branding', 'design', 'analytics', 'reports', 'audit', 'scoring', 'catalog', 'detection', 'quiet', 'logpolicy', 'help'], scope: 'none', an: 'all',
    perms: ['adm.users', 'adm.brand', 'adm.data', 'adm.rules', 'an.view', 'rep.view', 'export', 'sig.view', 'sig.propose', 'adm.signals', 'sig.publish', 'log.view.own', 'log.view.all', 'log.export'] },
};

export const ACTION_PERMS: readonly string[] = ['opp.take', 'opp.assign', 'opp.dismiss', 'act.complete', 'act.manage', 'adm.brand', 'adm.users', 'rx.select', 'adm.rules', 'sig.propose', 'adm.signals', 'log.export', 'sig.publish', 'sig.approve'];

export const PERM_OF: Readonly<Record<string, string>> = { assign: 'opp.assign', complete: 'act.complete', dismiss: 'opp.dismiss', export: 'export', reschedule: 'act.manage', take: 'opp.take' };   // the actions of Marketing (segments, briefs, requests) were removed on 2026-11-20
export const SR_PERM: Readonly<Record<string, string>> = { srActivate: 'sig.publish', srArchive: 'sig.publish', srDelete: 'sig.propose', srDiscard: 'sig.propose', srDup: 'sig.propose', srEdit: 'sig.propose', srPause: 'sig.publish', srPropose: 'sig.propose', srPublish: 'sig.publish', srResume: 'sig.publish', srReject: 'sig.approve', srSub: 'sig.approve', srApprove: 'sig.approve', srWithdraw: 'sig.propose' };
export const NAVDEF: Readonly<Record<string, string>> = { activities: 'task_alt', analytics: 'insights', audit: 'history', branding: 'palette', catalog: 'inventory_2', customers: 'groups', design: 'auto_stories', detection: 'radar', help: 'help_outline', home: 'home', integration: 'hub', issues: 'report', logpolicy: 'fact_check', quiet: 'snooze', marketing: 'workspaces', mylog: 'history', opportunities: 'lightbulb', reports: 'summarize', rules: 'rule', scoring: 'tune', users: 'manage_accounts' };
export const NAVGRP: Readonly<Record<string, string>> = { activities: 'work', analytics: 'insight', branding: 'look', customers: 'work', design: 'look', help: '', home: '', integration: 'admin', issues: 'admin', opportunities: 'work', reports: 'insight', rules: 'work', catalog: 'work', users: 'admin' };

export const TEAM = { id: 'TEAM-JKT-01', lead: 'Yohanes Setiawan', members: ['Andi Wijaya', 'Rizky Pratama', 'Maya Putri', 'Dewi Lestari'] } as const;

export const isRoleKey = (v: unknown): v is RoleKey => typeof v === 'string' && (ROLE_KEYS as readonly string[]).includes(v);

/** Demo directory (prototype DEMO_USERS: name, role, team id). Status ('active'/'inactive') is added by the Users page later. */
export const DEMO_USERS: readonly (readonly [string, RoleKey, string])[] = [
  ['Andi Wijaya', 'rm', TEAM.id], ['Rizky Pratama', 'rm', TEAM.id], ['Maya Putri', 'rm', TEAM.id], ['Dewi Lestari', 'rm', TEAM.id],
  ['Yohanes Setiawan', 'sup', TEAM.id], ['Fikri Ramadhan', 'adm', ''],
];
