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

describe('MO-10 drawer slide', () => {
  it('[MO-10] a drawer slides in from the right edge and out to the right in the slow duration, guarded by data-motion; the old 24px nudge is gone', () => {
    const drawerCss = readFileSync('src/design-system/styles/08-drawer.css', 'utf8');
    expect(css).toContain(`${GUARD} .drawer{animation:dw-in var(--dur-slow) var(--ease-out)}`); expect(css).toContain('@keyframes dw-in{from{transform:translateX(100%)}}');
    expect(css).toContain(`${GUARD} .drawer.dw-out{animation:dw-out var(--dur-slow) var(--ease-out) forwards;pointer-events:none}`); expect(css).toContain('@keyframes dw-out{to{transform:translateX(100%)}}');
    expect(css).toContain(`${GUARD} .scrim.dw-out{animation:mo-fade-out var(--dur-slow) ease-out forwards;pointer-events:none}`);
    expect(drawerCss).not.toMatch(/animation:sl\b/); expect(drawerCss).not.toContain('@keyframes sl');
  });
  it('[MO-10] Drawer keeps a copy of itself and of its scrim while it slides out, only when motion is on', () => {
    const d = readFileSync('src/design-system/components/Drawer.tsx', 'utf8');
    expect(d).toContain("document.documentElement.dataset.motion !== 'on'"); expect(d).toContain("c.classList.add('dw-out')"); expect(d).toContain('slideOut(ref.current)'); expect(d).toContain('mounts === before'); expect(d).toContain("n.style.animation = 'none'");   // a swap of two drawers does not slide
  });
});
