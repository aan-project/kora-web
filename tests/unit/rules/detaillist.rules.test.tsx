// Rule guards of DS 2.88 (owner decision 2026-11-14): DetailList, the label / value list in two layouts (DL-01 to DL-04).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { DetailItem, DetailList } from '../../../src/design-system/components/DetailList';
import { DetailRow } from '../../../src/design-system/components/Card';

const dir = 'src/design-system/styles/', css = readdirSync(dir).filter((f) => f.endsWith('.css')).map((f) => readFileSync(dir + f, 'utf8')).join('\n');
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('DetailList (DL)', () => {
  it('[DL-01] grid: the label above the value, the pairs side by side; rows: the label left, the value right and a line', () => {
    const g = render(<DetailList layout="grid"><DetailItem label="L">V</DetailItem></DetailList>).container; expect(g.querySelector('.dl-grid > .dl-item > span + span.fw6')).toBeTruthy(); cleanup();
    const r = render(<DetailList layout="rows"><DetailItem label="L">V</DetailItem></DetailList>).container; expect(r.querySelector('.dl-rows > .dl-row > .mut + div')).toBeTruthy();
    expect(css).toMatch(/\.dl-grid\{display:grid;grid-template-columns:repeat\(auto-fill,minmax\(160px,1fr\)\)/); expect(css).toMatch(/\.dl-row\{display:flex;align-items:center;justify-content:space-between[^}]*border-bottom:1px solid/);
  });
  it('[DL-02] auto: rows below 480px of the list, grid from 480px', () => {
    let cb: ((e: { contentRect: { width: number } }[]) => void) | undefined;
    vi.stubGlobal('ResizeObserver', class { constructor(f: typeof cb) { cb = f; } observe() {} disconnect() {} });
    const { container } = render(<DetailList layout="auto"><DetailItem label="L">V</DetailItem></DetailList>);
    expect(container.querySelector('.dl-grid')).toBeTruthy();
    act(() => cb!([{ contentRect: { width: 479 } }])); expect(container.querySelector('.dl-rows > .dl-row')).toBeTruthy();
    act(() => cb!([{ contentRect: { width: 480 } }])); expect(container.querySelector('.dl-grid > .dl-item')).toBeTruthy();
  });
  it('[DL-03] the old names do not exist any more', () => {
    for (const old of ['.c3fl', '.c3f', '.dr-g', '.dr-s']) expect(css, old).not.toMatch(new RegExp('\\' + old + '(?![\\w-])'));
    expect(render(<DetailRow label="L">V</DetailRow>).container.querySelector('.dr')).toBeTruthy();
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(d + '/' + e.name) : /\.tsx?$/.test(e.name) ? [d + '/' + e.name] : []);
    for (const f of walk('src')) { const s = readFileSync(f, 'utf8'); expect(s, f).not.toMatch(/C3Field|className="(c3fl?|dr-g)"|dr dr-s/); }
  });
  it('[DL-04] .dl-grid has no padding of its own; only the entity panel pads its list', () => {
    const rule = css.match(/(?<![\w>.-])\.dl-grid\{[^}]*\}/)![0];
    expect(rule).not.toMatch(/padding/);
    expect(css).toMatch(/\.cpanel>\.dl-grid\{padding:16px\}/);
  });
});
