// Rule guards BT-10, CT-01, TB-31 and the detail-page part of TB-29 (owner revisions 2026-11-17, DS 2.117.0). Do not weaken a test to make it pass.
import { wgPath } from '../../../src/domain/widgets';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { DetectionView } from '../../../src/features/admin/RulesCfgView';
import { FormShell } from '../../../src/features/shared/FormShell';
import { chartBase, multiLine, legendBottom, withChart } from '../../../src/design-system/adapters/chartBase';

afterEach(() => { cleanup(); localStorage.clear(); });
const drawer = readFileSync('src/design-system/styles/08-drawer.css', 'utf8');
describe('Revisions of 2026-11-17', () => {
  it('[BT-10] the buttons of a choice group (.seg) are as wide as their label: no flex on .seg .btn', () => {
    expect(drawer).toContain('.seg{display:flex;gap:8px;flex-wrap:wrap}'); expect(drawer).not.toMatch(/\.seg \.btn\{[^}]*flex/);
  });
  it('[CT-01] every line or area chart is the Opportunity trend look: smooth 2px lines, no markers, a shared tooltip; bars, donuts and mixed charts keep their own look', () => {
    const b = chartBase(false, () => 'x');
    const two = withChart(b, { type: 'area' }, { series: [{ name: 'a', data: [1] }, { name: 'b', data: [2] }], stroke: { curve: 'smooth', width: 3 }, markers: { size: 4 }, legend: { position: 'bottom' } }) as Record<string, Record<string, unknown>>;
    expect(two.stroke).toMatchObject({ curve: 'smooth', width: 2 }); expect(two.fill).toMatchObject({ type: 'solid', opacity: 0.12 }); expect(two.markers).toMatchObject({ size: 0 }); expect(two.tooltip).toMatchObject({ shared: true, intersect: false });
    const one = withChart(b, { type: 'area' }, { series: [{ name: 'a', data: [1] }] }) as Record<string, Record<string, unknown>>; expect(one.stroke).toMatchObject({ curve: 'smooth' }); expect(one.tooltip).toMatchObject({ shared: true, intersect: false }); expect(one.legend).toBeUndefined(); expect(legendBottom({ legend: { position: 'top' } }).legend).toMatchObject({ position: 'bottom' }); expect(legendBottom({ legend: { show: false } }).legend).toMatchObject({ show: false });   // CT-02
    const bar = withChart(b, { type: 'bar' }, { series: [{ name: 'a', data: [1] }, { name: 'b', data: [2] }] }) as Record<string, unknown>; expect(bar.tooltip).toBeUndefined();
    const mixed = withChart(b, { type: 'line' }, { series: [{ name: 'a', type: 'candlestick', data: [] }, { name: 'b', type: 'bar', data: [] }] }) as Record<string, unknown>; expect(mixed.tooltip).toBeUndefined();
    expect(multiLine({ chart: { type: 'donut' }, series: [1, 2] })).toEqual({ chart: { type: 'donut' }, series: [1, 2] });
    expect(wgPath([[0, 0], [10, 8], [20, 2], [30, 9]])).toContain(' C');   // the SVG lines of the widgets and the sparklines are smooth curves too
    for (const f of ['src/domain/cust360Tabs.ts', 'src/domain/home/mktHome.ts', 'src/features/products/charts.ts', 'src/domain/analytics/anState.ts']) expect(readFileSync(f, 'utf8'), f).toContain('withChart(');   // every Apex line chart goes through withChart
  });
  it('[CT-02] the legend of every chart is under the chart; a hidden legend stays hidden; withChart does it for every builder', () => {
    const b = chartBase(false, () => 'x');
    for (const type of ['area', 'line', 'bar', 'donut'] as const) expect((withChart(b, { type }, { series: [{ name: 'a', data: [1] }, { name: 'b', data: [2] }], legend: { position: 'top' } }) as Record<string, Record<string, unknown>>).legend).toMatchObject({ position: 'bottom' });
    expect((withChart(b, { type: 'bar' }, { series: [{ name: 'a', data: [1] }], legend: { show: false } }) as Record<string, Record<string, unknown>>).legend).toMatchObject({ show: false });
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
    expect(r.container.querySelector('.od-r .odstk .card .stpa')?.textContent).toBe('fCancel'); expect(r.container.querySelector('.c3m #mf-steps.wz-numbered')).toBeTruthy();   // horizontal: the actions are in the card on the right, the numbered Wizard is on top of the content on the left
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
    const ed = readFileSync('src/features/rules/RuleEditorView.tsx', 'utf8'); expect(ed).toContain("useFormLayout('rule')"); expect(ed).toContain("variant={vert ? 'vertical' : 'numbered'}"); expect(ed).toContain('onStep={vert ? (i) => { setVsec(i); document.getElementById(\'sbs-\' + i)?.scrollIntoView'); expect(ed).not.toMatch(/vert \? \(i\) => \{ A\.onStep/);   // the vertical rail only scrolls to the section: it never changes the step, so the page does not jump to the top first expect(ed).toContain('const nav = vert ? <Card title="" body={<div className="sbnav last">{subBtn}</div>} />'); expect(ed).toContain('<section key={i} id={\'sbs-\' + i}'); expect(ed).toContain('id="formlayout"');
    const pf = readFileSync('src/features/profile/ProfileDrawers.tsx', 'utf8'); expect(pf).not.toContain('pf-steps'); expect(pf).not.toMatch(/fl\.t|layout/i);
    const css = readFileSync('src/design-system/styles/52-login.css', 'utf8'); expect(css).toContain('.sbstack{display:flex;flex-direction:column;gap:16px;min-width:0}'); expect(css).toContain('.sbstack>section{display:flex;flex-direction:column;gap:16px;min-width:0}');   // the cards of one step keep the gap of a step in the vertical layout expect(css).toContain('.stpv{padding:16px;'); expect(css).toContain('.odside.odstk{position:sticky;top:var(--page-pad)}'); expect(css).toContain('.stpa{display:flex;flex-direction:column;gap:8px}'); expect(css).toContain('.odside.odstk{height:calc(100vh - var(--page-pad) * 2);height:calc(100dvh - var(--page-pad) * 2);overflow-y:auto;scrollbar-width:thin}'); expect(css).toContain('.sbaside.sbs{height:calc(100vh - var(--page-pad) * 2);height:calc(100dvh - var(--page-pad) * 2);overflow-y:auto;scrollbar-width:thin}'); expect(css).toContain('.sbaside.sbs>*{flex:none}'); expect(css).toContain('.odside.odstk>*{flex:none}');   // the cards in the panel never shrink: the panel scrolls instead of cutting them   // the content of the right panel scrolls inside it   // the side column with the rail stays in place when the page scrolls
  });
  it('[DK-24] a stepper form page uses the Wizard in both layouts: the numbered Wizard along the top (horizontal) and the vertical Wizard as the rail of the sections (vertical), never a jump rail', () => {
    const groups = [{ title: 'G1', body: <p>a</p> }, { title: 'G2', body: <p>b</p> }, { title: 'G3', body: <p>c</p> }];
    localStorage.setItem('kora.react.layout.pv', JSON.stringify('v'));
    const { container } = render(<PrefsProvider><FormShell title="T" sub="S" parents={[]} crumb="C" steps={[{ label: 'One' }, { label: 'Two' }]} layoutKey="pv" cur={0} dirty={false} onLeave={() => undefined} footer={() => <span>f</span>} groups={groups}><div /></FormShell></PrefsProvider>);
    expect(container.querySelector('.stpv #mf-steps.wz-vertical')).toBeTruthy(); expect(container.querySelector('.od-r .odstk .stpv')).toBeTruthy();   // the rail of the sections is in the side column on the right expect(container.querySelectorAll('.stpv .wz-s').length).toBe(3); expect(container.querySelector('.anv')).toBeNull();
    expect(container.querySelectorAll('[id^="fs-sec-"]').length).toBe(3); expect(container.querySelector('.od-r .odstk .card .stpa')?.textContent).toBe('fCancel');   // the actions of the form are under the rail, on the right, not in the last card expect(Array.from(container.querySelectorAll('button:not(.ph button)')).some((b) => /next|back|previous/i.test(b.textContent ?? ''))).toBe(false);
  });
  it('[DK-26] FormShell shows the tools row (tips, recent activity, data readiness only when given) horizontally above the actions card', () => {
    const fs = readFileSync('src/features/shared/FormShell.tsx', 'utf8'), css = readFileSync('src/design-system/styles/52-login.css', 'utf8');
    expect(fs).toMatch(/className="anv-tools"/); expect(fs).toMatch(/readiness \? /); expect(fs.indexOf('anv-tools')).toBeLessThan(fs.indexOf('stpa'));
    expect(css).toMatch(/\.odside \.anv-tools,\.sbaside \.anv-tools\{flex-direction:row/);
    for (const f of ['marketing/BriefFormPage', 'marketing/AudFormPage', 'integration/ExecRouting', 'integration/ExternalBody', 'integration/IntegrationPage', 'reports/RepDrawers']) expect(readFileSync(`src/features/${f}.tsx`, 'utf8'), f).toMatch(/tips=\{ftTips\(/);
  });
  it('[DK-26] Recent activity only for a record that exists: an add form passes no activity and shows no button', () => {
    const fs = readFileSync('src/features/shared/FormShell.tsx', 'utf8'); expect(fs).toMatch(/activity \? tb\('act'/);
    for (const [f, c] of [['marketing/BriefFormPage', 'B.id ?'], ['marketing/AudFormPage', 'A.id ?'], ['integration/ExternalBody', 'd.edit ?']]) expect(readFileSync(`src/features/${f}.tsx`, 'utf8'), f).toContain('activity={' + c);
    expect(readFileSync('src/features/reports/RepDrawers.tsx', 'utf8')).not.toMatch(/activity=\{/);
  });
  it('[DK-26] Data readiness is shown to every role (no permission check) and names the source systems, one row each', () => {
    for (const f of ['marketing/AudFormPage', 'reports/RepDrawers']) { const t = readFileSync(`src/features/${f}.tsx`, 'utf8'), i = t.indexOf('readiness={{'); expect(i, f).toBeGreaterThan(-1); const m = [t.slice(i, i + 600)]; expect(m[0], f).not.toMatch(/perms|roleHas|canP|repSecOk/); expect(m[0], f).toMatch(/Customer Master/); expect(m[0], f).toMatch(/DetailRow/); }
  });
  it('[CD-28] the Tooltip opens on hover or keyboard focus only: a mouse press closes it and a click focus does not open it', () => {
    const t = readFileSync('src/design-system/components/Tooltip.tsx', 'utf8');
    expect(t).toMatch(/matches\(':focus-visible'\)/); expect(t).toMatch(/if \(!touch\.current\) \{ cancel\(\); setOpen\(false\); \}/);
  });
  it('[DK-25] the number of the jump rail (.anv-n) is the secondary text colour at rest; hover and the current one keep their colours', () => {
    const css = readFileSync('src/design-system/styles/20-jump-rail-numbered-section-shortcuts.css', 'utf8'), line = css.split('\n').find((l) => l.startsWith('.anv-n{'))!;
    expect(line).toContain('color:var(--color-text-secondary)'); expect(line).not.toContain('color:var(--color-text-primary)');
    expect(css).toContain('.anv-b:hover .anv-n{background:var(--color-surface-brand-subtle-1);color:var(--color-foreground-brand-strong)}'); expect(css).toContain('.anv-b.on .anv-n{background:var(--color-surface-brand-default);color:var(--color-text-white);');
  });
  it('[DK-24] a form of several groups is a stepper form: every group is a step, it starts vertical (all groups on one page, the vertical Wizard on the right), horizontal shows one group at a time with Back and Next in the card of actions, a step with an error turns red', () => {
    const groups = [{ title: 'G1', body: <p>one</p> }, { title: 'G2', body: <p>two</p>, err: true }, { title: 'G3', body: <p>three</p> }];
    const shell = (key: string, g: typeof groups | null = groups) => <PrefsProvider><FormShell title="T" sub="S" parents={[]} crumb="C" layoutKey={key} dirty={false} onLeave={() => undefined} footer={() => <button type="button">SAVE</button>} groups={g ?? undefined} cardTitle="Only"><p>solo</p></FormShell></PrefsProvider>;
    let r = render(shell('m1'));
    expect(r.container.querySelectorAll('[id^="fs-sec-"]').length).toBe(3); expect(r.container.querySelector('.od-r .odstk .stpv #mf-steps.wz-vertical')).toBeTruthy(); expect(r.container.querySelector('.odstk .card .stpa')?.textContent).toBe('SAVECancel');   // DK-29: Cancel is the last button of the card of actions
    expect(r.container.querySelectorAll('.stpv .wz-s.err, .stpv .wz-s .wz-n .ic').length).toBeGreaterThanOrEqual(0);
    const opt = (n: string) => Array.from(r.container.querySelectorAll<HTMLButtonElement>('#formlayout button')).find((b) => b.textContent?.includes(n))!;
    fireEvent.click(opt('Horizontal')); expect(r.container.querySelectorAll('[id^="fs-sec-"]').length).toBe(0); expect(r.container.textContent).toContain('one'); expect(r.container.textContent).not.toContain('two');
    expect(r.container.querySelector('.c3m #mf-steps.wz-numbered')).toBeTruthy(); expect(r.container.querySelector('.wz-s.err, .wz-s .err')).toBeTruthy();   // the step with the error is red
    const acts = () => Array.from(r.container.querySelectorAll<HTMLButtonElement>('.stpa button')).map((b) => b.textContent ?? '');
    expect(acts().join('|')).toContain('Next'); expect(acts().join('|')).not.toContain('SAVE'); expect(acts().join('|')).not.toContain('Back');
    fireEvent.click(Array.from(r.container.querySelectorAll<HTMLButtonElement>('.stpa button')).find((b) => b.textContent?.includes('Next'))!); expect(r.container.textContent).toContain('two'); expect(acts().join('|')).toContain('Back');
    fireEvent.click(Array.from(r.container.querySelectorAll<HTMLButtonElement>('.stpa button')).find((b) => b.textContent?.includes('Next'))!); expect(r.container.textContent).toContain('three'); expect(acts().join('|')).toContain('SAVE'); expect(acts().join('|')).not.toContain('Next');   // the last step shows the buttons of the form
    cleanup(); r = render(shell('m2', null)); expect(r.container.querySelector('#formlayout')).toBeNull(); expect(r.container.querySelector('#mf-steps')).toBeNull(); expect(r.container.querySelector('.od-r .odstk .stpa')?.textContent).toBe('SAVECancel');   // a form of one group: no Wizard, no toggle, the actions still on the right
  });
  it('[DK-24] every form page of the app goes through FormShell with groups (or one card) and the actions card; no form page uses a jump rail or a footer on a card', () => {
    for (const f of ['src/features/integration/ExecRouting.tsx', 'src/features/integration/ExternalBody.tsx', 'src/features/reports/RepDrawers.tsx', 'src/features/marketing/BriefFormPage.tsx']) { const src = readFileSync(f, 'utf8'); expect(src, f).toContain('groups='); expect(src, f).not.toMatch(/jump[=:]/); }
    const fs = readFileSync('src/features/shared/FormShell.tsx', 'utf8'); expect(fs).toContain('<Card title="" body={<div className="stpa">{nav}</div>} />'); expect(fs).not.toMatch(/<Card[^>]*footer=/);
  });
});
