// Rule guards: the revision of 2026-11-11 (PD-14 product detail: chart variants, Key information, order of the right column; BD-14 the segment badge; TB-23 the second line of a table cell). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { candles, DIRECTORY, priceSeries, returnRows } from '../../../src/domain/products/directory';
import { KEY_INFO } from '../../../src/domain/products/columns';
import { candleOptions, returnSplineOptions } from '../../../src/features/products/charts';
import { chartBase } from '../../../src/design-system/adapters/chartBase';
import { ProductDetailView, type ProductDetailProps } from '../../../src/features/products/ProductDetailView';

const css = readdirSync('src/design-system/styles').filter((f) => f.endsWith('.css')).map((f) => readFileSync('src/design-system/styles/' + f, 'utf8')).join('\n');
beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); });
const noop = () => undefined;
const detail = (code: string, holders: unknown = { rows: [], count: 0, total: 0, scoped: 0, scopedTotal: 0, names: false }): HTMLElement => {
  const p = DIRECTORY.find((x) => x.code === code)!;
  const props: ProductDetailProps = { p, admin: true, on: true, custom: [], period: '1Y', holders: holders as never, hl: { q: '', page: 1, rpp: 5 }, onPeriod: noop, onDoc: noop, onAvail: noop, onHQuery: noop, onHPage: noop, onHRpp: noop, onBack: noop };
  return render(<PrefsProvider><ProductDetailView {...props} /></PrefsProvider>).container;
};
const cv = () => '#336699';
const stock = DIRECTORY.find((x) => x.category === 'stock')!;

describe('product detail 2026-11-11', () => {
  it('[PD-14] the right column is Availability, Key information, Documents (Documents under Key information), then the note', () => {
    const c = detail('RDPT-D02'); expect([...c.querySelectorAll('.odside > .card')].map((x) => x.querySelector('h2')!.textContent)).toEqual(['Availability', 'Key information', 'Documents', 'Disclaimers']);
  });
  it('[PD-14] Key information names the asset class and, in its own row, the sub class (no "Mutual fund · Money market" in one row); the label is "Asset class"', () => {
    const c = detail('RDPU-D01'), key = c.querySelectorAll('.odside > .card')[1]!, rows = [...key.querySelectorAll('.dl-row')].map((r) => [r.children[0]!.textContent, r.children[1]!.textContent]);
    expect(rows[0]).toEqual(['Asset class', 'Mutual fund']); expect(rows[1]).toEqual(['Sub class', 'Money market']); expect(key.textContent).not.toContain('Category');
  });
  it('[PD-14] an early redemption or sale fee row exists only for some funds and bonds ("x% if redeemed or sold within n days"), never for the others', () => {
    const withFee = DIRECTORY.filter((p) => p.m.earlyRed != null || p.m.earlySell != null), without = DIRECTORY.filter((p) => p.category === 'mf' && p.m.earlyRed == null);
    expect(withFee.length).toBeGreaterThan(0); expect(without.length).toBeGreaterThan(0); expect(withFee.every((p) => p.category === 'mf' || p.category === 'bond')).toBe(true);
    expect(JSON.stringify(KEY_INFO.mf)).toContain('earlyRed'); expect(JSON.stringify(KEY_INFO.bond)).toContain('earlySell');
    const f = withFee.find((p) => p.category === 'mf')!, c = detail(f.code); fireEvent.click([...c.querySelectorAll('.odside [role="tab"]')].find((x) => x.textContent === 'Fees')!);
    expect(c.querySelector('.odside')!.textContent).toMatch(/Early redemption fee[\d.]+% if redeemed or sold within (30|90|180) days/);
    cleanup(); const n = detail(without[0]!.code); fireEvent.click([...n.querySelectorAll('.odside [role="tab"]')].find((x) => x.textContent === 'Fees')!); expect(n.querySelector('.odside')!.textContent).not.toContain('Early redemption fee');
  });
  it('[PD-14] Return by period has an icon switch (SegmentedControl, icon only, each option has a name) with the variant Spline Area; the chart is an area (CT-01: straight lines like the Opportunity trend) with two series', () => {
    const c = detail('RDPT-D02'), sw = c.querySelector('#pd-rtype')!; expect(sw.getAttribute('role')).toBe('radiogroup'); const o = [...sw.querySelectorAll('button')];
    expect(o).toHaveLength(2); expect(o.map((b) => b.textContent)).toEqual(['bar_chart', 'area_chart']); expect(o.map((b) => b.getAttribute('aria-label'))).toEqual(['Bar chart', 'Spline area chart']); expect(o[0]!.getAttribute('aria-checked')).toBe('true');
    const p = DIRECTORY.find((x) => x.code === 'RDPT-D02')!, rows = returnRows(p, priceSeries(p, 1500)), opt = returnSplineOptions(chartBase(false, cv), cv, rows, ['A', 'B']) as { chart: { type: string }; stroke: { curve: string }; series: unknown[] };
    expect(opt.chart.type).toBe('area'); expect(opt.stroke.curve).toBe('straight');   // CT-01 (owner 2026-11-17): the line charts are straight like the Opportunity trend expect(opt.series).toHaveLength(2);
  });
  it('[PD-14] the price of a stock has an icon switch with the variant Candlestick + Bar (candles with the volume as bars); a fund has no such switch', () => {
    const c = detail(stock.code), sw = c.querySelector('#pd-ptype')!; expect([...sw.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['area_chart', 'candlestick_chart']); expect([...sw.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Area chart', 'Candlestick and volume chart']);
    const s = priceSeries(stock, 5000), cd = candles(stock, s); expect(cd).toHaveLength(s.length); expect(cd.every((k) => k.h >= Math.max(k.o, k.c) && k.l <= Math.min(k.o, k.c) && k.vol > 0)).toBe(true); expect(candles(stock, s)).toEqual(cd);
    const opt = candleOptions(chartBase(false, cv), cv, cd, ['Price', 'Volume'], 'en') as { series: { type: string; data: { y: unknown }[] }[] }; expect(opt.series.map((x) => x.type)).toEqual(['candlestick', 'bar']); expect(Array.isArray(opt.series[0]!.data[0]!.y)).toBe(true); expect(typeof opt.series[1]!.data[0]!.y).toBe('number');
    cleanup(); expect(detail('RDPT-D02').querySelector('#pd-ptype')).toBeNull();
  });
  it('[PD-14] an icon-only option of the SegmentedControl has no margin on its icon', () => { expect(css).toMatch(/\.sgc-o\.ico \.ic\{margin-right:0\}/); });
});

describe('segments and the second line of a table 2026-11-11', () => {
  it('[BD-14] the segment of a customer is the segment Badge in every table (the holders of a product too), never a Chip', () => {
    const c = detail('RDPT-D02', { rows: [{ cid: 'CUS-0001', name: 'Budi Santoso', seg: 'Priority', rm: 'Andi Wijaya', units: 10, value: 1e6, since: '2026-01-01' }], count: 1, total: 1e6, scoped: 1, scopedTotal: 1e6, names: true });
    const td = [...c.querySelectorAll('tbody tr td')].find((x) => x.textContent!.includes('Priority'))!; expect(td.querySelector('.bdg')).toBeTruthy(); expect(td.querySelector('.chp')).toBeNull();
  });
  it('[TB-23] the line under the main text of a table cell (a code, an id, a date) is --fs-xs, also when the cell holds a logo next to the text (.tcl)', () => {
    expect(css).toMatch(/\.tw td>\.mut,\.tw \.tcl \.mut\{margin-top:4px;font-size:var\(--fs-xs\)\}/);
  });
});
