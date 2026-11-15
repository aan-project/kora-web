// Rule guards: the motion layer (MO-04 to MO-07; owner decision 2026-11-10). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const css = readFileSync('src/design-system/styles/67-motion.css', 'utf8');
const lines = css.split('\n').filter((l) => l.trim() && !l.startsWith('/*') && !l.startsWith('   '));
const GUARD = ':root:not([data-motion="off"])';

describe('MO-04 tokens', () => {
  it('[MO-04] three durations and one easing; nothing runs longer than 0.4 s except the two quiet loops (the pulse and the skeleton); only opacity, transform, colours and the ring move', () => {
    expect(css).toContain('--dur-fast:.12s'); expect(css).toContain('--dur-base:.2s'); expect(css).toContain('--dur-slow:.32s'); expect(css).toContain('--ease-out:cubic-bezier(.2,.8,.2,1)');
    const secs = [...css.matchAll(/(?:animation|transition)[^;}]*?\s(\d*\.?\d+)s\b/g)].map((m) => Number(m[1]));
    expect(secs.filter((x) => x > 0.4).sort()).toEqual([1.2, 2]);   // the glow of a new row (1.2 s, once) and the pulse of the waiting step (2 s, the quiet loop)
    expect(css).not.toMatch(/(width|height|top|left|margin|padding)\s*:[^;}]*;\s*[^}]*animation/);
  });
  it('[MO-04] every rule that moves is under [data-motion="off"] guard: reduced motion and automation stand still (MO-03)', () => {
    const moving = lines.filter((l) => /animation:|transition:/.test(l) && !l.startsWith('@keyframes') && !l.startsWith(':root{'));
    expect(moving.length).toBeGreaterThanOrEqual(10); moving.forEach((l) => expect(l.startsWith(GUARD), l).toBe(true));
  });
});
describe('MO-05 feedback and entrances', () => {
  it('[MO-05] a button presses in (scale .98), the cells and chips ease their colour, a popover rises, a toast slides, the scrim and the centred dialog fade', () => {
    expect(css).toContain('.btn:active:not(:disabled){transform:scale(.98)}'); expect(css).toMatch(/\.tw tbody tr>td[^{]*\{transition:background-color/);
    expect(css).toMatch(/\.fpop[^{]*\.pop\{animation:mo-rise var\(--dur-base\)/); expect(css).toMatch(/\.toast\{animation:mo-slide/); expect(css).toMatch(/\.scrim[^{]*\.mdl\.fx\{animation:mo-fade/);
  });
});
describe('MO-06 rows', () => {
  it('[MO-06] the first eight rows fade in 20 ms apart and a row with mo-new glows for 1.2 s; the Activities list marks the completed activity and its follow-up', () => {
    for (let i = 2; i <= 8; i++) expect(css).toContain(`tr:nth-child(${i}){animation-delay:${(i - 1) * 20}ms}`);
    expect(css).toContain('tr.mo-new>td{animation:mo-new 1.2s ease-out}');
    const page = readFileSync('src/features/activities/ActListPage.tsx', 'utf8'), view = readFileSync('src/features/activities/ActListView.tsx', 'utf8');
    expect(page).toContain('setFresh(freshIds)'); expect(view).toContain("'mo-new'");
  });
});
describe('MO-07 status and charts', () => {
  it('[MO-07] the line of a finished step draws, the waiting step pulses, the tick of a done screen pops', () => {
    expect(css).toMatch(/\.wz-vertical \.wz-s\.done \.wz-ln\{[^}]*animation:mo-grow var\(--dur-slow\)/); expect(css).toMatch(/\.wz-vertical \.wz-s\.cur \.wz-n\{animation:mo-pulse 2s/); expect(css).toMatch(/\.state\.ok>\.ic:first-child\{animation:mo-check var\(--dur-slow\)/);
  });
  it('[MO-07] a chart draws its series in 0.6 s when motion is on and not at all when it is off', async () => {
    vi.resetModules();
    vi.doMock('../../../src/lib/countUp', () => ({ motionOn: () => true }));
    const on = await import('../../../src/design-system/adapters/chartBase'); const o1 = on.chartBase(false, () => '#000') as { chart: { animations: unknown } };
    expect(o1.chart.animations).toEqual({ enabled: true, easing: 'easeout', speed: 600 });
    vi.resetModules(); vi.doMock('../../../src/lib/countUp', () => ({ motionOn: () => false }));
    const off = await import('../../../src/design-system/adapters/chartBase'); expect((off.chartBase(false, () => '#000') as { chart: { animations: unknown } }).chart.animations).toEqual({ enabled: false });
    vi.doUnmock('../../../src/lib/countUp');
  });
});
