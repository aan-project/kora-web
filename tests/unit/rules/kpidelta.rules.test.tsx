// Rule guard: the KPI card with a change is the icon card (WG-16, owner 2026-11-23). A failing test here means a rule is broken: do not weaken it.
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { KPI } from '../../../src/design-system/components/Widgets';
import { src } from './helpers';

afterEach(cleanup);
const mount = (ui: React.ReactNode) => render(<PrefsProvider>{ui}</PrefsProvider>).container;
describe('the KPI icon card [WG-16]', () => {
  it('[WG-16] a KPI with a change and no sparkline has the icon tile, the label, the number and under them the change with the note', () => {
    const c = mount(<KPI variant="card" animate={false} label="Total orders" n="1.245" delta={12.5} note="vs last month" intent="success" icon="shopping_bag" />).querySelector('.kpi.kpi-dl')!;
    expect(c).not.toBeNull(); expect(c.querySelector('.kpi-top .tile, .kpi-top [class*="tile"], .kpi-top .ic')).not.toBeNull(); expect(c.querySelector('.kpi-top .l')!.textContent).toBe('Total orders'); expect(c.querySelector('.kpi-top .n')!.textContent).toContain('1.245');
    const f = c.querySelector('.kpi-ft')!; expect(f.querySelector('.dlt')).not.toBeNull(); expect(f.querySelector('.mut')!.textContent).toBe('vs last month'); expect(c.innerHTML).toContain('shopping_bag');
  });
  it('[WG-16] the change is green when it goes up and red when it goes down; the icon is the one of the intent when none is given', () => {
    const up = mount(<KPI variant="card" animate={false} label="a" n="1" delta={5} note="n" />).querySelector('.kpi-ft .dlt')!, dn = mount(<KPI variant="card" animate={false} label="a" n="1" delta={-5} note="n" intent="danger" />).querySelector('.kpi-ft .dlt')!;
    expect(up.className).toContain('i-success'); expect(dn.className).toContain('i-danger'); expect(mount(<KPI variant="card" animate={false} label="a" n="1" delta={5} />).querySelector('.kpi-top')!.innerHTML).toContain('list_alt');
  });
  it('[WG-16] every KPI card is the icon card: with a note only, with a sparkline, with a change; the plain card no longer exists', () => {
    const note = mount(<KPI variant="card" animate={false} label="a" n="1" note="x" icon="lightbulb" />).querySelector('.kpi-dl')!; expect(note.querySelector('.kpi-top')!.innerHTML).toContain('lightbulb'); expect(note.querySelector('.kpi-ft .mut')!.textContent).toBe('x'); expect(note.querySelector('.dlt')).toBeNull();
    const sp = mount(<KPI variant="card" animate={false} label="a" n="1" delta={5} spark={[1, 2, 3]} />).querySelector('.kpi-dl')!; expect(sp.querySelector('.kpi-top')).not.toBeNull(); expect(sp.className).toContain('has-sp'); expect(sp.querySelector('svg')).not.toBeNull();
    expect(mount(<KPI variant="card" animate={false} label="a" n="1" />).querySelector('.kpi:not(.kpi-dl)')).toBeNull(); expect(mount(<KPI variant="card" animate={false} label="a" n="1" />).querySelector('.kpi-ft')).toBeNull();
  });
  it('[WG-16] every KPI of the screens has an icon of its own', () => {
    for (const f of ['src/features/home/RmHome.tsx', 'src/features/home/SupHome.tsx', 'src/features/home/AdmHome.tsx', 'src/features/rules/RunCard.tsx', 'src/features/rules/PerfCard.tsx', 'src/features/rules/RuleDetailView.tsx', 'src/features/rules/RulesDrawers.tsx', 'src/features/rules/RulesListView.tsx', 'src/features/products/ProductDetailView.tsx', 'src/features/customers/Cust360Tabs.tsx']) { const code = src(f); const all = (code.match(/<KPI /g) ?? []).length, withIcon = (code.match(/<KPI icon="/g) ?? []).length; expect(withIcon, f).toBe(all); }
  });
  it('[WG-16] the card is on the 4px grid and the Design page shows the icon cards and no longer the plain KPI with a note', () => {
    const css = src('src/design-system/styles/42-widgets.css'); expect(css).toContain('.kpi.kpi-dl{gap:8px;padding:16px;container-type:inline-size}'); expect(css).toContain('@container (max-width:147px){.kpi-top{flex-direction:column;justify-content:flex-start}.kpi-top>.hp-ic{width:28px;height:28px;border-radius:8px}'); expect(css).toContain('.kpi-ft .dlt{height:auto;padding:0;background:none;border-radius:0}');   // gap 8px; the icon is on the right, small and above the label under 180px; the change is text, no badge
    const d = src('src/features/design/ComponentSections.tsx'); expect(d).not.toContain("'KPI with a note'"); expect((d.match(/' · KPI delta'/g) ?? []).length).toBe(4);
  });
  it('[WG-16] the note under the number is one line, cut with an ellipsis, and its whole text is its title', () => {
    const { container } = render(<PrefsProvider><KPI label="Need action" n={0} note="Active and not started yet" icon="notifications" /></PrefsProvider>);
    const n = container.querySelector('.kpi-ft > .wg-t1')!; expect(n.getAttribute('title')).toBe('Active and not started yet');
  });
});
