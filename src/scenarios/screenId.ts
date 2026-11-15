// Prototype screenId(): which screen's scenarios the QA panel lists. Pure; the caller passes what the prototype read from globals.
export const RL_PAGES: readonly string[] = ['scoring', 'catalog', 'detection', 'logpolicy'];
/** Drawers the prototype maps to their own screen (an open drawer wins over the route). */
const DRAWER_SCREEN: Readonly<Record<string, string>> = { exp: 'export', aud: 'audience-builder', brief: 'engagement-brief', req: 'engagement-request', take: 'take-action', outcome: 'activity-outcome' };

/** `hint` is a screen the page asks for on a route it shares with others (the Monitoring tab of Signal rules, rule RN-14). */
export interface ScreenCtx { signedIn: boolean; route: string; arg: string; sub: string; drawerId: string | null; hint?: string | null }

export function screenIdOf(c: ScreenCtx): string | null {
  if (!c.signedIn) return 'login';
  if (c.drawerId && DRAWER_SCREEN[c.drawerId]) return DRAWER_SCREEN[c.drawerId]!;
  const { route: r, arg: a } = c;
  if (c.hint && r === 'rules' && !a) return c.hint;
  switch (r) {
    case 'home': return 'home';
    case 'opportunities': return a ? 'opportunity-detail' : 'opportunity-list';
    case 'customers': return a ? 'customer-360' : 'customer-list';
    case 'analytics': case 'activities': case 'users': case 'integration': case 'marketing': case 'reports': case 'design': case 'audit': case 'mylog': return r;
    case 'administration': case 'branding': return 'administration';
    case 'rules': return !a || a === 'new' ? (a === 'new' ? 'signal-rule' : 'rules') : c.sub === 'edit' ? 'signal-rule' : 'signal-rule-detail';
    default: return RL_PAGES.includes(r) ? r : null;
  }
}
