// Search of the sidebar (DS 2.70, owner request 2026-11-12, rule SQ-01..SQ-04): the pages of the menu of the role and the articles of the Help Center it may read. A page or an article the role cannot open is never a result
// (the menu and `articlesFor` already hold the access of the role, HC-03). Data of the customers, products and rules is not searched in this first step (owner to decide). The query is plain text, never a pattern.
import { articlesFor, type HelpLang } from '../help/articles';
import { navGroups, profileNav, type NavItem } from '../roles/nav';
import type { RoleKey } from '../roles/roles';

export interface PageHit { k: string; icon: string; label: string; /** the group or the parent page, "Rules › Signal rules" */ path: string; href: string }
export interface ContentHit { id: string; title: string; /** the sentence around the first match in the text */ snippet: string; topic: string }
export interface SiteResult { pages: PageHit[]; content: ContentHit[] }
export const CONTENT_MAX = 20;

const plain = (s: string): string => s.replace(/[#*_`>]/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
/** About 90 characters of the text with the first match near the start, cut at words with an ellipsis. */
export function snippetOf(body: string, n: string): string {
  const s = plain(body), i = s.toLowerCase().indexOf(n);
  if (i < 0) return s.slice(0, 90).trim();
  const a = Math.max(0, i - 30), b = Math.min(s.length, i + n.length + 60);
  return (a > 0 ? '…' : '') + s.slice(a, b).trim() + (b < s.length ? '…' : '');
}

export function searchSite(q: string, role: RoleKey, lang: HelpLang, t: (k: string) => string): SiteResult {
  const n = q.trim().toLowerCase();
  if (!n) return { pages: [], content: [] };
  const pages: PageHit[] = [], seen = new Set<string>();
  const add = (it: NavItem, path: string) => {
    const label = t(it.labelKey);
    if (it.kids && it.kids.length) { it.kids.forEach((c) => add(c, label)); if (!it.href) return; }
    const href = it.href || '#/' + it.k;
    if (seen.has(href) || !label.toLowerCase().includes(n)) return;
    seen.add(href); pages.push({ k: it.k, icon: it.icon || 'circle', label, path, href });
  };
  navGroups(role).forEach((g) => g.items.forEach((it) => add(it, g.labelKey ? t(g.labelKey) : '')));
  profileNav(role).forEach(([k, icon, labelKey, href]) => { const label = t(labelKey); if (!seen.has(href) && label.toLowerCase().includes(n)) { seen.add(href); pages.push({ k, icon, label, path: '', href }); } });
  const content = articlesFor(role, lang).flatMap((a) => {
    const inTitle = a.title.toLowerCase().includes(n), inBody = a.body.toLowerCase().includes(n);
    return inTitle || inBody ? [{ id: a.id, title: a.title, snippet: snippetOf(a.body, n), topic: a.topic, rank: inTitle ? 0 : 1 }] : [];
  }).sort((x, y) => x.rank - y.rank).slice(0, CONTENT_MAX).map(({ rank, ...h }) => { void rank; return h; });
  return { pages, content };
}

/** The word to mark on the page that a result opens: set when a result is chosen, taken (once) by the page. */
let pending = '';
export const setPendingMark = (q: string): void => { pending = q.trim(); };
export const takePendingMark = (): string => { const v = pending; pending = ''; return v; };
