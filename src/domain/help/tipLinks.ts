// The tooltips that link to the Help Center (rule HC-06). Only terms that are really hard to understand are here, fewer than 15 (owner decision 2026-11-11): a link in every tooltip
// would mean nothing. `tipAction` gives the `action` of the Tooltip for a term when the article exists and the role may read it; otherwise nothing, and the tooltip stays plain.
import type { TooltipAction } from '../../design-system/components/Tooltip';
import type { RoleKey } from '../roles/roles.ts';
import { getArticle } from './articles.ts';

export interface TipLink { article: string; roles: readonly RoleKey[] }
const ALL: readonly RoleKey[] = ['rm', 'sup', 'mkt', 'adm'], FIELD: readonly RoleKey[] = ['rm', 'sup', 'mkt'];

/** term key -> article. The keys name the term, not a screen: the screens that show the term pass the key to `tipAction`. */
export const TIP_LINKS: Readonly<Record<string, TipLink>> = {
  'rx.score': { article: 'help-glossary-kora', roles: FIELD },
  'rx.confidence': { article: 'help-glossary-kora', roles: FIELD },
  'rx.riskMatch': { article: 'help-glossary-invest', roles: FIELD },
  'rule.notEvaluated': { article: 'help-glossary-kora', roles: ALL },
  'rule.cooldown': { article: 'help-glossary-kora', roles: ALL },
  'outcome.agreed': { article: 'rm-outcome', roles: ['rm'] },
  'exec.status': { article: 'rm-execution', roles: ['rm'] },
  'product.notMapped': { article: 'rm-products', roles: ['rm'] },
  'scope.records': { article: 'help-trouble-missing', roles: FIELD },
  'invest.aumNav': { article: 'help-glossary-invest', roles: ALL },
};

export function tipAction(term: string, role: RoleKey, t: (k: string) => string): TooltipAction | undefined {
  const l = TIP_LINKS[term];
  if (!l || !l.roles.includes(role) || !getArticle(l.article, role, 'en')) return undefined;
  return { label: t('help.learn'), href: `#/help/${l.article}` };
}
