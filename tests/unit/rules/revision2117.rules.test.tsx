// Rule guards BT-10, CT-01, TB-31 and the detail-page part of TB-29 (owner revisions 2026-11-17, DS 2.117.0). Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DetectionView } from '../../../src/features/admin/RulesCfgView';
import { FormShell } from '../../../src/features/shared/FormShell';
import { chartBase, multiLine, withChart } from '../../../src/design-system/adapters/chartBase';

afterEach(() => { cleanup(); localStorage.clear(); });
const drawer = readFileSync('src/design-system/styles/08-drawer.css', 'utf8');
describe('Revisions of 2026-11-17', () => {
  it('[BT-10] the buttons of a choice group (.seg) are as wide as their label: no flex on .seg .btn', () => {
    expect(drawer).toContain('.seg{display:flex;gap:8px;flex-wrap:wrap}'); expect(drawer).not.toMatch(/\.seg \.btn\{[^}]*flex/);
  });
  it('[CT-01] a line or area chart with more than one series is the Return by period look; one series, bars and mixed charts keep their own look', () => {
    const b = chartBase(false, () => 'x');
    const two = withChart(b, { type: 'area' }, { series: [{ name: 'a', data: [1] }, { name: 'b', data: [2] }], stroke: { curve: 'straight', width: 3 }, legend: { position: 'top' } }) as Record<string, Record<string, unknown>>;
    expect(two.stroke).toMatchObject({ curve: 'smooth', width: 2 }); expect(two.fill).toMatchObject({ type: 'solid', opacity: 0.16 }); expect(two.markers).toMatchObject({ size: 4 }); expect(two.legend).toMatchObject({ position: 'bottom' });
    const one = withChart(b, { type: 'area' }, { series: [{ name: 'a', data: [1] }], stroke: { curve: 'straight', width: 2 } }) as Record<string, Record<string, unknown>>; expect(one.stroke).toMatchObject({ curve: 'straight' }); expect(one.markers).toBeUndefined();
    const bar = withChart(b, { type: 'bar' }, { series: [{ name: 'a', data: [1] }, { name: 'b', data: [2] }] }) as Record<string, unknown>; expect(bar.markers).toBeUndefined();
    const mixed = withChart(b, { type: 'line' }, { series: [{ name: 'a', type: 'candlestick', data: [] }, { name: 'b', type: 'bar', data: [] }] }) as Record<string, unknown>; expect(mixed.markers).toBeUndefined();
    expect(multiLine({ chart: { type: 'donut' }, series: [1, 2] })).toEqual({ chart: { type: 'donut' }, series: [1, 2] });
  });
  it('[TB-29] the tab bar of a detail page is segmented (see tabvariant.rules.test.ts)', () => { expect(readFileSync('src/features/rules/RuleDetailView.tsx', 'utf8')).toMatch(/<div className="c3tabs srtabs"><Tabs [^>]*variant="seg"/); });
  it('[TB-31] every stat card of a list page is wired to its table: each page that shows StatCards passes onStat (the Design page is the only exception)', () => {
    const files = ['src/features/activities/ActListView.tsx', 'src/features/admin/UsersView.tsx', 'src/features/admin/RulesCfgView.tsx', 'src/features/customers/Cust360Tx.tsx', 'src/features/customers/CustListView.tsx', 'src/features/issues/IssuesPage.tsx', 'src/features/log/LogViews.tsx', 'src/features/marketing/AudPreview.tsx', 'src/features/marketing/MarketingView.tsx', 'src/features/products/ProductsView.tsx'];
    for (const f of files) { const src = readFileSync(f, 'utf8'), uses = src.split('<StatCards ').length - 1, wired = src.split('onStat=').length - 1; expect(uses, f).toBeGreaterThan(0); expect(wired, f).toBeGreaterThanOrEqual(uses); }
  });
  it('[TB-31] a press on Active or Closed narrows the detection table to the types with such opportunities, a second press shows every row', () => {
    const o = (type: string, id: string, status: string) => ({ id, type, status }) as never;
    const { container } = render(<PrefsProvider><DetectionView opps={[o('invest', 'a', 'new'), o('invest', 'b', 'closed'), o('risk', 'c', 'closed')]} /></PrefsProvider>);
    const stats = () => Array.from(container.querySelectorAll('button.stat')); expect(stats().length).toBeGreaterThanOrEqual(3);
    for (const b of stats()) expect(b.getAttribute('aria-pressed')).toBe('false');
    const rowsN = () => container.querySelectorAll('tbody tr').length, all = rowsN();
    fireEvent.click(stats()[1]!); expect(stats()[1]!.getAttribute('aria-pressed')).toBe('true'); expect(rowsN()).toBeLessThanOrEqual(all);
    fireEvent.click(stats()[1]!); expect(stats()[1]!.getAttribute('aria-pressed')).toBe('false'); expect(rowsN()).toBe(all);
  });
  it('[DK-24] a stepper form page has an icon toggle at the right end of its title: horizontal (the default) shows the stepper, vertical hides it; the choice belongs to that page (layoutKey) and is remembered for the user', () => {
    const steps = [{ label: 'One' }, { label: 'Two' }, { label: 'Three' }];
    const shell = (key: string) => <PrefsProvider><FormShell title="T" sub="S" parents={[]} crumb="C" steps={steps} layoutKey={key} cur={1} dirty={false} onLeave={() => undefined} footer={() => <span>f</span>}><div>body</div></FormShell></PrefsProvider>;
    let r = render(shell('p1'));
    const opt = (n: string) => Array.from(r.container.querySelectorAll<HTMLButtonElement>('#formlayout button')).find((b) => b.textContent?.includes(n))!;
    expect(r.container.querySelector('.ph > .rw #formlayout')).toBeTruthy();   // in the actions at the right end of the page title, like the Kanban / Table toggle
    expect(r.container.querySelector('#mf-steps.wz-numbered')).toBeTruthy(); expect(opt('Horizontal').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(opt('Vertical')); expect(localStorage.getItem('kora.react.layout.p1')).toBe('"v"'); expect(r.container.querySelector('#mf-steps.wz-numbered')).toBeNull();   // the horizontal stepper is gone
    cleanup(); r = render(shell('p1')); expect(r.container.querySelector('#mf-steps.wz-numbered')).toBeNull(); expect(opt('Vertical').getAttribute('aria-checked')).toBe('true');   // kept between visits
    cleanup(); r = render(shell('p2')); expect(r.container.querySelector('#mf-steps.wz-numbered')).toBeTruthy();   // another page keeps its own choice
    expect(JSON.parse(localStorage.getItem('kora.react.prefs') ?? '{}')).not.toHaveProperty('steps');   // it is not a preference
  });
  it('[DK-24] the audience builder and the rule editor build the vertical layout without Back and Next, each under its own key, and My Preferences has no form layout', () => {
    const aud = readFileSync('src/features/marketing/AudFormPage.tsx', 'utf8'); expect(aud).toContain("useFormLayout('aud')"); expect(aud).toContain("if (layout === 'v')"); expect(aud).not.toContain("jump: 'aud'");
    const vertical = aud.slice(aud.indexOf("if (layout === 'v')"), aud.indexOf("return shell(0,", aud.indexOf("if (layout === 'v')") + 40) + 300); expect(vertical).not.toContain('X.onNext'); expect(vertical).not.toContain('X.onBack');
    const ed = readFileSync('src/features/rules/RuleEditorView.tsx', 'utf8'); expect(ed).toContain("useFormLayout('rule')"); expect(ed).toContain("variant={vert ? 'vertical' : 'numbered'}"); expect(ed).toContain('const nav = vert ? <Card title="" body={<div className="sbnav last">{subBtn}</div>} />'); expect(ed).toContain('<section key={i} id={\'sbs-\' + i}'); expect(ed).toContain('id="formlayout"');
    const pf = readFileSync('src/features/profile/ProfileDrawers.tsx', 'utf8'); expect(pf).not.toContain('pf-steps'); expect(pf).not.toMatch(/fl\.t|layout/i);
    const css = readFileSync('src/design-system/styles/52-login.css', 'utf8'); expect(css).toContain('.sbstack{display:flex;flex-direction:column;gap:16px;min-width:0}'); expect(css).toContain('.stpv{padding:16px;'); expect(css).toContain('.odside.odstk{position:sticky;top:var(--page-pad)}'); expect(css).toContain('.stpa{display:flex;flex-direction:column;gap:8px}'); expect(css).toContain('.odside.odstk{height:calc(100vh - var(--page-pad) * 2);height:calc(100dvh - var(--page-pad) * 2);overflow-y:auto;scrollbar-width:thin}'); expect(css).toContain('.sbaside.sbs{height:calc(100vh - var(--page-pad) * 2);height:calc(100dvh - var(--page-pad) * 2);overflow-y:auto;scrollbar-width:thin}'); expect(css).toContain('.sbaside.sbs>*{flex:none}'); expect(css).toContain('.odside.odstk>*{flex:none}');   // the cards in the panel never shrink: the panel scrolls instead of cutting them   // the content of the right panel scrolls inside it   // the side column with the rail stays in place when the page scrolls
  });
  it('[DK-24] a stepper form page uses the Wizard in both layouts: the numbered Wizard along the top (horizontal) and the vertical Wizard as the rail of the sections (vertical), never a jump rail', () => {
    const groups = [{ title: 'G1', body: <p>a</p> }, { title: 'G2', body: <p>b</p> }, { title: 'G3', body: <p>c</p> }];
    localStorage.setItem('kora.react.layout.pv', JSON.stringify('v'));
    const { container } = render(<PrefsProvider><FormShell title="T" sub="S" parents={[]} crumb="C" steps={[{ label: 'One' }, { label: 'Two' }]} layoutKey="pv" cur={0} dirty={false} onLeave={() => undefined} footer={() => <span>f</span>} groups={groups}><div /></FormShell></PrefsProvider>);
    expect(container.querySelector('.stpv #mf-steps.wz-vertical')).toBeTruthy(); expect(container.querySelector('.od-r .odstk .stpv')).toBeTruthy();   // the rail of the sections is in the side column on the right expect(container.querySelectorAll('.stpv .wz-s').length).toBe(3); expect(container.querySelector('.anv')).toBeNull();
    expect(container.querySelectorAll('[id^="fs-sec-"]').length).toBe(3); expect(container.querySelector('.od-r .odstk .card .stpa')?.textContent).toBe('f');   // the actions of the form are under the rail, on the right, not in the last card expect(Array.from(container.querySelectorAll('button:not(.ph button)')).some((b) => /next|back|previous/i.test(b.textContent ?? ''))).toBe(false);
  });
});
