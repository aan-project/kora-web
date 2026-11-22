// Rule guard: the hero of every Home is a white card with one chart and no mascot (HM-04, owner 2026-11-22). A failing test here means a rule is broken: do not weaken it.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { chartBase } from '../../../src/design-system/adapters/chartBase';
import { TODAY } from '../../../src/domain/data/dates';
import { isActive } from '../../../src/domain/data/derive';
import { createHomeData } from '../../../src/domain/home/data';
import { PRIS, prioTrend, prioTrendOptions, rmHomeSets } from '../../../src/domain/home/rmHome';
import { RoleHeroRich } from '../../../src/features/home/HomeParts';

beforeEach(() => { localStorage.clear(); cleanup(); });
const D = createHomeData().seed, me = D.OPPS[0]!.rm, S = rmHomeSets(me, D.OPPS, D.ACTS, D.CUS, {});

describe('Home chart of every role (HM-04)', () => {
  it('[HM-04] the series count the open opportunities by priority per week, and the last point is today: the number of the card Active opportunities', () => {
    for (const weeks of [4, 12, 26]) {
      const tr = prioTrend(S.mine, weeks), n = tr.dates.length; expect(n).toBeLessThanOrEqual(weeks); expect(n).toBeGreaterThanOrEqual(Math.min(4, weeks)); expect(tr.dates[n - 1]).toBe(TODAY);   // the weeks before the first opportunity are not drawn
      for (const p of PRIS) { expect(tr.series[p].length).toBe(n); expect(tr.series[p].every((v, i, a) => i === 0 || v >= a[i - 1]!)).toBe(true); }
      const last = PRIS.reduce((m, p) => m + tr.series[p][n - 1]!, 0); expect(last).toBe(S.A.length);
      for (const p of PRIS) expect(tr.series[p][n - 1]).toBe(S.mine.filter((o) => isActive(o) && o.pri === p).length);
    }
  });
  it('[HM-04] the chart is a stacked area in the colours of the priority badges, drawn by the design system (smooth 2px, 12% fill, legend under)', () => {
    const cv = (n: string) => n, o = prioTrendOptions(chartBase(false, cv), cv, prioTrend(S.mine, 12), 'en') as Record<string, any>;
    expect(o.chart.type).toBe('area'); expect(o.chart.stacked).toBe(true); expect(o.stroke.curve).toBe('smooth'); expect(o.stroke.width).toBe(2); expect(o.fill.opacity).toBe(0.12); expect(o.legend.position).toBe('bottom');
    expect(o.series.map((s: { name: string }) => s.name)).toEqual(['Low', 'Medium', 'High']);
    expect(o.colors).toEqual(['--color-surface-neutral-tertiary', '--color-surface-warning-default', '--color-surface-danger-default']);
  });
  it('[HM-04] the hero with a chart is one full-width white card without the mascot and without side cards; every role uses it', () => {
    const el = (chart?: React.ReactNode) => render(<PrefsProvider><RoleHeroRich name="Andi Wijaya" hour={19} tag="tag" sum="sum" cta={<a>cta</a>} chart={chart} /></PrefsProvider>).container;
    const a = el(<div id="c" />); expect(a.querySelector('.hero-chart')).not.toBeNull(); expect(a.querySelector('.mascot')).toBeNull(); expect(a.querySelector('.hero-card')).toBeNull(); expect(a.querySelector('.hero-side')).toBeNull(); expect(a.querySelector('#c')).not.toBeNull();
    for (const f of ['RmHome', 'SupHome', 'AdmHome']) { const s = readFileSync(`src/features/home/${f}.tsx`, 'utf8'); expect(s, f).toContain('chart={chart}'); expect(s, f).toContain('<HeroPrioChart'); expect(s, f).not.toContain('side={'); expect(s, f).not.toContain('MiniC'); }
    const h = readFileSync('src/features/home/HomeParts.tsx', 'utf8'); expect(h).toContain("['4', t('hm.pt4')], ['12', t('hm.pt12')], ['26', t('hm.pt26')]"); expect(h).toContain("useState('12')");
  });
});
