// Rule guards: the product catalogue (PD-01 to PD-10; owner decision 2026-11-09). Ids: docs/design-system/rules-register.md. The browser rules PD-04 and PD-05 are in tests/e2e/rules/products.spec.ts. Do not weaken a test to make it pass.
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { ProductLogo } from '../../../src/design-system/components/ProductLogo';
import { chartBase } from '../../../src/design-system/adapters/chartBase';
import { buildTokens } from '../../../src/design-system/tokens/buildTokens';
import { BDEF } from '../../../src/design-system/tokens/palette';
import { createSeed } from '../../../src/domain/data/seed.ts';
import { DIRECTORY, ISSUERS, engineUsable, isUnmapped, priceSeries, returnRows, composition, DOCS_OF } from '../../../src/domain/products/directory';
import { holdersFor } from '../../../src/domain/products/holders';
import { canChangeAvail, canEditRate } from '../../../src/domain/products/state';
import { BUILTIN_SUBS, LEGACY_MAP, PRODUCT_CATS, addSubError, isMapped } from '../../../src/domain/products/taxonomy';
import { navGroups } from '../../../src/domain/roles/nav';
import { ROLE_KEYS } from '../../../src/domain/roles/roles';
import { applyPcat } from '../../../src/domain/rx/config';
import { createCatalog, PCAT_DEF } from '../../../src/domain/rx/catalog';
import { ProductsView, PRODUCTS_LIST0, type ProductsViewProps } from '../../../src/features/products/ProductsView';
import { lineOptions, returnOptions, stackOptions } from '../../../src/features/products/charts';

const CUS = createSeed().CUS;
beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); });
const noop = () => undefined;
const cv = (n: string) => '#' + (n.length * 7919).toString(16).slice(0, 6).padEnd(6, '0');
const listProps = (admin: boolean, over: Partial<ProductsViewProps> = {}): ProductsViewProps => ({
  admin, all: DIRECTORY, custom: [], ls: PRODUCTS_LIST0, cols: {}, availOf: () => true, holders: () => 3, tsz: 'md', syncAt: '2026-10-03',
  onCat: noop, onSub: noop, onField: noop, onQuery: noop, onClearQuery: noop, onFilters: noop, onCols: noop, onPage: noop, onRpp: noop, onClear: noop, onAvail: noop, onManageSubs: noop, sel: new Set<string>(), onSel: noop, onSelPage: noop, onSelAvail: noop, onSelClear: noop, onSort: noop, ...over,
});
const mount = (p: ProductsViewProps) => render(<PrefsProvider><ProductsView {...p} /></PrefsProvider>).container;

describe('products [PD-01] [PD-02]', () => {
  it('[PD-01] every role has Products & rates; an Administrator under Rules, the other roles as their own item in the group Work; only an Administrator may change the availability', () => {
    for (const r of ROLE_KEYS) {
      const items = navGroups(r).flatMap((g) => g.items.flatMap((i) => [i, ...(i.kids ?? [])]));
      expect(items.some((i) => i.k === 'catalog'), r).toBe(true);
    }
    const adm = navGroups('adm').flatMap((g) => g.items).find((i) => i.k === 'rules-g')!;
    expect(adm.kids!.some((k) => k.k === 'catalog')).toBe(true);
    for (const r of ['rm', 'sup'] as const) {
      const g = navGroups(r).find((x) => x.key === 'work')!;
      expect(g.items.some((i) => i.k === 'catalog' && !i.kids), r).toBe(true);
      expect(g.items.find((i) => i.k === 'rules')!.kids).toBeUndefined();
    }
    expect(ROLE_KEYS.filter(canChangeAvail)).toEqual(['adm']);
    const a = mount(listProps(true)); expect(a.querySelectorAll('input[role="switch"]').length).toBeGreaterThan(0); cleanup();
    const o = mount(listProps(false)); expect(o.querySelectorAll('input[role="switch"]').length).toBe(0); expect(o.querySelector('#ktbl-products .bdg')).toBeTruthy();
    expect(o.textContent).not.toContain('Manage sub classes');
  });
  it('[PD-02] rates and fees cannot be changed by any role: no edit control, no `rate` log action, a saved rate of an older version is ignored', () => {
    expect(ROLE_KEYS.some(canEditRate)).toBe(false);
    for (const admin of [true, false]) { const c = mount(listProps(admin)); expect(c.querySelectorAll('[data-pcat]').length).toBe(0); expect([...c.querySelectorAll('#ktbl-products input')].filter((i) => i.getAttribute('role') !== 'switch' && i.getAttribute('type') !== 'checkbox').length).toBe(0); cleanup(); }
    localStorage.setItem('kora.react.pcat', JSON.stringify({ 'TD-01M': { avail: false, rate: 9.9 } }));
    const cat = createCatalog(); applyPcat(cat); const td = cat.find((p) => p.code === 'TD-01M')!;
    expect(td.avail).toBe(false); expect(td.rate).toBe(4.25);
    const files = ['src/features/products', 'src/features/admin'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.tsx')).map((f) => d + '/' + f));
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/a: 'rate'/);
  });
});

describe('products [PD-03]', () => {
  it('[PD-03] nine categories with the fixed home of sub classes; the engine\'s ten products are mapped; a product the home does not know is Not mapped until the sub class is added', () => {
    expect(PRODUCT_CATS).toEqual(['mf', 'bond', 'casa', 'td', 'fx', 'stock', 'gold', 'bancas', 'credit']);
    expect(BUILTIN_SUBS.gold).toEqual(['domestic', 'global']);   // ETF Gold, DS 2.69
    expect(BUILTIN_SUBS.mf).toEqual(['moneymarket', 'fixedincome', 'balanced', 'equity']);
    expect(BUILTIN_SUBS.bond).toEqual(['sbnretail', 'sbntradable', 'corporate', 'sukuk', 'forex']);
    expect(BUILTIN_SUBS.credit).toEqual(['card', 'kta', 'mortgage', 'vehicle']);
    expect(Object.keys(LEGACY_MAP).sort()).toEqual(PCAT_DEF.map((p) => p.code).sort());
    DIRECTORY.filter((p) => p.engine).forEach((p) => expect(isUnmapped(p, [])).toBe(false));
    const nm = DIRECTORY.filter((p) => isUnmapped(p, []));
    expect(nm.length).toBeGreaterThanOrEqual(1);
    const x = nm[0]!, custom = [{ cat: x.category, code: x.sub, en: 'New', id: 'Baru' }];
    expect(isUnmapped(x, custom)).toBe(false); expect(addSubError(x.category, x.sub, 'Baru', custom)).toBe('dup'); expect(addSubError(x.category, '', 'x', [])).toBe('empty'); expect(isMapped(x.category, x.sub, [])).toBe(false);
    PRODUCT_CATS.forEach((c) => expect(DIRECTORY.filter((p) => p.category === c).length, c).toBeGreaterThanOrEqual(4));
  });
  it('[PD-03] the list has the nine tabs, a chip for all sub classes and one for Not mapped, and the Not mapped stat', () => {
    const c = mount(listProps(true));
    expect(c.querySelectorAll('.tabs [role="tab"], .tabs .tab').length).toBe(9);
    const chips = [...c.querySelectorAll('button.chp[aria-pressed]')].map((b) => b.textContent);
    expect(chips[0]).toContain('All sub classes'); expect(chips[chips.length - 1]).toContain('Not mapped'); expect(chips.length).toBe(BUILTIN_SUBS.mf.length + 2);
  });
});

describe('products [PD-15]', () => {
  it('[PD-15] the count of a tab is the number of products that pass the filters in use, and a tab with none has no count', () => {
    const all = mount(listProps(true)), nAll = all.querySelectorAll('.tabs .chp-c, .tabs .chp').length; cleanup();
    expect(nAll).toBe(9);   // no filter: every category has products, so every tab has its count
    const c = mount(listProps(true, { ls: { ...PRODUCTS_LIST0, q: 'ETF-D01', qf: 'code' } }));
    const tabs = [...c.querySelectorAll('.tabs [role="tab"], .tabs .tab')];
    expect(tabs.length).toBe(9);
    const withCount = tabs.filter((tb) => tb.querySelector('.chp-c, .chp'));
    expect(withCount.length).toBe(1);   // the open tab is Mutual fund and the code is a stock ETF: only the Stocks tab has a product, the others have no chip
    cleanup();
    const d = mount(listProps(true, { ls: { ...PRODUCTS_LIST0, q: 'GLD', qf: 'code', cat: 'gold' } }));
    const g = [...d.querySelectorAll('.tabs [role="tab"], .tabs .tab')].filter((tb) => tb.querySelector('.chp-c, .chp'));
    expect(g.map((tb) => tb.textContent)).toEqual([expect.stringContaining('4')]); expect(g[0]!.textContent).toContain('ETF Gold');
  });
  it('[PD-03] ETF Gold is a category of its own with its products, sub classes and detail', () => {
    const gold = DIRECTORY.filter((p) => p.category === 'gold');
    expect(gold.length).toBeGreaterThanOrEqual(3); gold.forEach((p) => { expect(isUnmapped(p, [])).toBe(false); expect(p.engine).toBe(false); });
  });
});

describe('products [PD-06]', () => {
  const p = DIRECTORY.find((x) => x.code === 'RDPT-D02')!;
  it('[PD-06] the holders follow the scope: an RM the own customers, a Branch Manager the team, an Administrator only the numbers (Marketing, who saw everyone with names, was removed on 2026-11-20)', () => {
    const adm = holdersFor(p, CUS, 'adm', 'Fikri Ramadhan'), all = adm, rm = holdersFor(p, CUS, 'rm', 'Andi Wijaya'), sup = holdersFor(p, CUS, 'sup', 'Yohanes Setiawan');
    expect(all.count).toBeGreaterThan(5);
    expect(adm.rows).toEqual([]); expect(adm.names).toBe(false); expect(adm.count).toBe(all.count); expect(adm.scoped).toBe(all.count); expect(adm.total).toBe(all.total);
    expect(rm.rows.every((h) => h.rm === 'Andi Wijaya')).toBe(true); expect(rm.scoped).toBeLessThan(all.scoped);
    expect(sup.scoped).toBeGreaterThanOrEqual(rm.scoped); expect(sup.scoped).toBeLessThanOrEqual(all.scoped);
    expect(holdersFor(p, CUS, 'rm', 'Andi Wijaya')).toEqual(rm);   // the same product always has the same holders
  });
});

describe('products [PD-07]', () => {
  it('[PD-07] ProductLogo: a white box with the image, three sizes, an initials fallback; the box is white in light and in dark mode', () => {
    const c = render(<ProductLogo name="Manulife AM" src="x.jpg" size="lg" />).container;
    expect(c.querySelector('.plg.plg-lg img')!.getAttribute('alt')).toBe('Manulife AM'); cleanup();
    const f = render(<ProductLogo name="Unknown Issuer" size="md" />).container; expect(f.querySelector('.plg.plg-md.plg-fb')!.textContent).toBe('UI'); expect(f.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Unknown Issuer');
    const css = readFileSync('src/design-system/styles/64-product-logo.css', 'utf8');
    expect(css).toContain('var(--color-surface-static-white)'); expect(css).toMatch(/\.plg-sm\{width:32px;height:32px/); expect(css).toMatch(/\.plg-md\{width:48px/); expect(css).toMatch(/\.plg-lg\{width:64px/);
    const t = buildTokens(BDEF, ':root', 'regular'), dk = t.slice(t.indexOf('[data-theme="dark"]'));
    expect(t).toContain('--color-surface-static-white:#ffffff'); expect(dk).not.toMatch(/--color-surface-static-white:#(?!ffffff)/);
    expect(Object.keys(ISSUERS).length).toBeGreaterThan(20);
  });
});

describe('products [PD-08]', () => {
  const p = DIRECTORY.find((x) => x.code === 'RDPT-D02')!, s = priceSeries(p, 1842.37), base = chartBase(false, cv);
  it('[PD-08] the NAV is an area line ending at the NAV, the return is paired bars, a composition adds up to 100 and is ONE stacked bar of at most four brand tones; no donut, no inline legend', () => {
    expect(s[s.length - 1]!.v).toBe(1842.37);
    const l = lineOptions(base, cv, s, 'NAV', 'en') as { chart: { type: string } }; expect(l.chart.type).toBe('area');
    const r = returnOptions(base, cv, returnRows(p, s), ['Fund', 'Benchmark']) as { series: unknown[]; chart: { type: string } }; expect(r.chart.type).toBe('bar'); expect(r.series.length).toBe(2);
    const c = composition(p); for (const g of [c.a, c.b]) { expect(Math.round(g.reduce((n, x) => n + x.pct, 0) * 10) / 10).toBe(100); const o = stackOptions(base, cv, g, (k) => k) as { chart: { stacked: boolean; stackType: string }; colors: string[] }; expect(o.chart.stacked).toBe(true); expect(o.chart.stackType).toBe('100%'); expect(o.colors.length).toBeLessThanOrEqual(4); }
    const src = readdirSync('src/features/products').filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync('src/features/products/' + f, 'utf8')).join('\n');
    expect(src).not.toMatch(/type: '(donut|pie)'|chp-legend/); expect(src).toContain('ApexChart');
    PRODUCT_CATS.forEach((cat) => expect(DOCS_OF[cat].length).toBeGreaterThanOrEqual(2));
  });
});

describe('products [PD-09]', () => {
  it('[PD-09] the engine\'s ten products keep their codes and values; the engine uses a catalogue product only when it is one of the ten and mapped', () => {
    expect(createCatalog().map((p) => [p.code, p.cat, p.avail])).toEqual([['TD-01M', 'dep', true], ['TD-03M', 'dep', true], ['RDPU-D01', 'mm', true], ['RDPT-D02', 'fif', true], ['RDC-D03', 'bal', true], ['RDS-D04', 'eq', true], ['SBR-D25', 'bond', true], ['INS-D01', 'ins', true], ['CC-D01', 'cc', true], ['PL-D01', 'loan', true]]);
    expect(PCAT_DEF.find((p) => p.code === 'TD-01M')).toMatchObject({ rate: 4.25, tax: 20, tenor: 30 }); expect(PCAT_DEF.find((p) => p.code === 'SBR-D25')).toMatchObject({ rate: 6.3, tax: 10, tenor: 730, window: 9 });
    const eng = DIRECTORY.filter((p) => p.engine); expect(eng.map((p) => p.code).sort()).toEqual(PCAT_DEF.map((p) => p.code).sort());
    DIRECTORY.filter((p) => !p.engine).forEach((p) => expect(engineUsable(p, [{ cat: p.category, code: p.sub, en: 'x', id: 'x' }])).toBe(false));
    eng.forEach((p) => expect(engineUsable(p, [])).toBe(true)); expect(DIRECTORY.find((p) => p.code === 'TD-01M')!.m.rate).toBe(4.25);
  });
});

describe('products [PD-10]', () => {
  it('[PD-10] there is no toolbar button that switches the availability of a whole category or sub class; the switch of a row and the bulk bar of the selected rows remain', () => {
    const view = readFileSync('src/features/products/ProductsView.tsx', 'utf8'), page = readFileSync('src/features/products/ProductsPage.tsx', 'utf8');
    expect(view).not.toContain('onBulk'); expect(view).not.toContain('pd.bulk.btn'); expect(page).not.toContain('BulkDialog');
    expect(view).toContain('<Switch id={\'pa-\''); expect(page).toContain('onSelAvail');
    expect(JSON.parse(readFileSync('src/i18n/en.json', 'utf8'))['pd.bulk.btn']).toBeUndefined();
  });
});

describe('drawer actions [DR-09]', () => {
  it('[DR-09] the action of a form in a drawer is in the footer (Manage sub classes: Close and "Add sub class" in the footer, not inside the body)', () => {
    const src = readFileSync('src/features/products/ProductsDrawers.tsx', 'utf8');
    const sub = src.slice(src.indexOf('export function SubsDrawer'));
    expect(sub).toMatch(/footer=\{<>[\s\S]*pd\.subs\.addBtn[\s\S]*<\/>\}>/);
    expect(sub.slice(sub.indexOf('</Drawer>') - 400)).not.toContain('pd.subs.addBtn');
  });
});

describe('preview box in a narrow drawer [DR-10]', () => {
  it('[DR-10] the rows of a preview box (`.pv > .li`, as in Reschedule) stack when the box is narrow: the date or status goes under the text, the id never breaks', () => {
    const css = readFileSync('src/design-system/styles/07-layout.css', 'utf8');
    expect(css).toMatch(/\.pv:has\(>\.li\)\{container-type:inline-size\}/); expect(css).toMatch(/@container \(max-width:480px\)\{\.pv>\.li\{display:grid/); expect(css).toMatch(/\.pv>\.li \.t>\.mut\{white-space:nowrap\}/);
  });
});

describe('third text of a card [DR-11]', () => {
  it('[DR-11] the third text of a card or list row (after the title and the second line) is softer: `var(--color-text-tertiary)`', () => {
    const css = readFileSync('src/design-system/styles/07-layout.css', 'utf8');
    expect(css).toMatch(/\.pv>\.li>\.x \.mut\{color:var\(--color-text-tertiary\)\}/);
  });
});

describe('[PD-08] the composition by asset uses the colours of the asset classes of Customer 360 (owner 2026-11-25)', () => {
  it('equity is warning, government bond brand, cash cyan, money market success, corporate bond secondary, and no two parts of a bar share a colour', async () => {
    const { ASSET_INT } = await import('../../../src/features/products/charts');
    expect(ASSET_INT).toEqual({ equity: 'warning', moneymarket: 'success', govbond: 'brand', corpbond: 'secondary', cash: 'cyan' });
    const parts = [{ k: 'govbond', pct: 40 }, { k: 'equity', pct: 35 }, { k: 'corpbond', pct: 20 }, { k: 'cash', pct: 5 }] as never;
    const o = stackOptions({} as never, (n: string) => n, parts, (k) => k, true) as { colors: string[] };
    expect(o.colors).toEqual(['--color-surface-brand-default', '--color-surface-warning-default', '--color-surface-secondary-default', '--color-surface-cyan-default']);
    expect(new Set(o.colors).size).toBe(o.colors.length);
  });
});
