// Rule guards TB-03 and TB-27 (owner decision 2026-11-14): the Pagination has the rows select with `N /page` and the count at its right, and only arrows around the page numbers, with the first and the last page always shown.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { Pagination } from '../../../src/design-system/components/Pagination';
import { pgItems } from '../../../src/domain/nav';

afterEach(() => { cleanup(); });
const show = (page: number, pages: number, extra: Partial<React.ComponentProps<typeof Pagination>> = {}) => render(<PrefsProvider><Pagination total={pages * 10} start={(page - 1) * 10} shown={10} pages={pages} page={page} rpp={10} size="md" {...extra} /></PrefsProvider>).container;

describe('Pagination (TB-03, TB-27)', () => {
  it('[TB-27] the first and the last page are always there; the current page keeps its neighbours; a gap is an ellipsis; seven pages or fewer are all shown', () => {
    expect(pgItems(2, 10)).toEqual([1, 2, 3, 'gap', 10]);
    expect(pgItems(1, 10)).toEqual([1, 2, 'gap', 10]);
    expect(pgItems(5, 10)).toEqual([1, 'gap', 4, 5, 6, 'gap', 10]);
    expect(pgItems(10, 10)).toEqual([1, 'gap', 9, 10]);
    expect(pgItems(4, 10)).toEqual([1, 2, 3, 4, 5, 'gap', 10]);   // a gap of one number (the 2) shows the number
    expect(pgItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]); expect(pgItems(1, 1)).toEqual([1]); expect(pgItems(3, 0)).toEqual([]);
    for (const pages of [8, 20, 99]) for (let p = 1; p <= pages; p++) { const it = pgItems(p, pages); expect(it[0]).toBe(1); expect(it[it.length - 1]).toBe(pages); expect(it).toContain(p); }
  });
  it('[TB-27] only the two arrows are icons: no Previous / Next text and no first / last page icon buttons; the numbers lead to their pages', () => {
    const onPage = vi.fn(), c = show(2, 10, { onPage });
    const icons = [...c.querySelectorAll('.rt .ic')].map((i) => i.textContent); expect(icons).toEqual(['chevron_left', 'chevron_right']);
    expect(c.textContent).not.toMatch(/Previous|Next/); expect(c.innerHTML).not.toMatch(/first_page|last_page/);
    expect([...c.querySelectorAll('.rt > button:not(.io)')].map((b) => b.textContent)).toEqual(['1', '2', '3', '10']);
    expect(c.querySelector('.rt .pgn-gap')!.textContent).toBe('…');
    fireEvent.click([...c.querySelectorAll('.rt button')].find((b) => b.textContent === '10')!); expect(onPage).toHaveBeenCalledWith(10);
    fireEvent.click(c.querySelector('button[aria-label="prev"]')!); expect(onPage).toHaveBeenCalledWith('prev');
    expect((show(1, 10).querySelector('button[aria-label="prev"]') as HTMLButtonElement).disabled).toBe(true);
  });
  it('[TB-03] the rows select has no visible label and reads `N /page`; the count sits next to it on the left; the navigation is on the right', () => {
    const c = show(2, 10), left = c.querySelector('.pgn > .lf')!;
    expect(left.querySelector('.mut:not(.ctr)')).toBeNull();   // no "Rows per page" label
    expect([...left.querySelectorAll('select option')].map((o) => o.textContent)).toEqual(['5 /page', '10 /page', '25 /page']);
    expect((left.querySelector('select') as HTMLSelectElement).getAttribute('aria-label')).toBeTruthy();
    expect(left.querySelector('.ctr')!.textContent).toBe('Showing 11–20 of 100'); expect(c.querySelector('.pgn > .rt')).toBeTruthy();
    expect(c.querySelectorAll('.pgn > div').length).toBe(2);
  });
  it('[TB-28] the rows per page options are 5, 10 and 25; the field reads `10 /page` but the list under it shows only the numbers; the current page keeps the soft brand style', () => {
    (window as unknown as { matchMedia: unknown }).matchMedia = (q: string) => ({ matches: true, media: q, addEventListener: () => undefined, removeEventListener: () => undefined });   // a mouse: the Select has its own list
    const c = show(2, 10), t = c.querySelector('.pgn .sl-t')!;
    expect(t.querySelector('.sl-v')!.textContent).toBe('10'); expect(t.querySelector('.suf')!.textContent).toBe('/page');
    fireEvent.click(t); expect([...document.querySelectorAll('.slp .slo > span:first-child')].map((o) => o.textContent)).toEqual(['5', '10', '25']);
    const cur = [...c.querySelectorAll('.rt > button:not(.io)')].find((b) => b.textContent === '2')!; expect(cur.className).toMatch(/b-soft/); expect(cur.className).toMatch(/i-brand/);
    (window as unknown as { matchMedia: unknown }).matchMedia = undefined;
  });
});
