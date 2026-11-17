// Pure numbers of the widgets (expected values worked out by hand from the prototype source) and the few interactive bits (stat filter buttons, retry).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { AlertAction, ErrorState, RetryButton } from '../../src/design-system/components/States';
import { StatCards } from '../../src/design-system/components/Widgets';
import { barHeight, deltaModel, gaugeModel, progressPct, sparkModel, statPct, wgN, wgPath } from '../../src/domain/widgets';

beforeEach(() => { localStorage.clear(); });
afterEach(() => { cleanup(); });
const P = (ui: ReactElement) => render(<PrefsProvider>{ui}</PrefsProvider>);

describe('widget numbers', () => {
  it('wgN treats non-numbers as 0', () => { expect([wgN('7'), wgN('abc'), wgN(undefined), wgN(null), wgN(NaN)]).toEqual([7, 0, 0, 0, 0]); });
  it('delta: sign and direction; up is green and down is red whatever the metric (WG-02)', () => {
    const m = (v: number, good = 1) => { const d = deltaModel(v, 'en', good); return [d.text, d.intent, d.icon]; };
    expect(m(12.5)).toEqual(['+12.5%', 'success', 'trending_up']);
    expect(m(-3)).toEqual(['−3%', 'danger', 'trending_down']);
    expect(m(-3, -1)).toEqual(['−3%', 'danger', 'trending_down']);   // the old `good` argument is ignored
    expect(m(3, -1)).toEqual(['+3%', 'success', 'trending_up']);
    expect(m(0)).toEqual(['0%', 'neutral', 'trending_flat']);
    expect(deltaModel(1234.5, 'id').text).toBe('+1.234,5%');
  });
  it('percent helpers clamp and round', () => {
    expect([statPct(41.6), statPct(250), statPct(-4), statPct(undefined)]).toEqual([42, 100, 0, 0]);
    expect([progressPct(30, 100), progressPct(5, 4), progressPct(0, 0), progressPct(1, 0)]).toEqual([30, 100, 0, 100]);
    expect([barHeight(0, 9), barHeight(9, 9), barHeight(3, 9)]).toEqual([4, 100, 33]);
  });
  it('gauge: percent = value / target, 0 without a target, remainder never negative', () => {
    expect(gaugeModel(30, 100)).toMatchObject({ pc: 30, rest: 70 });
    expect(gaugeModel(150, 100)).toMatchObject({ pc: 100, rest: 0 });
    expect(gaugeModel(5, 0)).toMatchObject({ pc: 0, rest: 0 });
  });
  it('sparkline path: needs two points; first point sits at the left padding', () => {
    expect(wgPath([[1, 1]])).toBe('');
    expect(sparkModel([4], 120, 40).d).toBe('');
    expect(sparkModel([1, 2, 3], 120, 40).d.startsWith('M4.0,36.0 C')).toBe(true);
  });
});

describe('interactive bits', () => {
  it('stat cards with a key are toggle buttons; cards without are plain', () => {
    const on = vi.fn();
    const { container } = P(<StatCards onStat={on} items={[{ k: 'o:all', on: true, intent: 'brand', n: 12, label: 'Total', pct: 100 }, { k: 'o:x', intent: 'info', n: 1, label: 'X', pct: 5 }, { intent: 'neutral', n: 2, label: 'Plain', pct: 1 }]} />);
    const bs = container.querySelectorAll('button.stat');
    expect(bs).toHaveLength(2);
    expect(Array.from(bs).map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false']);   // WG-13: the Total card (`o:all`) is never shown active, even when `on` is given
    expect(container.querySelectorAll('div.stat')).toHaveLength(1);
    fireEvent.click(bs[1]!);
    expect(on).toHaveBeenCalledWith('o:x');
  });
  it('retry buttons call their handler', () => {
    const r = vi.fn(), a = vi.fn();
    P(<><ErrorState onRetry={r} /><AlertAction k="state.retry" onClick={a} /></>);
    const [b1, b2] = screen.getAllByRole('button', { name: 'Retry' });
    fireEvent.click(b1!); fireEvent.click(b2!);
    expect([r.mock.calls.length, a.mock.calls.length]).toEqual([1, 1]);
    P(<RetryButton />);
  });
});
