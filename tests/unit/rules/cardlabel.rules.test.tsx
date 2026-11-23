// Rule guards: the one-line label of the KPI and stat cards (CD-30) and the segmented tabs of a detail page (DT-19), owner 2026-11-23. A failing test here means a rule is broken: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DetailLayout } from '../../../src/design-system/components/DetailLayout';
import { Tabs } from '../../../src/design-system/components/Tabs';
import { KPI, KpiCompact, KpiTrend, StatCards, StatIcon, StatRing, StatSoft, StatSolid } from '../../../src/design-system/components/Widgets';
import { allCss } from './helpers';

afterEach(cleanup);
const mount = (ui: React.ReactNode) => render(<PrefsProvider>{ui}</PrefsProvider>).container;
const LONG = 'A very long label that does not fit in the card';
describe('the one-line label [CD-30]', () => {
  it('[CD-30] the label of every KPI and stat look carries its whole text as the title', () => {
    const c = mount(<><KPI variant="card" animate={false} label={LONG} n="1" /><KpiCompact animate={false} title={LONG} value="1" label={LONG} /><KpiTrend animate={false} title={LONG} value="1" delta={5} /><StatCards items={[{ intent: 'brand', n: 1, label: LONG }]} animate={false} variant="ring" /><StatIcon animate={false} icon="x" value="1" label={LONG} /><StatRing animate={false} pct={50} label={LONG} /><StatSolid animate={false} icon="x" value="1" label={LONG} /><StatSoft animate={false} icon="x" value="1" label={LONG} /></>);
    const els = [...c.querySelectorAll('.kpi .l, .wg-t1, .stat .nv .l')]; expect(els.length).toBeGreaterThanOrEqual(8);
    for (const e of els) expect(e.getAttribute('title'), e.outerHTML.slice(0, 80)).toBe(LONG);
  });
  it('[CD-30] the CSS cuts it to one line with an ellipsis', () => {
    const css = allCss(); expect(css).toMatch(/\.wg-t1\{[^}]*white-space:nowrap[^}]*text-overflow:ellipsis|\.wg-t1\{[^}]*text-overflow:ellipsis[^}]*white-space:nowrap/); expect(css).toMatch(/\.kpi-tx \.l\{[^}]*overflow:hidden[^}]*\}/); expect(css).toMatch(/\.stat \.l\{[^}]*text-overflow:ellipsis[^}]*white-space:nowrap/);
  });
});
describe('the tabs of a detail page [DT-19]', () => {
  const items = [['a', 'A'], ['b', 'B']] as const;
  it('[DT-19] inside a detail page the tabs are segmented without asking; outside they are not; an explicit variant wins', () => {
    const inside = mount(<DetailLayout panel={<aside />}><Tabs items={items} active="a" /></DetailLayout>).querySelector('.tabs')!, outside = mount(<Tabs items={items} active="a" />).querySelector('.tabs')!, own = mount(<DetailLayout panel={<aside />}><Tabs items={items} active="a" variant="" /></DetailLayout>).querySelector('.tabs')!;
    expect(inside.className).toContain('t-seg'); expect(outside.className).not.toContain('t-seg'); expect(own.className).not.toContain('t-seg');
  });
});
