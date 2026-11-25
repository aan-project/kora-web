// Rule guards: the second revision of 2026-11-09 (TB-08 bulk bar on its own row, TB-19 links of a table, CH-10 chip text, WG-01 delta colours, DR-08 split rows, PD-12 product detail, PD-04 Available on the right). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DetailRow } from '../../../src/design-system/components/Card';
import { DetailItem, DetailList } from '../../../src/design-system/components/DetailList';
import { deltaModel, intentOfDir } from '../../../src/domain/widgets';
import { DIRECTORY } from '../../../src/domain/products/directory';
import { ProductDetailView, type ProductDetailProps } from '../../../src/features/products/ProductDetailView';

const css = readdirSync('src/design-system/styles').filter((f) => f.endsWith('.css')).map((f) => readFileSync('src/design-system/styles/' + f, 'utf8')).join('\n').replace(/calc\((\d+) \+ var\(--fw-shift,0\)\)/g, '$1');
const rule = (sel: string) => { const i = css.indexOf(sel + '{'); expect(i, sel).toBeGreaterThan(-1); return css.slice(i, css.indexOf('}', i)); };
beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); });
const noop = () => undefined;
const detail = (code: string, admin: boolean): HTMLElement => {
  const p = DIRECTORY.find((x) => x.code === code)!;
  const props: ProductDetailProps = { p, admin, on: true, custom: [], period: '1Y', holders: { rows: [], count: 0, total: 0, scoped: 0, scopedTotal: 0, names: false } as never, hl: { q: '', page: 1, rpp: 5 }, onPeriod: noop, onDoc: noop, onAvail: noop, onHQuery: noop, onHPage: noop, onHRpp: noop, onBack: noop };
  return render(<PrefsProvider><ProductDetailView {...props} /></PrefsProvider>).container;
};

describe('second revision 2026-11-09', () => {
  it('[TB-19] a link in a table is neutral, no underline; the Audit log title is an a, not a button', () => {
    const r = css.slice(css.indexOf('.tw a:not(.btn)')); expect(r.slice(0, r.indexOf('}'))).toMatch(/color:var\(--color-text-primary\);text-decoration:none/);
    const lv = readFileSync('src/features/log/LogViews.tsx', 'utf8'); expect(lv).toContain('<a href="#/audit" className="alog-lk"'); expect(lv).not.toContain('<button type="button" className="alog-lk"');
    expect(rule('.alog-lk')).not.toContain('brand');
  });
  it('[CH-10] a Chip that is not selected reads subtle-4', () => {
    expect(rule('.chp')).toContain('color:var(--color-text-secondary)'); expect(css).toMatch(/\.chp\.on\{[^}]*color:var\(--color-foreground-brand-strong\)/);
  });
  it('[WG-01] up is green and down is red for every widget; the old `good` argument does not change it', () => {
    expect(deltaModel(5, 'en', -1).intent).toBe('success'); expect(deltaModel(-5, 'en', -1).intent).toBe('danger'); expect(deltaModel(0, 'en').intent).toBe('neutral');
    expect(intentOfDir(1, -1)).toBe('success'); expect(intentOfDir(-1, -1)).toBe('danger');
  });
  it('[DR-08] the DetailList layout rows (was DR split): label left, value right, a line under each row; a group has its own line under the title', () => {
    const c = render(<DetailList layout="rows"><DetailItem label="L">V</DetailItem></DetailList>).container; expect(c.querySelector('.dl-rows > .dl-row')).toBeTruthy(); cleanup(); expect(render(<DetailRow label="L">V</DetailRow>).container.querySelector('.dl-row')).toBeNull();
    expect(rule('.dl-row')).toMatch(/display:flex;align-items:center;justify-content:space-between/); expect(rule('.dl-row')).toContain('border-bottom:1px solid'); expect(css).toContain('.dl-rows>.grpt{margin:0;padding-bottom:8px}');
  });
  it('[PD-12] the detail: title Product detail, name next to the logo, Availability card first in the right column, no select in Documents, Key information as split rows, the note under it, the period under the chart', () => {
    const c = detail('RDPT-D02', true);
    expect(c.querySelector('h1')!.textContent).toBe('Product detail'); expect(c.querySelector('.c3m > .card.odp:first-child .odh h2')!.textContent).toBe('Fixed Income Fund D02'); expect(c.querySelector('.c3m > .card.odp .odh > .plg')).toBeTruthy(); expect(c.querySelector('.c3m > .card.odp .odh .odav')).toBeNull(); expect(c.querySelector('.c3m > .card.odp .odh .c3sub')!.textContent).toBe('RDPT-D02 · Manulife AM'); expect(c.querySelectorAll('.c3m > .card.odp .odbdg > *').length).toBe(3); expect([...c.querySelectorAll('.c3m .sect > .secth')].map((x) => x.querySelector('h2')?.textContent)).toContain('NAV per unit');   // CD-32: the title is above the card;   // PD-16: the cards are in the tab Overview, under the head and the tabs
    const cards = [...c.querySelectorAll('.odside > .card')].map((x) => x.querySelector('h2')!.textContent); expect(cards).toEqual(['Availability', 'Documents', 'Disclaimers']); expect(c.querySelector('.c3l .card h2')!.textContent).toBe('Key information');   // PD-16 (owner 2026-11-23): Key information is the left column; PD-14: Documents
    const av = c.querySelector('.odside > .card')!; expect(av.querySelector('.dl-row')!.textContent).toContain('Available for recommendation'); expect(av.querySelector('input[role="switch"]#pd-avail')).toBeTruthy();
    const docs = c.querySelectorAll('.odside > .card')[1]!; expect(docs.querySelectorAll('select').length).toBe(0); expect(docs.querySelectorAll('.li').length).toBe(4); expect(docs.querySelectorAll('.li button[aria-expanded="false"]').length).toBeGreaterThan(0);
    const key = c.querySelector('.c3l .card')!; expect([...key.querySelectorAll('[role="tab"]')].map((x) => x.textContent)).toEqual(['Product', 'Size', 'Transaction', 'Fees']); expect(key.querySelectorAll('.dl-rows').length).toBe(1); expect(key.querySelectorAll('.dl-row').length).toBe(7); expect(key.querySelector('.grpt')).toBeNull();
    fireEvent.click(key.querySelectorAll('[role="tab"]')[3]!); expect(key.querySelectorAll('.dl-row').length).toBe(6);   // five fees and, for this fund, the early redemption fee (PD-14)
    expect(key.textContent).toContain('Early redemption fee'); expect(key.textContent).toContain('Subscription fee'); expect(key.textContent).not.toContain('Issuer');
    const hd = c.querySelector('.c3m > .card.odp')!; expect(hd.lastElementChild!.className).toBe('odnx none'); expect(hd.lastElementChild!.querySelector('.mut')!.textContent).toMatch(/^Synced 03 Oct 2026 from the /); expect(hd.querySelector('.odh .m')!.textContent).not.toContain('Synced');
    expect(css).toContain('.odh .m{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}'); expect(css).toContain('.odh .c3sub{overflow-wrap:anywhere}'); expect(css).toMatch(/\.dl-row>div\{min-width:0;overflow-wrap:anywhere;/);
    const trend = [...c.querySelectorAll('.sect')].find((x) => x.querySelector('.secth h2')?.textContent === 'NAV per unit')!;   // CD-32: the title is above the card
     expect(trend.querySelector('.ch [role="radiogroup"], .ch .seg')).toBeNull(); expect(trend.querySelector('.cb [aria-label="Period"], .cb .segt, .cb [role="radiogroup"]')).toBeTruthy();
    fireEvent.click([...c.querySelectorAll('.c3m [role="tab"]')].find((x) => x.textContent!.startsWith('Composition'))!);   // PD-16: the composition is on its own tab
    const comp = [...c.querySelectorAll('.sect')].find((x) => x.querySelector('.secth h2')?.textContent === 'Portfolio composition')!; /* CD-32 */ expect(comp.querySelector('.cb.flush .pc2')!.children.length).toBe(2); expect(comp.querySelector('.pdtop table')).toBeTruthy(); expect(comp.querySelector('.pcf')!.textContent).toContain('As of');
    cleanup(); const o = detail('RDPT-D02', false); expect(o.querySelector('#pd-avail')).toBeNull(); expect(o.querySelector('.odside > .card .bdg')).toBeTruthy();
  });
  it('[WG-02] the header of a card has 16px padding', () => {
    expect(css).toMatch(/\.ch\{display:flex;[^}]*padding:16px 16px;/);
  });
  it('[TB-20] a long name in a table cell: at most 320px, the middle cut with an ellipsis, the last word stays', () => {
    expect(css).toContain('.tcl{display:flex;align-items:center;gap:8px;max-width:320px;min-width:0}');
    expect(css).toContain('.mid-s{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'); expect(css).toMatch(/\.mid-e\{flex:none;[^}]*white-space:pre\}/);
    expect(readFileSync('src/features/shared/midText.tsx', 'utf8')).toContain('export const midText'); expect(readFileSync('src/features/products/ProductsView.tsx', 'utf8')).toContain("from '../shared/midText'");
  });
  it('[TB-20] the last word is not cut while the box has room: its cap is the whole box, not half of it (a name that fits is shown whole)', () => {
    expect(css).toMatch(/\.mid-e\{flex:none;max-width:100%;/); expect(css).not.toMatch(/\.mid-e\{[^}]*max-width:50%/);
  });
  it('[TB-21] the tabs of every list page are in .srtabs, with no margin under them (owner 2026-11-25); the tabs of Key information are segmented', () => {
    expect(css).not.toMatch(/\.srtabs\{[^}]*margin-bottom/);
    for (const f of ['admin/UsersView', 'rules/RulesListView', 'products/ProductsView']) expect(readFileSync('src/features/' + f + '.tsx', 'utf8')).toContain('className="srtabs"');
    expect(readFileSync('src/features/activities/ActListView.tsx', 'utf8')).not.toContain('<Tabs');   // Activities has no tabs since 2.46: one list, the status cards narrow it
    expect(readFileSync('src/features/products/ProductDetailView.tsx', 'utf8')).toContain('variant="seg" size="sm" onChange={setKt}');
    const c = detail('RDPT-D02', true); expect(c.querySelector('.c3l .card .srtabs .tabs.t-seg')).toBeTruthy();
    expect(css).toMatch(/\.odh h2\{[^}]*font-weight:600/); expect(css).toMatch(/\.c3id h2\{[^}]*font-weight:600/);
  });
});
