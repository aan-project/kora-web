// Rule guards: the date range next to the period of the price chart in the product detail (PD-13; owner suggestion 2026-11-10). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DateField } from '../../../src/design-system/components/Pickers';
import { SegmentedControl } from '../../../src/design-system/components/SegmentedControl';
import { DIRECTORY, priceSeries, sliceRange } from '../../../src/domain/products/directory';

describe('the date range of the price chart [PD-13]', () => {
  const p = DIRECTORY.find((x) => x.code === 'RDPU-D01')!, s = priceSeries(p, 1158.67);
  it('[PD-13] a range keeps the points from its first to its last day; fewer than two points give the two that end at the last day', () => {
    const a = s[10]!.d, b = s[20]!.d, r = sliceRange(s, a, b); expect(r[0]!.d).toBe(a); expect(r[r.length - 1]!.d).toBe(b); expect(r.length).toBe(11);
    const one = sliceRange(s, s[30]!.d, s[30]!.d); expect(one).toHaveLength(2); expect(one[1]!.d).toBe(s[30]!.d);
    const none = sliceRange(s, '2099-01-01', '2099-02-01'); expect(none).toHaveLength(2); expect(none[1]).toBe(s[s.length - 1]);
    expect(sliceRange(s, '1990-01-01', '1990-02-01')).toHaveLength(2);
  });
  it('[PD-13] with a range chosen no period is selected (the thumb is hidden); choosing a period clears the range and the field', () => {
    const on = renderToStaticMarkup(<PrefsProvider><SegmentedControl id="x" items={[['a', 'A'], ['b', 'B']]} val="a" /></PrefsProvider>), off = renderToStaticMarkup(<PrefsProvider><SegmentedControl id="x" items={[['a', 'A'], ['b', 'B']]} val="" /></PrefsProvider>);
    expect(on).not.toContain(' hidden=""'); expect(off).toContain(' hidden=""'); expect(off).not.toContain('aria-checked="true"');
    const src = readFileSync('src/features/products/ProductDetailView.tsx', 'utf8');
    expect(src).toContain("val={rng ? '' : a.period}"); expect(src).toContain('setRng(null); setRk((n) => n + 1);'); expect(src).toContain('<DateField key={rk} id="pd-range" mode="range"'); expect(src).toContain('sliceRange(series, rng.from, rng.to)');
  });
});

describe('the days of the calendar [FM-15]', () => {
  it('[FM-15] a day of the calendar takes no rule of a form control or a section that shares its class name: no padding of its own, and `.rs` (range start) is only for the sections of the Home rail', () => {
    const form = readFileSync('src/design-system/styles/45-form-kit.css', 'utf8'), prof = readFileSync('src/design-system/styles/09-profile-drawer.css', 'utf8');
    expect(form).toMatch(/\.dpd\{height:36px;padding:0;/);   // `.dpd.sel` (the chosen day) met `.sel{padding:0 32px 0 12px}` of the Select and the column grew
    expect(prof).toContain('div.rs{display:flex;'); expect(prof).toContain('div.rs:last-child{border-bottom:0}'); expect(prof).not.toMatch(/(^|\n)\.rs\{display:flex/);
  });
});

describe('a date field at the right edge [FM-14]', () => {
  it('[FM-14] `end` puts the popover to the left of the field; the default is unchanged; the price chart range uses it', () => {
    const def = renderToStaticMarkup(<PrefsProvider><DateField id="d" mode="range" /></PrefsProvider>), end = renderToStaticMarkup(<PrefsProvider><DateField id="d" mode="range" end /></PrefsProvider>);
    expect(def).not.toContain('fdt end'); expect(end).toContain('fld fdt end');
    expect(readFileSync('src/design-system/styles/45-form-kit.css', 'utf8')).toContain('.fld.end .fpop{left:auto;right:0}');
    expect(renderToStaticMarkup(<PrefsProvider><DateField id="d" up /></PrefsProvider>)).toContain('fld fdt up'); expect(readFileSync('src/design-system/styles/45-form-kit.css', 'utf8')).toContain('.fld.up .fpop{top:auto;bottom:100%;');
    expect(readFileSync('src/features/products/ProductDetailView.tsx', 'utf8')).toContain('id="pd-range" mode="range" end up');
  });
});
