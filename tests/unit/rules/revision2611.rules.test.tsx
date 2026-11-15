// Rule guards: the revision of 2026-11-09 (TB-18 tables, TH-13 weights, PR-06 no prototype or demo hints, PD-11 two decimals). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DIRECTORY } from '../../../src/domain/products/directory';
import { fmtVal } from '../../../src/features/products/format';
import { PRODUCTS_LIST0, ProductsView, type ProductsViewProps } from '../../../src/features/products/ProductsView';
import { sortBy, sortTh, toggleSort } from '../../../src/features/products/sort';
import { dictionaries } from '../../../src/i18n';

const css = readdirSync('src/design-system/styles').filter((f) => f.endsWith('.css')).map((f) => readFileSync('src/design-system/styles/' + f, 'utf8')).join('\n').replace(/calc\((\d+) \+ var\(--fw-shift,0\)\)/g, '$1');
beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); });
const noop = () => undefined;
const props = (admin: boolean): ProductsViewProps => ({ admin, all: DIRECTORY, custom: [], ls: PRODUCTS_LIST0, cols: {}, availOf: () => true, holders: () => 3, tsz: 'md', syncAt: '2026-10-03', onCat: noop, onSub: noop, onField: noop, onQuery: noop, onClearQuery: noop, onFilters: noop, onCols: noop, onPage: noop, onRpp: noop, onClear: noop, onAvail: noop, onManageSubs: noop, sel: new Set<string>(), onSel: noop, onSelPage: noop, onSelAvail: noop, onSelClear: noop, onSort: noop });
const mount = (p: ProductsViewProps) => render(<PrefsProvider><ProductsView {...p} /></PrefsProvider>).container;

describe('revision 2026-11-09 [TB-18]', () => {
  it('[TB-18] 12px above and below in every cell, the frozen cells above the scrolled content, Available frozen on the right', () => {
    expect(css).toMatch(/\.tw th,\.tw td\{padding:12px 16px;/); expect(css).not.toMatch(/var\(--tbl-row-pad/); expect(css).not.toMatch(/padding-top:var\(--tbl-head-pad/);
    for (const sel of ['.tw .fl{', '.tw .fr{', '.tw .ck{']) { const i = css.indexOf(sel); expect(i, sel).toBeGreaterThan(-1); expect(css.slice(i, css.indexOf('}', i)), sel).toContain('z-index:1'); }
    expect(css).toContain('.tw .fr.fa{right:var(--frozen-r');
  });
  it('[TB-18] sorting: the first click ascending, the second descending, the third clears; numbers as numbers, text by the language, a missing value last, stable', () => {
    expect(toggleSort(null, 'a')).toEqual({ k: 'a', dir: 'asc' }); expect(toggleSort({ k: 'a', dir: 'asc' }, 'a')).toEqual({ k: 'a', dir: 'desc' }); expect(toggleSort({ k: 'a', dir: 'desc' }, 'a')).toBeNull(); expect(toggleSort({ k: 'a', dir: 'desc' }, 'b')).toEqual({ k: 'b', dir: 'asc' });
    const rows = [{ n: 'b', v: 10 }, { n: 'a', v: 2 }, { n: 'c', v: null }, { n: 'd', v: 2 }], get = (r: { n: string; v: number | null }, k: string) => (k === 'v' ? r.v : r.n);
    expect(sortBy(rows, { k: 'v', dir: 'asc' }, get, 'en').map((r) => r.n)).toEqual(['a', 'd', 'b', 'c']); expect(sortBy(rows, { k: 'v', dir: 'desc' }, get, 'en').map((r) => r.n)).toEqual(['b', 'a', 'd', 'c']);
    expect(sortBy(rows, { k: 'n', dir: 'asc' }, get, 'en').map((r) => r.n)).toEqual(['a', 'b', 'c', 'd']); expect(sortBy(rows, null, get, 'en')).toEqual(rows);
    const th = render(<table><thead><tr>{sortTh('X', 'x', { k: 'x', dir: 'desc' }, noop, 'num')}</tr></thead></table>).container.querySelector('th')!;
    expect(th.getAttribute('aria-sort')).toBe('descending'); expect(th.className).toContain('dt-ordering-desc'); expect(th.className).toContain('num');
  });
  it('[TB-18] the list: every column of the table has a sortable header; an Administrator has the checkbox and product columns frozen on the left and Available frozen on the right, next to the action column (PD-04)', () => {
    const o = mount(props(false)); const ths = [...o.querySelectorAll('#ktbl-products thead th')]; expect(ths.filter((t) => t.getAttribute('aria-sort')).length).toBe(ths.length - 1);   // all but the action column
    cleanup(); const a = mount(props(true)); const t = a.querySelector('#ktbl-products')!;
    expect(t.querySelector('thead th.ck input[type="checkbox"]')).toBeTruthy(); expect(t.querySelectorAll('tbody td.ck input[type="checkbox"]').length).toBeGreaterThan(5);
    const hs = [...t.querySelectorAll('thead th')]; expect(hs[hs.length - 2]!.className).toContain('fa'); expect(hs[hs.length - 2]!.textContent).toContain('Available'); expect(hs[hs.length - 1]!.className).toContain('fr');
    expect(t.querySelectorAll('tbody td.fr.fa input[role="switch"]').length).toBeGreaterThan(5); expect(t.querySelectorAll('tbody td.fr.fa .swi .sr-only').length).toBeGreaterThan(5); expect(t.querySelector('tbody td.fr.fa .swi')!.textContent).toBe('Available');   // the text stays the accessible name; no text is drawn beside the switch
    expect(a.querySelector('.sec .tabs')).toBeTruthy(); expect(a.querySelector('.sec [role="group"]')).toBeTruthy();
  });
  it('[TB-18] ticking rows shows the bar with the two actions (its own row, TB-08)', () => {
    const c = mount({ ...props(true), sel: new Set(['RDPU-D01', 'RDPT-D02']) }); const b = c.querySelector('.tb .bulk')!;
    expect(b.textContent).toContain('2 selected'); expect(b.textContent).toContain('Make available'); expect(b.textContent).toContain('Make unavailable');
  });
});

describe('revision 2026-11-09 [TH-13]', () => {
  it('[TH-13] no font-weight 600 in the style files except an h2 (TH-14), the title of the hero and the heading of a Help Center topic; the bold class is 500', () => {
    const all = [...css.matchAll(/([^{}]+)\{[^{}]*font-weight:600[^{}]*\}/g)].map((m) => m[1]!.trim());
    for (const sel of all) expect(/(^|[\s>,+~])h2\b/.test(sel) || ['.dshero-t', '.hcbh h3'].includes(sel), sel).toBe(true);   // 2.62 (owner decision 2026-11-11): every h2 is 600, the hero title and the topic heading too expect(css).toMatch(/\.fw6\{font-weight:500\}/);
  });
});

describe('revision 2026-11-09 [PR-06]', () => {
  it('[PR-06] the removed hints are gone from the dictionaries and from the screens; the scenario feature is untouched', () => {
    for (const lang of ['en', 'id'] as const) {
      const d = dictionaries[lang] as Record<string, string>;
      for (const k of ['ah.dqNote', 'lg.p.r5', 'role.note', 'sr.mon.sim', 'sr.res.simS', 'sr.rd.note', 'pm.dq.4']) expect(d[k], `${lang} ${k}`).toBeUndefined();
      for (const k of ['users.note', 'sub.users', 'um.pm.hint', 'rp.noSched', 'hr.adm.catQ', 'hr.adm.allAv', 'c3.asof', 'pf.simT', 'um.g.usersD', 'pd.det.note', 'pd.doc.demo']) expect(d[k], `${lang} ${k}`).not.toMatch(/prototype|prototipe|demo/i);
      expect(d['qa.label']).toBeTruthy();
    }
    const files = ['src/features', 'src/app'].flatMap((d) => (readdirSync(d, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx')).map((f) => d + '/' + f));
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/<Prov k="demo"/);
  });
});

describe('revision 2026-11-09 [PD-11]', () => {
  it('[PD-11] percentages with decimals show two digits', () => {
    const p = DIRECTORY.find((x) => x.code === 'RDPT-D02')!, t = (k: string) => k;
    expect(fmtVal(p, 'r1m', 'pcts', 'en', t)).toMatch(/^\+\d+\.\d{2}%$/); expect(fmtVal(p, 'feeMgmt', 'pct', 'en', t)).toMatch(/^\d+\.\d{2}%$/); expect(fmtVal(p, 'r1y', 'pcts', 'id', t)).toMatch(/^\+\d+,\d{2}%$/);
    const src = readFileSync('src/features/products/charts.ts', 'utf8'); expect(src.match(/toFixed\(2\)/g)!.length).toBeGreaterThanOrEqual(4);
    expect(readFileSync('src/features/products/ProductDetailView.tsx', 'utf8')).toContain('num(x.w, 2, lang)');
  });
});
