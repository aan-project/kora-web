// Products & rates, the chart options of the detail (rule PD-08). Only the `ApexChart` adapter draws them, with the library's own legend; one colour family (brand), the benchmark in neutral; the numbers are written.
import { withChart, type chartBase } from '../../design-system/adapters/chartBase.ts';
import type { ChartOptions } from '../../design-system/adapters/chartTypes.ts';
import type { Candle, Part, ReturnRow, SeriesPoint } from '../../domain/products/directory.ts';
import { dfmt } from '../../lib/dateFormat';

type Base = ReturnType<typeof chartBase>;
type Cv = (name: string) => string;
/** The colour as red, green, blue: a token can be a hex, an rgb() or a reference the browser has to resolve (it does, with a temporary element). */
function rgbOf(v: string): [number, number, number] {
  let x = v.trim();
  if (typeof document !== 'undefined' && !/^#[0-9a-f]{6}$/i.test(x)) { const el = document.createElement('span'); el.style.color = x; document.body.appendChild(el); x = getComputedStyle(el).color; el.remove(); }
  const h = /^#([0-9a-f]{6})$/i.exec(x), c = /rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(x);
  return h ? [0, 2, 4].map((i) => parseInt(h[1]!.slice(i, i + 2), 16)) as [number, number, number] : c ? [+c[1]!, +c[2]!, +c[3]!] : [0, 0, 0];
}
/** Black or white text for a segment colour, so that a number written on a segment is readable in both themes. */
function onColor(bg: string, cv: Cv): string {
  const [r, g, b] = rgbOf(bg);
  return cv((0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '--color-text-black' : '--color-text-white');   // the tokens, not two hex values (owner 2026-11-25)
}
/** A phone: fewer ticks and no numbers on the bars (they overlap). */
const phone = (): ChartOptions => ({ responsive: [{ breakpoint: 600, options: { xaxis: { tickAmount: 3 }, dataLabels: { enabled: false } } }] });
/** The colours of the parts of a composition (rule PD-08, owner 2026-11-23): the brand first, then the other colours of the palette in order, so a composition of many parts is told apart (never one colour family forced on it; no red: it reads as a loss). */
const PARTS = ['brand', 'info', 'success', 'warning', 'purple', 'cyan', 'secondary'] as const;
const partColors = (cv: Cv, n: number): string[] => Array.from({ length: n }, (_, i) => cv('--color-surface-' + PARTS[i % PARTS.length] + '-default'));

/** The price, NAV or rate over the chosen period: an area line. */
export function lineOptions(base: Base, cv: Cv, s: readonly SeriesPoint[], name: string, lang: 'en' | 'id'): ChartOptions {
  return withChart(base, { type: 'area', height: 280 }, { series: [{ name, data: s.map((x) => x.v) }], xaxis: { categories: s.map((x) => dfmt(x.d, lang).slice(3)), tickAmount: 6, labels: { rotate: 0 } }, colors: [s.length > 1 && s[s.length - 1]!.v < s[0]!.v ? cv('--color-surface-danger-default') : cv('--color-surface-brand-default')], stroke: { curve: 'straight', width: 2 }, fill: { type: 'solid', opacity: 0.12 }, legend: { show: false }, yaxis: { labels: { formatter: (v: number) => v.toFixed(2) } }, ...phone() });
}
/** The return by period: paired bars, the product and its benchmark. */
export function returnOptions(base: Base, cv: Cv, rows: readonly ReturnRow[], names: [string, string]): ChartOptions {
  return withChart(base, { type: 'bar', height: 260 }, { series: [{ name: names[0], data: rows.map((r) => r.fund ?? 0) }, { name: names[1], data: rows.map((r) => r.bench ?? 0) }], xaxis: { categories: rows.map((r) => r.p) }, colors: [cv('--color-surface-brand-default'), cv('--color-surface-neutral-tertiary')], plotOptions: { bar: { borderRadius: 4, columnWidth: '60%', dataLabels: { position: 'top' } } }, dataLabels: { enabled: true, formatter: (v: number) => v.toFixed(2), offsetY: -20, style: { fontSize: cv('--fs-xs'), colors: [cv('--color-text-secondary')] } }, legend: { position: 'bottom' }, yaxis: { labels: { formatter: (v: number) => v + '%' } }, ...phone() });
}
/** The return by period as a spline area: the product and its benchmark, two smooth lines with a soft fill (the second variant of the chart, rule PD-14). */
export function returnSplineOptions(base: Base, cv: Cv, rows: readonly ReturnRow[], names: [string, string]): ChartOptions {
  return withChart(base, { type: 'area', height: 260 }, { series: [{ name: names[0], data: rows.map((r) => r.fund ?? 0) }, { name: names[1], data: rows.map((r) => r.bench ?? 0) }], xaxis: { categories: rows.map((r) => r.p) }, colors: [cv('--color-surface-brand-default'), cv('--color-surface-neutral-tertiary')], stroke: { curve: 'smooth', width: 2 }, fill: { type: 'solid', opacity: 0.16 }, markers: { size: 4 }, legend: { position: 'bottom' }, yaxis: { labels: { formatter: (v: number) => v + '%' } }, ...phone() });
}
/** The price of a share as candlesticks with the volume as bars under them (the second variant of the price chart, rule PD-14): up in the success colour, down in the danger colour. */
export function candleOptions(base: Base, cv: Cv, c: readonly Candle[], names: [string, string], lang: 'en' | 'id'): ChartOptions {
  const x = (d: string) => dfmt(d, lang), vmax = Math.max(...c.map((k) => k.vol), 1);
  return withChart(base, { type: 'line', height: 320 }, {
    series: [{ name: names[0], type: 'candlestick', data: c.map((k) => ({ x: x(k.d), y: [k.o, k.h, k.l, k.c] })) }, { name: names[1], type: 'bar', data: c.map((k) => ({ x: x(k.d), y: k.vol })) }],
    xaxis: { type: 'category', tickAmount: 6, labels: { rotate: 0 } }, stroke: { width: [1, 0] }, legend: { show: false },
    colors: [cv('--color-surface-brand-default'), cv('--color-text-tertiary')], fill: { opacity: [1, 0.35] },
    plotOptions: { candlestick: { colors: { upward: cv('--color-surface-success-default'), downward: cv('--color-surface-danger-default') } }, bar: { columnWidth: '70%' } },
    yaxis: [{ seriesName: names[0], labels: { formatter: (v: number) => v.toFixed(2) } }, { seriesName: names[1], opposite: true, show: false, min: 0, max: vmax * 4 }], ...phone() });
}
/** One composition as ONE stacked bar that adds up to 100% (a donut is never used for four parts or more). */
/** The colour of an asset class in the composition "By asset" (rule PD-08, amended 2026-11-25): the same intents as the asset classes of Customer 360 (DA-06: Stocks warning, Bonds brand, CASA cyan, Time deposit success); a corporate bond takes secondary (violet; info is too close to the blue of a government bond). */
export const ASSET_INT: Readonly<Record<string, string>> = { equity: 'warning', moneymarket: 'success', govbond: 'brand', corpbond: 'secondary', cash: 'cyan' };
export function stackOptions(base: Base, cv: Cv, parts: readonly Part[], label: (k: string) => string, asset = false): ChartOptions {
  const tones = asset && parts.every((x) => ASSET_INT[x.k]) ? parts.map((x) => cv('--color-surface-' + ASSET_INT[x.k] + '-default')) : partColors(cv, parts.length);
  return withChart(base, { type: 'bar', height: 140, stacked: true, stackType: '100%' }, { series: parts.map((x) => ({ name: label(x.k), data: [x.pct] })), xaxis: { categories: [''], labels: { show: false }, axisBorder: { show: false }, axisTicks: { show: false } }, yaxis: { labels: { show: false } }, grid: { show: false }, colors: tones, plotOptions: { bar: { horizontal: true, barHeight: '60%' } }, dataLabels: { enabled: true, formatter: (v: number) => (v < 10 ? '' : v.toFixed(2) + '%'), style: { fontSize: cv('--fs-xs'), colors: tones.map((c) => onColor(c, cv)) } }, legend: { position: 'bottom' }, stroke: { width: 1, colors: [cv('--color-surface-neutral-primary')] } });
}
/** A rate by tenor (time deposit) or a yield curve (bond): bars with the number on top. */
export function tenorOptions(base: Base, cv: Cv, rows: readonly { k: string; rate: number }[], name: string): ChartOptions {
  return withChart(base, { type: 'bar', height: 240 }, { series: [{ name, data: rows.map((r) => r.rate) }], xaxis: { categories: rows.map((r) => r.k) }, colors: [cv('--color-surface-brand-default')], plotOptions: { bar: { borderRadius: 4, columnWidth: '45%', dataLabels: { position: 'top' } } }, dataLabels: { enabled: true, formatter: (v: number) => v.toFixed(2) + '%', offsetY: -20, style: { fontSize: cv('--fs-xs'), colors: [cv('--color-text-secondary')] } }, legend: { show: false }, yaxis: { labels: { formatter: (v: number) => v + '%' }, min: 0 }, ...phone() });
}
