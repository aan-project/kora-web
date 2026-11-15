// Tooltip links to the Help Center (rule HC-06): only for terms that are really hard to understand, a short list; a link only when the article exists and the role may read it.
import { describe, expect, it } from 'vitest';
import { getArticle } from '../../src/domain/help/articles';
import { TIP_LINKS, tipAction } from '../../src/domain/help/tipLinks';
import { translate } from '../../src/i18n';

const t = (k: string) => translate('en', k);

describe('tooltip links', () => {
  it('[HC-06] the list is short and every entry points to an article that each of its roles can read, in both languages', () => {
    const keys = Object.keys(TIP_LINKS);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.length).toBeLessThan(15);
    for (const k of keys) for (const r of TIP_LINKS[k]!.roles) for (const lang of ['en', 'id'] as const) expect(getArticle(TIP_LINKS[k]!.article, r, lang), `${k} ${r} ${lang}`).not.toBeNull();
  });
  it('gives the label and the address of the article for a role that may read it', () => {
    expect(tipAction('rx.score', 'rm', t)).toEqual({ label: t('help.learn'), href: '#/help/help-glossary-kora' });
  });
  it('gives nothing for a term that is not on the list, or for a role that is not listed for it', () => {
    expect(tipAction('no.such.term', 'rm', t)).toBeUndefined();
    expect(tipAction('rx.score', 'adm', t)).toBeUndefined();
    expect(tipAction('product.notMapped', 'mkt', t)).toBeUndefined();
  });
});
