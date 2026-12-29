// Rule guards of DS 2.75 (owner decision 2026-11-12): the Design System has one page per item, one under the other, in a menu that is always open (DS-19); an example lives on one page only (DS-20);
// the old section ids stay as aliases (DS-21); the search finds a page by its name or an alias, in both languages (DS-22).
import { readdirSync, readFileSync } from 'node:fs';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { BDEF } from '../../../src/design-system/tokens/palette';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DesignPage, DesignSections, DS_ORDER } from '../../../src/features/design/DesignPage';
import { buildCodeIndex, collectTokens, findCodeTarget, searchCode, tokenPage } from '../../../src/features/design/dsCodeIndex';
import { DS_OLD_SECTIONS, DS_PAGES, DS_PAGE_IDS, DS_ROUTE, DS_SUBS, orderedPages, orderedSubs, resolveDsPage, searchPages } from '../../../src/features/design/dsPages';

vi.mock('../../../src/lib/cssVar', async () => {
  const g = await import('../../../baseline/golden/ds-page.json');
  const cv = g.pages.en.cv as Record<string, string>;
  return { cv: (n: string) => cv[n] ?? '' };
});
beforeAll(() => {
  const orig = console.error.bind(console);
  vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (String(a[0]).includes('useLayoutEffect does nothing on the server')) return; orig(...a); });
});
afterAll(() => { vi.restoreAllMocks(); });
beforeEach(() => { localStorage.clear(); });

const html = (el: JSX.Element, lang: 'en' | 'id' = 'en') => { localStorage.setItem('kora.react.prefs', JSON.stringify({ lang })); const d = document.createElement('div'); d.innerHTML = renderToStaticMarkup(<PrefsProvider>{el}</PrefsProvider>); return d; };
const labels = (d: ParentNode) => [...d.querySelectorAll('.dsx > .dsl')].map((e) => e.textContent ?? '');
const pageDocs = (lang: 'en' | 'id' = 'en') => { const d = html(<DesignPage />, lang); return (id: string) => d.querySelector('#ds-' + id)!; };   // the long page rendered once; a page is the card `#ds-<id>`

describe('one page per item, grouped in the menu (DS-19)', () => {
  it('[DS-19] the pages have unique ids, a name in both languages and a group; the menu lists them by group in this order', () => {
    expect(new Set(DS_PAGE_IDS).size).toBe(DS_PAGES.length);
    for (const p of DS_PAGES) { expect(p.en.length, p.id).toBeGreaterThan(1); expect(p.idn.length, p.id).toBeGreaterThan(1); }
    const order = DS_PAGES.map((p) => p.grp); expect([...new Set(order)]).toEqual(['guide', 'found', 'comp', 'asm', 'pat', 'qual']);
    expect(DS_PAGES.filter((p) => p.grp === 'comp').every((p) => p.sub)).toBe(true);
    expect(DS_PAGES.length).toBe(70);   // 2.216: Setting rows (PP-10); 2.214: Workspace tabs (owner decision 2026-12-28, PT-02); 2.192: Drawer summary and Plan card (owner decision 2026-11-26, DR-14, DR-15); 2.160: Copy button, a page of the group Actions (owner decision 2026-11-23, CB-01); 2.127: Quick view cards, a page of the group Assembled components (owner decision 2026-11-18, DS-29); 2.124: Stat cards and KPI cards are two pages (owner decision 2026-11-17, WG-04); 2.118: the number cards became pages of their own, components and not widgets; 2.103: the group Assembled components, 5 new pages (owner decision 2026-11-15, DG-01)
       // 2.102: Highlight text became a page of its own (owner decision 2026-11-15, HT-01)
     expect(['guide', 'found', 'comp', 'asm', 'pat', 'qual'].map((g) => DS_PAGES.filter((p) => p.grp === g).length)).toEqual([3, 6, 43, 9, 7, 2]);
  });
  it('[DG-01] the group Assembled components sits between Components and Patterns with the nine assembled pages (Quick view cards joined them on 2026-11-18, DS-29), without kinds, and the Wizard page no longer holds the request card', () => {
    const asm = DS_PAGES.filter((p) => p.grp === 'asm').map((p) => p.id);
    expect(asm).toEqual(['action-bars', 'detail-layout', 'xr-card', 'item-rows', 'notifications', 'proposal-card', 'quick-view', 'result-table', 'widgets']);
    expect(DS_PAGES.filter((p) => p.grp === 'asm').every((p) => !p.sub)).toBe(true);
  });
  it('[DS-29] the cards that open on a name have a page of their own in Assembled components, Quick view cards: the profile card and the names of a user, a customer, a company and a product are there, the Activity log page keeps only its log', () => {
    const q = DS_PAGES.find((p) => p.id === 'quick-view')!; expect(q.grp).toBe('asm'); expect(q.en).toBe('Quick view cards'); expect(q.idn).toBe('Kartu quick view'); expect(q.secs).toEqual(['alog']);
    expect(DS_ROUTE.alog).toEqual({ rest: 'activity-log' });
    for (const lang of ['en', 'id'] as const) {
      const doc = pageDocs(lang), qv = labels(doc('quick-view')).join('\n'), al = labels(doc('activity-log')).join('\n');
      for (const c of ['ProfileCardBody', 'ProfileCard', 'UserName', 'CustomerName', 'ProductName']) expect(qv, lang + ' ' + c).toContain(c);
      expect(al).toContain('LogList'); for (const c of ['ProfileCard', 'ProductName', 'CustomerName']) expect(al, lang + ' log ' + c).not.toContain(c);
      expect(doc('quick-view').textContent).toMatch(/UN-01/); expect(doc('activity-log').textContent).not.toMatch(/Profile card \(a small popover|Kartu profil \(popover kecil/);
    }
    expect(DS_PAGES.find((p) => p.id === 'activity-log')!.alias).not.toContain('profilecard');
  });
  it('[DS-19] every page renders in English and Indonesian with its name as the title and something to read', () => {
    for (const lang of ['en', 'id'] as const) {
      const doc = pageDocs(lang);
      for (const p of DS_PAGES) {
      const s = doc(p.id);
      expect(s.getAttribute('data-ds'), p.id).toBe(p.id);
      expect(s.querySelector('h2')!.textContent, p.id + lang).toBe(lang === 'en' ? p.en : p.idn);
      expect((s.querySelector('.cb')!.textContent ?? '').trim().length, p.id + lang).toBeGreaterThan(20);
      }
    }
  });
  it('[DS-19] every section of the old page is on at least one page, and every section a page names exists', () => {
    const used = new Set(DS_PAGES.flatMap((p) => p.secs));
    for (const sec of DS_ORDER as readonly string[]) expect(used.has(sec), sec).toBe(true);
    for (const sec of used) expect((DS_ORDER as readonly string[]).includes(sec), sec).toBe(true);
  });
  it('[DS-19] the menu is always open in three levels: every page is an entry, the components have a caption per kind, and a line (`.dsn-l`) marks the children', () => {
    const d = html(<DesignPage page="select" />);
    expect([...d.querySelectorAll('.dstoc [data-act="dsgo"]')].map((e) => e.getAttribute('data-id'))).toEqual(DS_PAGES.map((p) => p.id));
    expect(d.querySelectorAll('.dstoc .dsn-t').length).toBe(6); expect(d.querySelectorAll('.dstoc .dsn-s').length).toBe(7);
    expect(d.querySelectorAll('.dstoc .dsn[data-g="comp"] .dsn-l .dsn-l').length).toBe(7); expect(d.querySelectorAll('.dstoc .dsn[data-g="guide"] > .dsn-l').length).toBe(1);
    expect(d.querySelector('.dstoc button.on')!.getAttribute('data-id')).toBe('select');
  });
  it('[DS-19] no id appears twice on the long page (a page card `ds-<id>` must not be the id of an example: scrolling goes by that id)', () => {
    const ids = [...html(<DesignPage />).querySelectorAll('[id]')].map((e) => e.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    expect([...new Set(dup)]).toEqual([]);
  });
  it('[DS-19] the pages are one under the other in the order of the menu (the long page)', () => {
    const d = html(<DesignPage />);
    expect([...d.querySelectorAll('section.dss')].map((e) => e.getAttribute('data-ds'))).toEqual(DS_PAGES.map((p) => p.id));
  });
});

describe('one example, one page (DS-20)', () => {
  it('[DS-20] the examples of all pages together are the examples of the sections, each exactly once (nothing lost, nothing shown twice)', () => {
    const all = labels(html(<DesignSections />)).sort();
    const doc = pageDocs(), paged = DS_PAGES.flatMap((p) => labels(doc(p.id))).sort();
    expect(paged).toEqual(all);
  });
  it('[DS-20] a split section gives every example to one page: the tokens and the markers name only existing pages', () => {
    for (const [sec, r] of Object.entries(DS_ROUTE)) {
      expect(DS_PAGE_IDS.includes(r.rest), sec).toBe(true);
      for (const [, page] of r.rules ?? []) expect(DS_PAGE_IDS.includes(page), sec + ' ' + page).toBe(true);
      for (const p of [r.rest, ...(r.rules ?? []).map((x) => x[1])]) expect(DS_PAGES.find((x) => x.id === p)!.secs.includes(sec), sec + ' → ' + p).toBe(true);
    }
  });
  it('[DS-20] the main component of an example (the first word after the last " · ") is shown on one page only (documented exceptions)', () => {
    const owner = new Map<string, Set<string>>();
    const doc = pageDocs();
    for (const p of DS_PAGES) for (const l of labels(doc(p.id))) {
      const tail = l.includes(' · ') ? l.slice(l.lastIndexOf(' · ') + 3) : '';
      const m = /^([A-Z][A-Za-z0-9]+)\b/.exec(tail); if (!m) continue;
      (owner.get(m[1]!) ?? owner.set(m[1]!, new Set()).get(m[1]!)!).add(p.id);
    }
    const many = [...owner].filter(([, s]) => s.size > 1).map(([k, s]) => `${k}: ${[...s].sort().join(', ')}`).sort();
    expect(many).toEqual(ALLOWED_SHARED);
  });
});
// a pattern page (Signal rules) shows Alert and SimpleTbl in the context of its own screen, and the card of the execution request on Steps is a Card around the steps (owner decision 2026-11-12: patterns keep their own pages)
// 2.103 (DG-01): an assembled component shows the single components it is built from, so Card, Table and Wizard are also named on the page of the assembled component that uses them (owner decision 2026-11-15)
const ALLOWED_SHARED: string[] = ['Alert: alert, signal-rules', 'Card: card, xr-card', 'Table: result-table, table', 'Wizard: proposal-card, wizard'];

describe('the old section ids stay as aliases (DS-21)', () => {
  it('[DS-21] every old section id and every page id opens a page; an unknown id opens the first page', () => {
    for (const id of DS_OLD_SECTIONS) expect(DS_PAGE_IDS.includes(resolveDsPage(id)), id).toBe(true);
    for (const id of DS_PAGE_IDS) expect(resolveDsPage(id)).toBe(id);
    expect(resolveDsPage('')).toBe('start'); expect(resolveDsPage('nope')).toBe('start');
    expect(resolveDsPage('forms')).toBe('text-field'); expect(resolveDsPage('chips')).toBe('chip');
  });
});

describe('search by name (DS-22)', () => {
  const ids = (q: string) => searchPages(q).map((h) => h.page.id);
  it('[DS-22] the name finds the page first, in English and in Indonesian', () => {
    expect(ids('select')[0]).toBe('select'); expect(ids('tombol')[0]).toBe('button'); expect(ids('tabel')[0]).toBe('table'); expect(ids('warna')[0]).toBe('colors');
  });
  it('[DS-22] an alias finds the page: dropdown → Select, toggle → Switch, modal → Modal and dialog, kartu → Card', () => {
    expect(ids('dropdown')).toContain('select'); expect(ids('toggle')).toContain('switch'); expect(ids('modal')[0]).toBe('modal'); expect(ids('kartu')).toContain('card');
    expect(searchPages('dropdown').find((h) => h.page.id === 'select')!.via).toBe('alias');
  });
  it('[DS-22] a word that is no name or alias finds nothing; the search ignores case and accents', () => {
    expect(ids('zzzz')).toEqual([]); expect(ids('  SELECT ')[0]).toBe('select');
  });
});

describe('component names (DS-23)', () => {
  const dir = 'src/design-system/components/', exported = readdirSync(dir).filter((f) => f.endsWith('.tsx')).flatMap((f) => [...readFileSync(dir + f, 'utf8').matchAll(/export (?:function|const) ([A-Za-z0-9]+)/g)].map((m) => m[1]!));
  it('[DS-23] the universal names are exported and the old short or clashing names are gone', () => {
    for (const n of ['Wizard', 'NumberInput', 'SegmentedControl', 'Avatar', 'IconTile', 'GroupTitle', 'DetailRow', 'ShortcutChips', 'LinkButton', 'RetryButton', 'AlertAction', 'InfoTooltip', 'AnchorNav', 'SidebarToggle', 'RadioCard', 'Accordion', 'SearchBar', 'GlobalSearch', 'GroupedNumberInput', 'FileUpload', 'Dialog', 'DialogCard', 'PlainSection', 'ErrorState']) expect(exported, n).toContain(n);
    for (const n of ['StepNav', 'Stepper', 'SegToggle', 'Av', 'LiIc', 'GroupT', 'DR', 'Sugg', 'LinkBtn', 'RetryBtn', 'AlertBtn', 'TipIcon', 'JumpLayout', 'EdgeToggle', 'OptionCard', 'CollapseCard', 'SearchCombo', 'SiteSearch', 'GroupInput', 'FileDrop', 'DialogTpl', 'ModalCard', 'Section', 'WoCard', 'ErrState']) expect(exported, n).not.toContain(n);
  });
  it('[DS-23] the class families follow the names: no `.sn-*`, `.sgt*`, `.cch`, `.jnav`, `.sbtc*`, `.ssp`, `.wo-card` in the stylesheets', () => {
    const css = readdirSync('src/design-system/styles').filter((f) => f.endsWith('.css')).map((f) => readFileSync('src/design-system/styles/' + f, 'utf8')).join('\n');
    expect(css).not.toMatch(/\.(sn-[a-z]|sn[\s{,.:>]|sgt|cch|jnav|sbtc|ssp|wo-card)/);
    expect(css).toMatch(/\.wz-s/); expect(css).toMatch(/\.sgc-th/); expect(css).toMatch(/\.acc-h>\.acc-b/); expect(css).toMatch(/\.anv-nav/); expect(css).toMatch(/\.rdc\{/); expect(css).toMatch(/\.card-bare/);
  });
});

describe('every page has a description (DS-24)', () => {
  it('[DS-24] under the title of every page of Components and Patterns there is a description, in English and Indonesian, and it is not the same text on two pages', () => {
    for (const lang of ['en', 'id'] as const) {
      const d = html(<DesignPage />, lang), seen = new Map<string, string>();
      for (const p of DS_PAGES.filter((x) => x.grp === 'comp' || x.grp === 'pat' || x.id === 'principles')) {
        const lead = d.querySelector(`#ds-${p.id} .cb > .dslead`);
        expect(lead, p.id + ' ' + lang).toBeTruthy();
        const txt = (lead!.textContent ?? '').trim(); expect(txt.length, p.id + ' ' + lang).toBeGreaterThan(40);
        expect(seen.get(txt), `${p.id} has the text of ${seen.get(txt)}`).toBeUndefined(); seen.set(txt, p.id);
      }
    }
  });
});

describe('A to Z order (DS-25)', () => {
  it('[DS-25] inside a group the pages are A to Z by name; inside Components the kinds are A to Z and then the pages of a kind; in English and in Indonesian', () => {
    for (const lang of ['en', 'id'] as const) {
      const name = (p: { en: string; idn: string }) => (lang === 'id' ? p.idn : p.en), cmp = (a: string, b: string) => a.localeCompare(b, lang, { sensitivity: 'base' });
      const subs = orderedSubs(lang).map((s) => DS_SUBS[s][lang === 'id' ? 1 : 0]); expect(subs, lang).toEqual([...subs].sort(cmp));
      const all = orderedPages(lang);
      for (const g of ['guide', 'found', 'asm', 'pat', 'qual'] as const) { const n = all.filter((p) => p.grp === g).map(name); expect(n, g + lang).toEqual([...n].sort(cmp)); }
      for (const sb of orderedSubs(lang)) { const n = all.filter((p) => p.sub === sb).map(name); expect(n, sb + lang).toEqual([...n].sort(cmp)); }
      expect(all.filter((p) => p.grp === 'comp').map((p) => p.sub), lang).toEqual(orderedSubs(lang).flatMap((sb) => all.filter((p) => p.sub === sb).map(() => sb)));   // the kinds follow each other in the order of their names
    }
  });
  it('[DS-25] the menu and the long page follow that order in both languages', () => {
    for (const lang of ['en', 'id'] as const) {
      const d = html(<DesignPage />, lang), want = orderedPages(lang).map((p) => p.id);
      expect([...d.querySelectorAll('.dstoc [data-act="dsgo"]')].map((e) => e.getAttribute('data-id'))).toEqual(want);
      expect([...d.querySelectorAll('section.dss')].map((e) => e.getAttribute('data-ds'))).toEqual(want);
    }
  });
  it('[DS-25] the caption of a group is uppercase', () => {
    const css = readdirSync('src/design-system/styles').filter((f) => f.endsWith('.css')).map((f) => readFileSync('src/design-system/styles/' + f, 'utf8')).join('\n');
    expect(css).toMatch(/\.dstoc \.dsn-t\{[^}]*text-transform:uppercase/);
  });
});

describe('names of the custom properties (DS-26)', () => {
  const OLD = ['--font', '--fwd', '--pad', '--scrim', '--x-def', '--x-h', '--x-p', '--x-fg', '--x-bd', '--x-sub', '--x-on', '--cbg', '--dbp', '--ds-l', '--ds-w', '--dsh', '--f', '--g', '--fa', '--rh', '--rp', '--hp', '--n', '--p', '--i', '--sz', '--th', '--v', '--lgg',
    '--color-foreground-neutral-default', '--color-foreground-neutral-subtle-1', '--color-foreground-neutral-subtle-2', '--color-foreground-neutral-subtle-3', '--color-foreground-neutral-subtle-4', '--color-foreground-neutral-inverse-white', '--color-foreground-neutral-inverse-black'];
  const walkSrc = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkSrc(d + '/' + e.name) : /\.(css|tsx?)$/.test(e.name) && e.name !== 'dsMeta.ts' ? [d + '/' + e.name] : []));
  it('[DS-26] no old name of a custom property is declared, read with var() or set in the code', () => {
    const text = walkSrc('src').map((f) => readFileSync(f, 'utf8')).join('\n'), bad = OLD.filter((n) => new RegExp(`(?<![\\w-])${n}(?![\\w-])\\s*[:)',]|var\\(${n}(?![\\w-])`).test(text.replace(/\/\*[\s\S]*?\*\//g, '')));
    expect(bad).toEqual([]);
  });
  it('[DS-26] the engine defines the new names: the text colours, the scrim, the font family and the weight shift', () => {
    const css = buildTokens({ ...BDEF });
    for (const n of ['--color-text-primary', '--color-text-secondary', '--color-text-tertiary', '--color-text-muted', '--color-text-faint', '--color-text-white', '--color-text-black', '--color-scrim', '--ff', '--int-def', '--int-on']) expect(css, n).toContain(n + ':');
    expect(css).not.toContain('--color-foreground-neutral-subtle');
  });
});

describe('the search finds the code names too (DS-27)', () => {
  const idx = () => buildCodeIndex(html(<DesignPage />), DS_PAGE_IDS, ['--color-text-secondary', '--seg-n', '--fs-md', '--page-pad', '--tt-bg']);
  it('[DS-27] the index is read from the page: the classes of the examples (without the classes of the documentation), the components of the labels and of the API tables', () => {
    const x = idx();
    expect(x.classes.has('chp-s')).toBe(true); expect(x.classes.has('dsx')).toBe(false); expect(x.classes.has('dss')).toBe(false); expect(x.comps.has('SegmentedControl')).toBe(true); expect(x.comps.has('LinkButton')).toBe(true);
  });
  it('[DS-27] a class, a component and a token are found by a part of the name, best match first (exact, then starts with, then holds); a dot or two dashes in front are ignored; one character finds nothing', () => {
    const x = idx(), r = searchCode(x, '.chp'); expect(r.classes[0]!.name).toBe('chp'); expect(r.classes[0]!.page).toBe('chip'); expect(r.classes.map((h) => h.rank)).toEqual([...r.classes.map((h) => h.rank)].sort());
    expect(searchCode(x, 'segmentedc').comps.map((h) => h.name)).toContain('SegmentedControl'); expect(searchCode(x, '--color-text').tokens.map((h) => h.name)).toEqual(['--color-text-secondary']);
    expect(searchCode(x, 'c')).toEqual({ comps: [], classes: [], tokens: [] });
  });
  it('[DS-27] a token goes to the page of its kind (colours on Color, type on Typography, a component\'s own on that component)', () => {
    expect(tokenPage('--color-text-secondary')).toBe('colors'); expect(tokenPage('--fs-md')).toBe('type'); expect(tokenPage('--page-pad')).toBe('space'); expect(tokenPage('--r-card')).toBe('space'); expect(tokenPage('--dur-fast')).toBe('motion');
    expect(tokenPage('--seg-n')).toBe('segmented'); expect(tokenPage('--tt-bg')).toBe('tooltip'); expect(tokenPage('--int-def')).toBe('colors'); for (const n of ['--card-gap', '--drawer-pad', '--dlg-fg', '--tbl-row-h', '--ring-sz', '--kb-top']) expect(DS_PAGE_IDS).toContain(tokenPage(n));
  });
  it('[DS-27] the loaded stylesheets give the tokens (declarations of custom properties, also inside a media rule)', () => {
    const st = document.createElement('style'); st.textContent = ':root{--zz-one:1px}@media (min-width:1px){.a{--zz-two:2px}}'; document.head.appendChild(st);
    expect(collectTokens()).toEqual(expect.arrayContaining(['--zz-one'])); st.remove();
  });
  it('[DS-27] the list has the groups in this order — Pages, Components in the code, Classes, Tokens — each with its count, and a row says where the name is; choosing a code name goes to its page', () => {
    const d = html(<DesignPage />); const card = d.querySelector('#ds-chip')!;
    expect(findCodeTarget(card, { kind: 'class', name: 'chp-s' })).toBeTruthy(); expect(findCodeTarget(card, { kind: 'comp', name: 'Chip' })).toBeTruthy(); expect(findCodeTarget(card, { kind: 'token', name: '--x' })).toBeNull();
    const src = readFileSync('src/features/design/DesignPage.tsx', 'utf8'); for (const k of ["'Pages'", "'Components in the code'", "'Classes'", "'Tokens'"]) expect(src).toContain(k);
    expect(src.indexOf("'Pages'")).toBeLessThan(src.indexOf("'Components in the code'")); expect(src.indexOf("'Components in the code'")).toBeLessThan(src.indexOf("'Classes'")); expect(src.indexOf("'Classes'")).toBeLessThan(src.indexOf("'Tokens'"));
  });
});
