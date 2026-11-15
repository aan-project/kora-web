// Route resolution ported from the first prototype: route(), routeArg(), srSub() and the redirect rules at the top of render().
// Pure: no React, no DOM, no storage. Role/permission checks (pageAllowed) are NOT here; they belong to M2.

/** The 18 route keys of the prototype (ROUTES = Object.keys(NAVDEF)), in the golden order. */
export const ROUTES = ['home', 'opportunities', 'customers', 'activities', 'analytics', 'users', 'branding', 'integration', 'rules', 'marketing', 'reports', 'design', 'audit', 'mylog', 'scoring', 'catalog', 'detection', 'logpolicy', 'help', 'issues'] as const;
export type RouteKey = (typeof ROUTES)[number];

export type Resolution =
  | { kind: 'redirect'; to: string }
  | { kind: 'login' }
  | { kind: 'page'; route: RouteKey; arg: string; sub: string };

// decodeURIComponent throws on malformed escapes (the prototype would throw uncaught); here the raw segment is kept instead.
const dec = (s: string): string => { try { return decodeURIComponent(s); } catch { return s; } };

/** Splits a location hash such as '#/rules/SRL-001/edit' exactly like the prototype: strip '#/' then split on '/'. */
export function hashSegments(hash: string): string[] {
  return hash.replace(/^#\/?/, '').split('/');
}

/** Same decisions, in the same order, as the prototype's render(): sign-in gate, login/empty -> home, administration -> branding, unknown -> home. */
export function resolveRoute(hash: string, signedIn: boolean): Resolution {
  const seg = hashSegments(hash);
  const r = seg[0] || '';
  if (!signedIn && r !== 'login') return { kind: 'redirect', to: '#/login' };
  if (!signedIn) return { kind: 'login' };
  if (r === 'login' || r === '') return { kind: 'redirect', to: '#/home' };
  if (r === 'administration') return { kind: 'redirect', to: '#/branding' };
  if (!(ROUTES as readonly string[]).includes(r)) return { kind: 'redirect', to: '#/home' };
  return { kind: 'page', route: r as RouteKey, arg: dec(seg[1] || ''), sub: dec(seg[2] || '') };
}
