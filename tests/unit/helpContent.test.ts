// The articles of the Help Center as a whole (rules HC-03, HC-05): every link goes to an article the same role can read, a guide never names a menu the role does not have, and the text gives no investment advice.
import { describe, expect, it } from 'vitest';
import { APP_VERSION, allArticles, articlesFor } from '../../src/domain/help/articles';
import { ROLES, ROLE_KEYS } from '../../src/domain/roles/roles';
import { translate } from '../../src/i18n';

const all = allArticles();
const links = (body: string): string[] => [...body.matchAll(/\]\(help:([a-z0-9-]+)\)/g)].map((m) => m[1]!);

describe('articles', () => {
  it('each article has a title, roles, a body and the version it was checked for (HC-05)', () => {
    expect(all.length).toBeGreaterThan(0);
    for (const a of all) {
      expect(a.title, a.id).toBeTruthy(); expect(a.roles.length, a.id).toBeGreaterThan(0); expect(a.body.length, a.id).toBeGreaterThan(40);
      expect(a.checked, a.id).toBe(APP_VERSION);
    }
  });
  it('an id is not "report" and does not start with "topic-" (reserved routes)', () => {
    for (const a of all) { expect(a.id).not.toBe('report'); expect(a.id.startsWith('topic-')).toBe(false); }
  });
  it('every related id and every help: link goes to an article that every role of the source article can read', () => {
    for (const a of all) for (const id of [...a.related, ...links(a.body)]) {
      const t = all.find((x) => x.id === id && x.lang === a.lang);
      expect(t, `${a.lang}/${a.id} -> ${id}`).toBeTruthy();
      for (const r of a.roles) expect(t!.roles, `${a.lang}/${a.id} -> ${id} for ${r}`).toContain(r);
    }
  });
  it('every role has at least one article to start with, and a learning path of two or more', () => {
    for (const r of ROLE_KEYS) {
      expect(articlesFor(r, 'en').some((a) => a.topic === 'start'), r).toBe(true);
    }
    for (const r of ['rm', 'mkt'] as const) expect(articlesFor(r, 'en').filter((a) => a.topic === 'start' || a.topic === 'flow').length, r).toBeGreaterThanOrEqual(3);
  });
  it('a guide for a role names no menu that the role does not have (compared in English)', () => {
    for (const r of ['rm', 'sup', 'mkt'] as const) {
      const foreign = ROLES.adm.nav.filter((k) => !ROLES[r].nav.includes(k)).map((k) => translate('en', 'nav.' + k)).filter((n) => !['Home'].includes(n));
      for (const a of articlesFor(r, 'en').filter((x) => x.topic !== 'glossary')) for (const n of foreign) expect(a.body.includes(`**${n}**`), `${a.id} names the menu ${n}`).toBe(false);
    }
  });
  it('no article gives advice to buy: it explains terms only', () => {
    for (const a of all) expect(/should buy|recommend(ed)? to buy|sebaiknya membeli|disarankan (untuk )?(membeli|beli)/i.test(a.body), a.id).toBe(false);
  });
});
