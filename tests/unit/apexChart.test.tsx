// M5 slice 5.1: lifecycle of the ApexChart adapter, with an injected fake library (the real ApexCharts is exercised by the e2e
// stress test, which needs a real browser). Source-derived from the blueprint's adapter rules and the prototype's mkChart / initWidgets.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { PrefsProvider, usePrefs } from '../../src/app/providers/PrefsProvider';
import { ApexChart } from '../../src/design-system/adapters/ApexChart';
import { chartBase, withChart } from '../../src/design-system/adapters/chartBase';
import type { ChartHandle, ChartOptions } from '../../src/design-system/adapters/chartTypes';
import { adapterStats } from '../../src/design-system/adapters/lifecycle';

interface Rec { el: HTMLElement; opts: ChartOptions; render: number; updates: ChartOptions[]; destroyed: number; themeAttr: string | null }
let made: Rec[] = [];
class FakeChart implements ChartHandle {
  rec: Rec;
  constructor(el: HTMLElement, opts: ChartOptions) {
    this.rec = { el, opts, render: 0, updates: [], destroyed: 0, themeAttr: document.documentElement.dataset.theme ?? null };
    made.push(this.rec);
  }
  render() { this.rec.render++; }
  updateOptions(o: ChartOptions) { this.rec.updates.push(o); }
  destroy() { this.rec.destroyed++; }
}
class ThrowOnCreate { constructor() { throw new Error('boom'); } render() {} updateOptions() {} destroy() {} }

beforeEach(() => { made = []; adapterStats.reset(); localStorage.clear(); });
afterEach(() => cleanup());

const theme = (key: string, dark = false) => ({ key, dark });
const build = (b: ReturnType<typeof chartBase>) => withChart(b, { type: 'donut' }, { series: [1, 2] });

describe('chartBase (prototype mkChart base)', () => {
  it('reads the six CSS variables and maps the resolved mode', () => {
    const seen: string[] = [];
    const b = chartBase(true, (n) => { seen.push(n); return 'v:' + n; });
    expect(seen.sort()).toEqual(['--color-border-neutral-default', '--color-text-secondary', '--ff']);
    expect(b).toEqual({
      chart: { height: 240, fontFamily: 'v:--ff', foreColor: 'v:--color-text-secondary', toolbar: { show: false }, animations: { enabled: false }, background: 'transparent' },
      theme: { mode: 'dark' }, dataLabels: { enabled: false }, grid: { borderColor: 'v:--color-border-neutral-default' },
    });
    expect(chartBase(false, () => '').theme).toEqual({ mode: 'light' });
  });
  it('withChart merges like Object.assign and leaves the base untouched', () => {
    const b = chartBase(false, () => 'x');
    const o = withChart(b, { type: 'area', height: 260 }, { series: [] }) as { chart: ChartOptions; series: unknown[] };
    expect(o.chart).toMatchObject({ type: 'area', height: 260, animations: { enabled: false } });
    expect(b.chart.height).toBe(240); expect('type' in b.chart).toBe(false);
  });
});

describe('ApexChart lifecycle', () => {
  it('creates one chart in a data-chart container with the prototype min-height, and renders it', () => {
    const { container } = render(<ApexChart id="dist" build={build} lib={FakeChart} theme={theme('a')} />);
    const el = container.querySelector('[data-chart="dist"]') as HTMLElement;
    expect(el.style.minHeight).toBe('240px');
    expect(made).toHaveLength(1); expect(made[0].el).toBe(el); expect(made[0].render).toBe(1);
    expect(made[0].opts).toMatchObject({ chart: { type: 'donut', animations: { enabled: false } }, series: [1, 2] });
    expect(adapterStats.snapshot.chartsLive).toBe(1);
  });
  it('minHeight prop is honoured (260 on customer and analytics)', () => {
    const { container } = render(<ApexChart id="ctrend" minHeight={260} build={build} lib={FakeChart} theme={theme('a')} />);
    expect((container.firstElementChild as HTMLElement).style.minHeight).toBe('260px');
  });
  it('a re-render with the same theme and data keeps the same instance and does not update it', () => {
    const { rerender } = render(<ApexChart id="dist" build={build} dataKey="d1" lib={FakeChart} theme={theme('a')} />);
    rerender(<ApexChart id="dist" build={build} dataKey="d1" lib={FakeChart} theme={theme('a')} />);
    expect(made).toHaveLength(1); expect(made[0].updates).toHaveLength(0); expect(made[0].destroyed).toBe(0);
  });
  it('a data change calls updateOptions once and does not recreate the chart', () => {
    const { rerender } = render(<ApexChart id="dist" build={build} dataKey="d1" lib={FakeChart} theme={theme('a')} />);
    rerender(<ApexChart id="dist" build={(b) => withChart(b, { type: 'donut' }, { series: [9] })} dataKey="d2" lib={FakeChart} theme={theme('a')} />);
    expect(made).toHaveLength(1); expect(made[0].updates).toHaveLength(1); expect(made[0].updates[0]).toMatchObject({ series: [9] });
  });
  it('a theme change destroys the old chart and creates a new one (no leak)', () => {
    const { rerender } = render(<ApexChart id="dist" build={build} lib={FakeChart} theme={theme('light', false)} />);
    rerender(<ApexChart id="dist" build={build} lib={FakeChart} theme={theme('dark', true)} />);
    expect(made).toHaveLength(2); expect(made[0].destroyed).toBe(1); expect(made[1].destroyed).toBe(0);
    expect((made[1].opts as { theme: ChartOptions }).theme).toEqual({ mode: 'dark' });
    expect(adapterStats.snapshot).toMatchObject({ chartsCreated: 2, chartsDestroyed: 1, chartsLive: 1 });
  });
  it('theme and data change in the same commit: one new chart, built with the new data, no extra update', () => {
    const { rerender } = render(<ApexChart id="dist" build={build} dataKey="d1" lib={FakeChart} theme={theme('a')} />);
    rerender(<ApexChart id="dist" build={(b) => withChart(b, {}, { series: [7] })} dataKey="d2" lib={FakeChart} theme={theme('b')} />);
    expect(made).toHaveLength(2); expect(made[1].opts).toMatchObject({ series: [7] }); expect(made[1].updates).toHaveLength(0);
  });
  it('unmount destroys the chart', () => {
    const { unmount } = render(<ApexChart id="dist" build={build} lib={FakeChart} theme={theme('a')} />);
    unmount();
    expect(made[0].destroyed).toBe(1); expect(adapterStats.snapshot.chartsLive).toBe(0);
  });
  it('a destroy() that throws is ignored (prototype try/catch) and still counted', () => {
    class BadDestroy extends FakeChart { destroy() { throw new Error('x'); } }
    const { unmount } = render(<ApexChart id="dist" build={build} lib={BadDestroy} theme={theme('a')} />);
    expect(() => unmount()).not.toThrow();
    expect(adapterStats.snapshot.chartsLive).toBe(0);
  });
  it('50 mount / unmount cycles leave no live chart', () => {
    for (let i = 0; i < 50; i++) { const r = render(<ApexChart id={'an-' + (i % 3)} build={build} lib={FakeChart} theme={theme('a')} />); r.unmount(); }
    expect(made).toHaveLength(50); expect(made.every((m) => m.destroyed === 1)).toBe(true);
    expect(adapterStats.snapshot).toMatchObject({ chartsCreated: 50, chartsDestroyed: 50, chartsLive: 0 });
  });
});

describe('ApexChart failure state (prototype ui.chartFail)', () => {
  it('a throwing build shows the fallback, reports the id and leaves no instance', () => {
    const onFail = vi.fn();
    const { container, queryByText } = render(<ApexChart id="an-trend" build={() => { throw new Error('bad'); }} lib={FakeChart} theme={theme('a')} fallback={<p>FALLBACK</p>} onFail={onFail} />);
    expect(queryByText('FALLBACK')).not.toBeNull(); expect(container.querySelector('[data-chart]')).toBeNull();
    expect(onFail).toHaveBeenCalledTimes(1); expect(onFail.mock.calls[0][0]).toBe('an-trend');
    expect(adapterStats.snapshot.chartsLive).toBe(0);
  });
  it('a throwing constructor is handled the same way', () => {
    const onFail = vi.fn();
    const { queryByText } = render(<ApexChart id="dist" build={build} lib={ThrowOnCreate} theme={theme('a')} fallback={<p>FALLBACK</p>} onFail={onFail} />);
    expect(queryByText('FALLBACK')).not.toBeNull(); expect(onFail).toHaveBeenCalledTimes(1);
  });
  it('changing resetKey (Retry) tries again and recovers', () => {
    let bad = true;
    const b = (x: ReturnType<typeof chartBase>) => { if (bad) throw new Error('bad'); return build(x); };
    const { rerender, container, queryByText } = render(<ApexChart id="dist" build={b} lib={FakeChart} theme={theme('a')} fallback={<p>FALLBACK</p>} resetKey={0} />);
    expect(queryByText('FALLBACK')).not.toBeNull();
    bad = false;
    rerender(<ApexChart id="dist" build={b} lib={FakeChart} theme={theme('a')} fallback={<p>FALLBACK</p>} resetKey={1} />);
    expect(queryByText('FALLBACK')).toBeNull(); expect(container.querySelector('[data-chart="dist"]')).not.toBeNull();
    expect(made).toHaveLength(1); expect(adapterStats.snapshot.chartsLive).toBe(1);
  });
  it('without a retry the failure sticks across re-renders', () => {
    const { rerender, queryByText } = render(<ApexChart id="dist" build={() => { throw new Error('bad'); }} lib={FakeChart} theme={theme('a')} fallback={<p>FALLBACK</p>} resetKey={0} />);
    rerender(<ApexChart id="dist" build={build} lib={FakeChart} theme={theme('a')} fallback={<p>FALLBACK</p>} resetKey={0} />);
    expect(queryByText('FALLBACK')).not.toBeNull(); expect(made).toHaveLength(0);
  });
});

describe('ApexChart inside PrefsProvider', () => {
  function Probe({ onApi }: { onApi: (a: ReturnType<typeof usePrefs>) => void }) { onApi(usePrefs()); return <ApexChart id="dist" build={build} lib={FakeChart} />; }
  it('switching to dark recreates the chart AFTER the CSS variables and data-theme were written', () => {
    let api!: ReturnType<typeof usePrefs>;
    render(<PrefsProvider><Probe onApi={(a) => { api = a; }} /></PrefsProvider>);
    expect(made).toHaveLength(1); expect(made[0].themeAttr).toBe('light');
    act(() => { api.setPref('mode', 'dark'); });
    expect(made).toHaveLength(2); expect(made[0].destroyed).toBe(1);
    expect(made[1].themeAttr).toBe('dark');
    expect((made[1].opts as { theme: ChartOptions }).theme).toEqual({ mode: 'dark' });
  });
  it('language, font size and brand colour each recreate the chart; an unrelated preference (table size) does not', () => {
    let api!: ReturnType<typeof usePrefs>;
    render(<PrefsProvider><Probe onApi={(a) => { api = a; }} /></PrefsProvider>);
    act(() => { api.setPref('lang', 'id'); }); expect(made).toHaveLength(2);
    act(() => { api.setPref('fs', 'large'); }); expect(made).toHaveLength(3);
    act(() => { api.setBrand({ primary: '#0B5FFF' }); }); expect(made).toHaveLength(4);
    act(() => { api.setPref('table', 'lg'); }); expect(made).toHaveLength(4);
    expect(adapterStats.snapshot.chartsLive).toBe(1);
  });
});

describe('asynchronous render (M13 fuzz finding)', () => {
  it('a render() that rejects after the chart was destroyed is ignored', async () => {
    let rej: (e: unknown) => void = () => undefined;
    class Late extends FakeChart { render() { return new Promise<void>((_, r) => { rej = r; }); } }
    const onFail = vi.fn();
    render(<ApexChart id="late" build={build} lib={Late} theme={theme('a')} onFail={onFail} fallback={<i>fail</i>} />);
    cleanup(); rej(new Error('destroyed')); await Promise.resolve(); await Promise.resolve();
    expect(onFail).not.toHaveBeenCalled();
  });
  it('a render() that rejects while the chart is alive is not a failure (the prototype ignores it)', async () => {
    class Bad extends FakeChart { render() { return Promise.reject(new Error('bad')); } }
    const onFail = vi.fn();
    const { container } = render(<ApexChart id="bad" build={build} lib={Bad} theme={theme('a')} onFail={onFail} fallback={<i>fail</i>} />);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(onFail).not.toHaveBeenCalled(); expect(container.querySelector('[data-chart="bad"]')).not.toBeNull();
  });
});

describe('hidden container (M13: a page being replaced by a lazy one stays hidden in the document)', () => {
  it('waits to create the chart until no ancestor has display: none, and never creates it after unmount', async () => {
    vi.useFakeTimers();
    try {
      const view = (hide: boolean) => <div style={hide ? { display: 'none' } : undefined}><ApexChart id="hid" build={build} lib={FakeChart} theme={theme('a')} /></div>;
      const { rerender } = render(view(true));
      await act(async () => { vi.advanceTimersByTime(300); });
      expect(made).toHaveLength(0);
      rerender(view(false));
      await act(async () => { vi.advanceTimersByTime(100); });
      expect(made).toHaveLength(1);
      cleanup(); made = [];
      render(view(true)); cleanup();
      await act(async () => { vi.advanceTimersByTime(300); });
      expect(made).toHaveLength(0);
    } finally { vi.useRealTimers(); }
  });
});

describe('a chart whose page gets hidden while it draws (audit sweep finding)', () => {
  it('is destroyed when an ancestor becomes display:none and built again once it is visible', () => {
    vi.useFakeTimers();
    let cb: (() => void) | null = null;
    vi.stubGlobal('ResizeObserver', class { constructor(f: () => void) { cb = f; } observe() {} disconnect() {} });
    const r = render(<PrefsProvider><div id="pg"><ApexChart id="x" build={build} lib={FakeChart as never} theme={theme('a')} /></div></PrefsProvider>);
    act(() => { vi.advanceTimersByTime(0); });
    expect(made).toHaveLength(1); expect(made[0]!.destroyed).toBe(0);
    const pg = r.container.querySelector('#pg') as HTMLElement;
    pg.style.display = 'none'; act(() => { cb?.(); });
    expect(made[0]!.destroyed).toBe(1);                                  // paused: nothing is drawn into a hidden container
    act(() => { vi.advanceTimersByTime(200); }); expect(made).toHaveLength(1);   // still hidden: it waits
    pg.style.display = ''; act(() => { vi.advanceTimersByTime(100); });
    expect(made).toHaveLength(2); expect(made[1]!.render).toBe(1);       // visible again: built again
    vi.unstubAllGlobals(); vi.useRealTimers();
  });
});
