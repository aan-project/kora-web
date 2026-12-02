/* Navigation model (prototype: navFor, navGroups, ROLEGO, mobileNav item list, navCount). Pure: labels are i18n KEYS, not text. */
import { NAVDEF, NAVGRP, ROLES, type RoleKey } from './roles.ts';
import { inScope, roleHas } from './access.ts';
import { INT_PAGES, INT_PAGE_PERM, isIntPage } from '../integration/pages.ts';
import { aStatus } from '../data/derive.ts';
import type { Activity, Opportunity } from '../data/types.ts';
import { srActionCount } from '../rules/list.ts';
import type { SrRule } from '../rules/model.ts';

/** Items awaiting action per menu (prototype navCount): new opportunities and the activities that are not done (open, follow-up and overdue: the card My Tasks of the Activities page, AS-02), within the role's scope. */
export function navCount(k: string, role: RoleKey, sessName: string | null, opps: readonly Opportunity[], acts: readonly Activity[], rules: readonly SrRule[] = []): number {
  if (k === 'opportunities') return opps.filter((o) => inScope(role, o.rm, sessName) && o.status === 'new').length;
  if (k === 'activities') return acts.filter((a) => inScope(role, a.rm, sessName) && aStatus(a) !== 'done').length;
  if (k === 'rules') return srActionCount(rules, role, sessName ?? '');   // rule AC-03: Signal rules that wait for the person
  return 0;
}

export const RL_PAGES: readonly string[] = ['scoring', 'catalog', 'detection', 'quiet', 'logpolicy'];
export const ROLEGO: Readonly<Record<string, string>> = { rm: '#/opportunities', sup: '#/analytics', mgt: '#/analytics', adm: '#/branding', gen: '#/home' };

export interface NavItem { k: string; icon?: string; labelKey: string; href?: string; kids?: NavItem[] }
export interface NavGroup { key: string; labelKey: string; items: NavItem[] }

/** Branding & Customization, Design System and Help Center are not in the sidebar: they are in the menu of the user (rule NV-13, owner decision 2026-11-11), under a divider. The role still opens them (ROLES[role].nav is the access list). */
export const PROFILE_NAV: readonly string[] = ['branding', 'design', 'help'];
/** The entries of the sidebar and of the bottom bar. */
export const navFor = (role: RoleKey): [string, string][] => ROLES[role].nav.filter((k) => !PROFILE_NAV.includes(k)).map((k) => [k, NAVDEF[k] as string]);
/** The entries of the menu of the user that the role may open, in order: [key, icon, i18n key of the label, route]. */
export const profileNav = (role: RoleKey): [string, string, string, string][] => PROFILE_NAV.filter((k) => ROLES[role].nav.includes(k)).map((k) => [k, NAVDEF[k] as string, 'nav.' + k, '#/' + k]);

/** The text key of a menu item for a role (rule AS-04): the menu Activities is My Tasks, and Team Tasks for a role that looks at its team (the Branch Manager). */
export const navKey = (k: string, role?: string): string => (k === 'activities' && role && role in ROLES && ROLES[role as RoleKey].scope === 'team' ? 'nav.activitiesTeam' : 'nav.' + k);
export function navGroups(role: RoleKey): NavGroup[] {
  const G: NavGroup[] = [];
  const N = navFor(role);
  const hasA = N.some(([k]) => k === 'audit');
  const grpOf = (k: string) => (k === 'rules' ? (role === 'adm' ? 'admin' : 'work') : NAVGRP[k] || '');
  const bucket = (g: string): NavGroup => {
    let L = G[G.length - 1];
    if (!L || L.key !== g) G.push((L = { key: g, labelKey: g ? 'ng.' + g : '', items: [] }));
    return L;
  };
  for (const [k, icon] of N) {
    if (k === 'audit' || (role === 'adm' && RL_PAGES.includes(k))) continue;   // rule PD-01: an Administrator has the Rules pages under Rules; Products & rates is its own item for every other role
    if (k === 'rules' && role === 'adm') {
      bucket(grpOf(k)).items.push({
        k: 'rules-g', icon, labelKey: 'nav.rules',
        kids: [{ k: 'rules', labelKey: 'nav.rulesL', href: '#/rules' }, ...RL_PAGES.map((p) => ({ k: p, labelKey: 'nav.' + p, href: '#/' + p }))],
      });
      continue;
    }
    if (k === 'integration') {
      bucket(grpOf(k)).items.push({
        k: 'integration-g', icon, labelKey: 'nav.integration',
        kids: INT_PAGES.filter((p) => !INT_PAGE_PERM[p] || roleHas(role, INT_PAGE_PERM[p])).map((p) => ({ k: 'integration/' + p, labelKey: 'nav.int.' + p, href: '#/integration/' + p })),
      });
      continue;
    }
    if (k === 'users' && hasA) {
      bucket(grpOf(k)).items.push({ k: 'users-g', icon, labelKey: 'nav.users', kids: [{ k: 'users', labelKey: 'nav.usersL', href: '#/users' }, { k: 'audit', labelKey: 'nav.audit', href: '#/audit' }] });
      continue;
    }
    bucket(grpOf(k)).items.push({ k, icon, labelKey: k === 'rules' ? 'nav.rulesL' : navKey(k, role), href: '#/' + k });
  }
  return G;
}

/** The menu entry that is current: a Data & Integration page is its own entry (`integration/<page>`), every other route is its route key. */
export const navCur = (route: string, arg?: string): string => (route === 'integration' ? 'integration/' + (isIntPage(arg) ? arg : INT_PAGES[0]) : route);
export const navHas = (it: NavItem, cur: string): boolean => it.k === cur || (it.kids ?? []).some((c) => navHas(c, cur));
/** Mobile bottom bar: first 4 + "More" when there are more than 5 entries, else all (prototype mobileNav). */
export function mobileSplit(role: RoleKey): { top: [string, string][]; more: [string, string][] } {
  const N = navFor(role);
  return N.length > 5 ? { top: N.slice(0, 4), more: N.slice(4) } : { top: N, more: [] };
}
