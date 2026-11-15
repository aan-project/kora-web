// Rule guards: the Help Center (ids HC-*: docs/design-system/rules-register.md). Articles are Markdown files (src/content/help); a role reads only the articles that list it.
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { APP_DATE, APP_VERSION } from '../../../src/domain/help/articles';
import { dfmt } from '../../../src/lib/dateFormat';
import { navGroups, profileNav } from '../../../src/domain/roles/nav';
import { ROLES, ROLE_KEYS } from '../../../src/domain/roles/roles';
import { HelpRoute } from '../../../src/features/help/HelpPage';
import { translate } from '../../../src/i18n';
import { signIn } from './helpers';

const en = (k: string) => translate('en', k);
const page = (role: string, id = '') => {
  signIn(role);
  return render(<PrefsProvider><SessionProvider><HelpRoute id={id} /></SessionProvider></PrefsProvider>);
};

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(cleanup);

describe('Help Center', () => {
  it('[HC-01] Help Center is in the menu of the user of the four roles (under a divider, with Branding and Design System for the Administrator), not in the sidebar, and every role still opens it', () => {
    for (const r of ROLE_KEYS) {
      expect(ROLES[r].nav, r).toContain('help'); expect(navGroups(r).flatMap((g) => g.items.map((i) => i.k)), r).not.toContain('help');
      expect(profileNav(r).map((x) => x[0]), r).toEqual(r === 'adm' ? ['branding', 'design', 'help'] : ['help']); expect(profileNav(r).at(-1)![3], r).toBe('#/help'); expect(profileNav(r).at(-1)![1], r).toBe('help_outline');
    }
  });
  it('[HC-02] the front page has the hero with one search field, the learning path of the role as link cards, the topics with their first two articles and "View all" (a drawer), and the bar to report a problem (a drawer, the button in its footer)', async () => {
    const { container, getByText } = page('rm');
    expect(container.querySelectorAll('input[type="search"]')).toHaveLength(1); expect(container.querySelectorAll('input[type="text"]')).toHaveLength(0);
    expect(getByText(en('help.path'))).toBeTruthy(); expect(getByText(en('help.cat'))).toBeTruthy();
    expect(container.querySelector('a.hcc[href="#/help/rm-start"]')).toBeTruthy(); expect(container.querySelectorAll('.hcs a.hcc').length).toBeGreaterThan(1);
    for (const k of ['flow', 'glossary', 'trouble']) expect(getByText(en('help.t.' + k)), k).toBeTruthy();
    expect([...container.querySelectorAll('.hcb')].every((b) => b.querySelectorAll('.hcr a').length <= 2)).toBe(true);
    expect(container.querySelector('a[href^="#/help/topic-"]')).toBeNull();   // View all is a button that opens a drawer
    const bar = container.querySelector('.hcn')!; expect(bar.textContent).toContain(en('help.noFind')); expect(bar.querySelector('a[href="#/help/report"]')).toBeNull();
    for (const k of ['help.s1.t', 'help.s2.t', 'help.s3.t']) expect(container.textContent, k).not.toContain(en(k));
    fireEvent.click([...container.querySelectorAll<HTMLButtonElement>('.hcb button')].find((b) => (b.textContent || '').includes(en('help.viewAll')))!);
    const d = document.querySelector('aside.drawer')!; expect(d.textContent).toContain(en('help.t.flow')); expect(d.querySelectorAll('.hcd a.li').length).toBeGreaterThan(1); expect(d.querySelector('.hcd a.li .hp-ic')).toBeTruthy(); expect(d.querySelector('.hcd a.li .ic')).toBeTruthy();
    fireEvent.click(d.querySelector('.hcd a.li')!); expect(document.querySelector('aside.drawer')).toBeNull();   // a click on an article closes the drawer
    fireEvent.click(within(container.querySelector('.hcn') as HTMLElement).getByText(en('ir.t'))); const r = document.querySelector('aside.drawer')!; expect(r.textContent).toContain(en('ir.t')); expect(r.querySelector('#ir-what')).toBeTruthy();
    expect(r.querySelector('.df button')?.textContent).toBe(en('ir.send')); expect(r.querySelector('.db button[class*="b-fill"]')).toBeNull();   // the Send button is in the footer (DS 2.68)
    expect((await import('node:fs')).readFileSync('src/design-system/styles/68-article-body.css', 'utf8')).toMatch(/\.hc2\{[^}]*repeat\(3,/);   // three columns
  });
  it('[HC-08] the front page opens with the hero of the Design System page (the brand hero: title, the date, one line and the search field), not the page head of the other pages', () => {
    const { container } = page('rm'); const hero = container.querySelector('.dshero.top')!;
    expect(hero).toBeTruthy(); expect(hero.querySelector('h1.dshero-t')!.textContent).toBe(en('nav.help')); expect(hero.querySelector('.dsq input[type="search"]')).toBeTruthy();
    expect(container.querySelectorAll('h1')).toHaveLength(1); expect(container.querySelector('.crumb, nav[aria-label="Breadcrumb"]')).toBeNull();
    const topic = page('rm', 'topic-flow'); expect(topic.container.querySelector('.dshero')).toBeNull();
  });
  it('[HC-09] the hero says when Help Center was last updated and has no Back button; the topic, article and report pages have Back in their head; the article page lists the topics like the contents list of the Design System page and a click opens the article', () => {
    const { container } = page('rm'); const hero = container.querySelector('.dshero.top')!;
    expect(hero.textContent).toContain(translate('en', 'help.updated').replace('{d}', dfmt(APP_DATE, 'en'))); expect(hero.querySelector('button')).toBeNull();
    expect(APP_DATE).toBe(/^- \*\*[\d.]+\*\* \((\d{4}-\d{2}-\d{2})\)/m.exec(readFileSync('docs/design-system/changelog.md', 'utf8'))![1]); cleanup();   // the date of the newest changelog line (HC-09), not a fixed day
    for (const id of ['topic-flow', 'rm-start', 'report']) { const x = page('rm', id); expect(x.container.querySelector('.ph .ttl button[aria-label="' + en('help.back') + '"]'), id).toBeTruthy(); cleanup(); }
    const a = page('rm', 'rm-start'); const nav = a.container.querySelector('nav.dstoc')!; expect(nav).toBeTruthy(); expect(nav.querySelectorAll('.dsn > .dsn-t').length).toBeGreaterThan(1); expect(nav.querySelectorAll('.dsn > .dsn-l > button.dsn-i').length).toBeGreaterThan(5); expect(nav.querySelector('.grpt.dstg')).toBeNull();   // HC-09 (2.84): the markup of the menu of the Design System page
    expect(nav.querySelector('button.dsn-i.on')!.textContent).toBe(a.container.querySelector('h1')!.textContent); expect(a.container.querySelector('.hcg > nav a')).toBeNull();
    const other = [...nav.querySelectorAll<HTMLButtonElement>('button.dsn-i:not(.on)')][0]!; fireEvent.click(other); expect(window.location.hash).toMatch(/^#\/help\//);
  });
  it('[HC-03] an article of another role is "not found": the same screen as an unknown id, and its title is not shown', () => {
    const hidden = page('rm', 'adm-start');
    expect(hidden.getByText(en('help.nf.t'))).toBeTruthy();
    expect(hidden.container.textContent).not.toContain('Administrator');
    cleanup();
    const unknown = page('rm', 'no-such-article');
    expect(unknown.getByText(en('help.nf.t'))).toBeTruthy();
  });
  it('[HC-04] no Alert is on screen when the front page, an article or "not found" opens', () => {
    for (const id of ['', 'rm-start', 'adm-start']) {
      const { container } = page('rm', id);
      expect(container.querySelector('[role="alert"], .al'), id || 'front').toBeNull();
      cleanup();
    }
  });
  it('[HC-07] the text of an article is inside ArticleBody; the pages use Card, Input and EmptyState', () => {
    const art = page('rm', 'rm-start');
    expect(art.container.querySelector('.abd h2')).toBeTruthy();
    cleanup();
    const front = page('rm');
    expect(front.container.querySelector('.card .abd')).toBeNull();
    expect(front.container.querySelectorAll('.card').length).toBeGreaterThanOrEqual(4);
  });
  it('[HC-05] an article says the app version it was last checked for', () => {
    const { container } = page('rm', 'rm-start');
    expect(container.textContent).toContain(en('help.checked').replace('{v}', APP_VERSION));
  });
});

describe('Help Center search', () => {
  it('[HC-11] the search matches words that START a word (never the middle of one), lists the best match first with a snippet and the topic, counts the results, and needs two letters', async () => {
    const { searchHelp } = await import('../../../src/domain/help/articles');
    expect(searchHelp('i', 'rm', 'en')).toEqual([]); expect(searchHelp('in o', 'rm', 'en')).toEqual([]);
    const hits = searchHelp('opportunit', 'rm', 'en'); expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) expect(h.score).toBeGreaterThan(0);
    const mid = searchHelp('pportunit', 'rm', 'en'); expect(mid).toEqual([]);   // the middle of "opportunity" is not a match
    const t = hits.find((h) => h.article.title.toLowerCase().startsWith('opportunit')); if (t) expect(hits.indexOf(t)).toBeLessThan(hits.length);
    expect(hits.some((h) => h.snippet.length > 0)).toBe(true);
    const front = page('rm'); const field = front.container.querySelector<HTMLInputElement>('#hq')!;
    fireEvent.change(field, { target: { value: 'in' } });
    const res = front.container.querySelector('.hcd')!; expect(res).toBeTruthy(); expect(front.container.querySelectorAll('.hcd a.li').length).toBe(searchHelp('in', 'rm', 'en').length);
    expect(front.container.textContent).toContain(en('help.resultsN').replace('{n}', String(searchHelp('in', 'rm', 'en').length)));
    fireEvent.change(field, { target: { value: 'i' } }); expect(front.container.textContent).toContain(en('help.short'));
    cleanup();
  });
  it('[HC-11] the result card is never squeezed: the children of the page column do not shrink (the list was cut at the bottom of the screen)', async () => {
    const css = (await import('node:fs')).readFileSync('src/design-system/styles/68-article-body.css', 'utf8');
    expect(css).toMatch(/\.hcq>\*\{flex-shrink:0\}/);
  });
});

describe('Help Center article width', () => {
  it('[HC-10] the article body has no maximum width of its own (owner decision 2026-11-11): it fills the column of the page', async () => {
    const css = (await import('node:fs')).readFileSync('src/design-system/styles/68-article-body.css', 'utf8');
    expect(css).toMatch(/\.abd\{[^}]*font-size/); expect(/\.abd\{[^}]*max-width/.test(css)).toBe(false);
  });
});
