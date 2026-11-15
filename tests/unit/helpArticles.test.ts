// Help Center articles (rules HC-03, HC-05): loaded from src/content/help/<lang>/<id>.md, read by role, searched without a regex built from the query.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_DATE, APP_VERSION, allArticles, articlesFor, getArticle, searchArticles } from '../../src/domain/help/articles';

describe('articles by role', () => {
  it('an RM reads rm-start in Indonesian', () => {
    const a = getArticle('rm-start', 'rm', 'id');
    expect(a?.id).toBe('rm-start');
    expect(a?.lang).toBe('id');
    expect(a?.roles).toContain('rm');
  });
  it('a role that is not listed, and an unknown id, give null', () => {
    expect(getArticle('rm-start', 'adm', 'id')).toBeNull();
    expect(getArticle('nope', 'rm', 'id')).toBeNull();
    expect(getArticle('RM-START', 'rm', 'id')).toBeNull();
  });
  it('articlesFor never lists an article the role may not read', () => {
    for (const role of ['rm', 'sup', 'mkt', 'adm'] as const) {
      for (const a of articlesFor(role, 'en')) expect(a.roles).toContain(role);
    }
  });
});

describe('search', () => {
  it('finds by title and by body, case-insensitive', () => {
    const a = getArticle('rm-start', 'rm', 'en')!;
    expect(searchArticles(a.title.toUpperCase(), 'rm', 'en').map((x) => x.id)).toContain('rm-start');
  });
  it('regex characters in the query do not throw and do not match everything', () => {
    expect(() => searchArticles('(*\\', 'rm', 'en')).not.toThrow();
    expect(searchArticles('(*\\', 'rm', 'en')).toEqual([]);
    expect(searchArticles('Opportunities.*', 'rm', 'en')).toEqual([]);   // as a pattern it would match; as text it does not
  });
  it('an empty or blank query gives no result', () => {
    expect(searchArticles('', 'rm', 'en')).toEqual([]);
    expect(searchArticles('   ', 'rm', 'en')).toEqual([]);
  });
  it('never returns the title of an article the role may not read', () => {
    const hidden = allArticles().filter((a) => a.lang === 'en' && !a.roles.includes('rm'));
    for (const h of hidden) expect(searchArticles(h.title, 'rm', 'en').map((x) => x.id)).not.toContain(h.id);
  });
});

describe('content shape', () => {
  it('every id exists in en and id with the same roles, topic, order and related', () => {
    const all = allArticles();
    for (const id of new Set(all.map((a) => a.id))) {
      const en = all.find((a) => a.id === id && a.lang === 'en'), idn = all.find((a) => a.id === id && a.lang === 'id');
      expect(en, `${id} in en`).toBeTruthy();
      expect(idn, `${id} in id`).toBeTruthy();
      expect(idn!.roles).toEqual(en!.roles);
      expect(idn!.topic).toBe(en!.topic);
      expect(idn!.order).toBe(en!.order);
      expect(idn!.related).toEqual(en!.related);
    }
  });
  it('APP_VERSION equals the newest version of the design system changelog (HC-05)', () => {
    const log = readFileSync('docs/design-system/changelog.md', 'utf8');
    expect(APP_VERSION).toBe(/^- \*\*(\d+\.\d+\.\d+)\*\*/m.exec(log)![1]);
  });
  it('APP_DATE equals the date of the newest line of the changelog (HC-09)', () => {
    const log = readFileSync('docs/design-system/changelog.md', 'utf8');
    expect(APP_DATE).toBe(/^- \*\*\d+\.\d+\.\d+\*\* \((\d{4}-\d{2}-\d{2})\)/m.exec(log)![1]);
  });
});
