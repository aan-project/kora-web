// Rule guard: the loading Home follows the layout of the real Home (HM-06, owner 2026-11-23). A failing test here means a rule is broken: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { HomeLoading, RoleHeroRich } from '../../../src/features/home/HomeParts';
import { src } from './helpers';

afterEach(cleanup);
const shape = (el: Element): string => el.tagName.toLowerCase() + '.' + [...el.classList].sort().join('.') + (el.children.length ? '(' + [...el.children].map(shape).join(',') + ')' : '');
describe('the loading Home [HM-06]', () => {
  it('[HM-06] it has the shell of Home and the white hero card with the chart area, no brand card and no mascot', () => {
    const { container } = render(<PrefsProvider><HomeLoading /></PrefsProvider>);
    expect(container.querySelector('.hmain > .hcol > .ph.hero.hero-one > section.card.hero-chart')).not.toBeNull(); expect(container.querySelector('.hmain > aside.hrail')).not.toBeNull();
    expect(container.querySelector('.hero-card')).toBeNull(); expect(container.querySelector('.mascot')).toBeNull(); expect(container.querySelectorAll('.sk').length).toBeGreaterThan(6);
    expect(container.querySelector('[role="status"][aria-label]')).not.toBeNull();
  });
  it('[HM-06] the skeleton of the hero has the same wrappers as the real hero (one component draws both), so a change of the layout reaches the skeleton', () => {
    const real = render(<PrefsProvider><RoleHeroRich name="Andi" hour={10} tag="t" sum="s" cta={<button>Go</button>} chart={<div className="hero-chh" />} date="Monday" /></PrefsProvider>).container.querySelector('.hero-one')!;
    const loading = render(<PrefsProvider><RoleHeroRich loading name="" hour={0} tag="" sum={null} cta={null} /></PrefsProvider>).container.querySelector('.hero-one')!;
    const wrap = (e: Element) => shape(e).replace(/\(.*$/, ''); expect(wrap(loading)).toBe(wrap(real));
    for (const sel of ['section.card.hero-chart', '.cb', '.hero-top', '.hero-top > .hero-txt']) { expect(loading.querySelector(sel), sel).not.toBeNull(); expect(real.querySelector(sel), sel).not.toBeNull(); }
    expect(src('src/features/home/HomeParts.tsx')).toMatch(/<HomeShell main=\{<><RoleHeroRich loading/);   // the loading screen is built from the real shell and hero, not a copy of their markup
  });
});
