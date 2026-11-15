// Help Center articles (rules HC-03, HC-05). One Markdown file per article and language: src/content/help/<lang>/<id>.md, with a small frontmatter block.
// An article is read only by the roles it lists; for any other role it does not exist (getArticle gives null, search never shows its title).
import type { RoleKey } from '../roles/roles.ts';
export { APP_DATE, APP_VERSION } from './version.ts';

export type HelpLang = 'en' | 'id';
export type HelpTopic = 'start' | 'flow' | 'glossary' | 'trouble';
export interface Article { id: string; lang: HelpLang; title: string; roles: readonly RoleKey[]; topic: HelpTopic; order: number; related: readonly string[]; checked: string; body: string }

const TOPICS: readonly HelpTopic[] = ['start', 'flow', 'glossary', 'trouble'];
const FILES = import.meta.glob('/src/content/help/*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const list = (v: string): string[] => v.replace(/^\[|\]$/g, '').split(',').map((s) => s.trim()).filter(Boolean);

function parse(path: string, raw: string): Article | null {
  const m = /^\/src\/content\/help\/(en|id)\/([a-z0-9-]+)\.md$/.exec(path);
  const f = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!m || !f) return null;
  const meta: Record<string, string> = {};
  for (const line of f[1]!.split(/\r?\n/)) { const i = line.indexOf(':'); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  const topic = meta.topic as HelpTopic;
  if (meta.id !== m[2] || !meta.title || !TOPICS.includes(topic)) return null;
  return { id: m[2]!, lang: m[1] as HelpLang, title: meta.title, roles: list(meta.roles ?? '') as RoleKey[], topic, order: Number(meta.order) || 0, related: list(meta.related ?? ''), checked: meta.checked ?? '', body: f[2]!.trim() };
}

const ALL: readonly Article[] = Object.entries(FILES).map(([p, r]) => parse(p, r)).filter((a): a is Article => a !== null);

/** Every article in every language (for tests and tooling; the screens use the role-aware functions below). */
export const allArticles = (): readonly Article[] => ALL;

/** The articles a role may read, in one language: by topic, then by order. */
export function articlesFor(role: RoleKey, lang: HelpLang): Article[] {
  return ALL.filter((a) => a.lang === lang && a.roles.includes(role)).sort((a, b) => TOPICS.indexOf(a.topic) - TOPICS.indexOf(b.topic) || a.order - b.order);
}

/** One article, or null when it does not exist or the role may not read it (the screen then says "not found", the same for both). */
export function getArticle(id: string, role: RoleKey, lang: HelpLang): Article | null {
  return ALL.find((a) => a.id === id && a.lang === lang && a.roles.includes(role)) ?? null;
}

export interface HelpHit { article: Article; /** a short piece of the body around the first match, empty when only the title matches */ snippet: string; /** higher is better */ score: number }

/** The first place `term` starts a word of `text` (both lower case); a match in the middle of a word ("in" inside "opportunity") is not a match. */
function wordAt(text: string, term: string, from = 0): number {
  for (let i = text.indexOf(term, from); i >= 0; i = text.indexOf(term, i + 1)) { if (i === 0 || !/[\p{L}\p{N}]/u.test(text[i - 1]!)) return i; }
  return -1;
}
const plain = (md: string): string => md.replace(/```[\s\S]*?```/g, ' ').replace(/-{3,}/g, ' ').replace(/[#>*_`|]/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
function snippetOf(text: string, at: number, len: number): string {
  let from = Math.max(0, at - 40); const to = Math.min(text.length, at + len + 80);
  if (from > 0) { const sp = text.indexOf(' ', from); if (sp >= 0 && sp < at) from = sp + 1; }
  return (from > 0 ? '…' : '') + text.slice(from, to).trim() + (to < text.length ? '…' : '');
}

/**
 * Help search (rule HC-11): the query is split into words, every word must START a word of the title or the body (plain text, never a pattern; one letter is too short),
 * best first: a title that starts with the query, then a title match, then body only; each hit carries a snippet of the body so the reader sees why it matched.
 */
export function searchHelp(q: string, role: RoleKey, lang: HelpLang): HelpHit[] {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length || terms.some((x) => x.length < 2)) return [];
  const out: HelpHit[] = [];
  for (const a of articlesFor(role, lang)) {
    const title = a.title.toLowerCase(), body = plain(a.body), low = body.toLowerCase();
    let score = 0, at = -1, ok = true;
    for (const t of terms) {
      const it = wordAt(title, t), ib = wordAt(low, t);
      if (it < 0 && ib < 0) { ok = false; break; }
      score += it >= 0 ? (it === 0 ? 30 : 20) : 5;
      if (ib >= 0) { score += 1; if (at < 0) at = ib; }
    }
    if (!ok) continue;
    if (title.startsWith(terms.join(' '))) score += 20;
    out.push({ article: a, snippet: at >= 0 ? snippetOf(body, at, terms[0]!.length) : '', score });
  }
  return out.sort((x, y) => y.score - x.score || x.article.order - y.article.order);
}

/** The articles of `searchHelp`, without the snippets. */
export const searchArticles = (q: string, role: RoleKey, lang: HelpLang): Article[] => searchHelp(q, role, lang).map((h) => h.article);
