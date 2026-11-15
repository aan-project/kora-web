// Rule guards of the search of the sidebar (SQ-01..SQ-04, DS 2.70, owner request 2026-11-12).
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { GlobalSearch, type SiteGroup, type SiteHit } from '../../../src/design-system/components/GlobalSearch';
import { articlesFor } from '../../../src/domain/help/articles';
import { searchSite, setPendingMark, takePendingMark } from '../../../src/domain/search';
import { ROLE_KEYS } from '../../../src/domain/roles/roles';
import { HelpRoute } from '../../../src/features/help/HelpPage';
import { translate } from '../../../src/i18n';
import { allCss, signIn } from './helpers';

const en = (k: string) => translate('en', k);
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(cleanup);

describe('search of the sidebar', () => {
  it('[SQ-01] pages and articles come from the menu and the Help Center of the role; what the role cannot open is never a result', () => {
    const rm = searchSite('opportunit', 'rm', 'en', en), adm = searchSite('problem', 'adm', 'en', en), rmP = searchSite('problem reports', 'rm', 'en', en);
    expect(rm.pages.some((p) => p.href === '#/opportunities')).toBe(true);
    expect(adm.pages.some((p) => p.href === '#/issues')).toBe(true); expect(rmP.pages.some((p) => p.href === '#/issues')).toBe(false);   // IR-10: the Administrator only
    for (const r of ROLE_KEYS) { const ids = new Set(articlesFor(r, 'en').map((a) => a.id)); searchSite('the', r, 'en', en).content.forEach((c) => expect(ids.has(c.id), r + ' ' + c.id).toBe(true)); }
    expect(searchSite('   ', 'rm', 'en', en)).toEqual({ pages: [], content: [] });
    expect(() => searchSite('(.*[', 'rm', 'en', en)).not.toThrow();   // plain text, never a pattern
    expect(searchSite('help center', 'rm', 'en', en).pages.some((p) => p.href === '#/help')).toBe(true);   // the entries of the user menu
    expect(searchSite('limit', 'rm', 'en', en).content.every((c) => c.snippet.length > 0)).toBe(true);
  });

  const groups = (q: string): SiteGroup[] => [
    { key: 'p', title: 'Pages', hits: [{ id: 'p1', icon: 'home', title: 'Limit page', href: '#/a' }, { id: 'p2', icon: 'home', title: 'Another limit', href: '#/b' }].filter((h) => h.title.toLowerCase().includes(q.toLowerCase())) },
    { key: 'c', title: 'Content', hits: [{ id: 'c1', icon: 'article', title: 'Article', sub: 'The limit of an order', href: '#/c' }].filter((h) => (h.title + h.sub).toLowerCase().includes(q.toLowerCase())) },
  ];
  function Host({ onGo }: { onGo: (h: SiteHit) => void }) {
    const [q, setQ] = useState('');
    return <PrefsProvider><div className="sb"><GlobalSearch id="sq" q={q} groups={groups(q)} label="Search" placeholder="Search…" noneTitle="none" noneDesc="try" clearLabel="Clear" onQuery={setQ} onGo={onGo} /></div></PrefsProvider>;
  }
  it('[SQ-02] results in groups with counts, the first chosen, Up / Down and Enter, Esc closes then empties, "/" focuses, the matches are marked, no result is an empty state', () => {
    const go = vi.fn(); const { container } = render(<Host onGo={go} />);
    const input = container.querySelector('#sq') as HTMLInputElement;
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true })); expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: 'limit' } });
    const pop = document.querySelector('.pop.upop.gs-p')!; expect(pop).toBeTruthy();
    expect([...pop.querySelectorAll('.grpt')].map((g) => g.textContent)).toEqual(['Pages · 2', 'Content · 1']);
    expect(pop.querySelectorAll('mark').length).toBeGreaterThanOrEqual(3);
    expect(pop.querySelector('.gs-i.on')!.textContent).toContain('Limit page');
    fireEvent.keyDown(input, { key: 'ArrowDown' }); expect(pop.querySelector('.gs-i.on')!.textContent).toContain('Another limit');
    fireEvent.keyDown(input, { key: 'ArrowUp' }); fireEvent.keyDown(input, { key: 'ArrowUp' }); expect(pop.querySelector('.gs-i.on')!.textContent).toContain('Article');
    fireEvent.keyDown(input, { key: 'Enter' }); expect(go).toHaveBeenCalledTimes(1); expect(go.mock.calls[0]![0].id).toBe('c1');
    fireEvent.focus(input); fireEvent.change(input, { target: { value: 'limit' } });
    fireEvent.keyDown(input, { key: 'Escape' }); expect(document.querySelector('.gs-p')).toBeNull(); expect(input.value).toBe('limit');
    fireEvent.keyDown(input, { key: 'Escape' }); expect(input.value).toBe('');
    fireEvent.change(input, { target: { value: 'zzz' } }); expect(document.querySelector('.gs-p .state, .gs-p [class*="empty"]')).toBeTruthy(); expect(document.querySelector('.gs-i')).toBeNull();
    const css = allCss(); expect(css).toMatch(/\.gs-l\{[^}]*overflow-y:auto/); expect(css).toMatch(/\.gs-g\{position:sticky;top:0/); expect(css).toMatch(/\.pop\.upop\.gs-p\{[^}]*bottom:auto/); expect(css).not.toMatch(/\.ssf\{/); expect(document.querySelector('.ssf')).toBeNull();   // no hint line under the list
    expect(readFileSync('src/design-system/components/GlobalSearch.tsx', 'utf8')).toMatch(/maxHeight: `calc\(100vh - /);   // the height stops at the edge of the window
  });

  it('[SQ-03] a content result opens the article with the word marked and a chip; the x takes the marks away; the word is taken once', () => {
    expect(takePendingMark()).toBe(''); setPendingMark('  order '); expect(takePendingMark()).toBe('order'); expect(takePendingMark()).toBe('');
    signIn('rm');
    const a = articlesFor('rm', 'en').find((x) => /order|request|customer/i.test(x.body))!; const word = /order/i.test(a.body) ? 'order' : /request/i.test(a.body) ? 'request' : 'customer';
    setPendingMark(word);
    const { container } = render(<PrefsProvider><SessionProvider><HelpRoute id={a.id} /></SessionProvider></PrefsProvider>);
    expect(container.querySelectorAll('.abd mark.sqm').length).toBeGreaterThan(0); expect(container.querySelector('.abd mark.sqm.cur')).toBeTruthy();
    const chip = container.querySelector('.hcq .rw .chp-c, .hcq .rw .chp')!; expect(chip.textContent).toContain(word);
    fireEvent.click(chip.querySelector('button')!); expect(container.querySelectorAll('.abd mark.sqm')).toHaveLength(0);
  });

  it('[SQ-04] the field sits between the logo and the menu, hidden in the collapsed rail until it expands, the popover is as wide as the screen on a phone, and the component has its example on the Design page', () => {
    const shell = readFileSync('src/app/shell/AppShell.tsx', 'utf8');
    expect(shell.indexOf('<SidebarSearch />')).toBeGreaterThan(shell.indexOf('className={`brandrow')); expect(shell.indexOf('<SidebarSearch />')).toBeLessThan(shell.indexOf('<SideNav role'));
    const css = allCss(); expect(css).toMatch(/\.shell\.coll \.sb \.gs\{display:none\}/); expect(css).toMatch(/\.shell\.mnav \.sb \.gs\{display:block\}/); expect(css).toMatch(/\.shell\.coll:not\(\.nohov\) \.sb:hover \.gs/); expect(css).toMatch(/@media\(max-width:640px\)\{\.pop\.upop\.gs-p\{left:8px!important/);
    expect(readFileSync('src/features/design/FormSections.tsx', 'utf8')).toContain('<GlobalSearch');
  });
});
