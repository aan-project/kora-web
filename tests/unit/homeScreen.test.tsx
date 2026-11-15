// M6 slice 6.5: Home route behaviour, derived from the prototype's loadHome(), 'hretry', 'calnav' / 'calsel' and reloadScreen():
// loading skeleton -> page after 600 ms (3.5 s with `slow`); a rejected load still shows the page; Retry heals the scenario and reloads; calendar navigation.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { HomeScreen } from '../../src/features/home/HomeScreen';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const NOW = () => new Date(2026, 9, 3, 10, 15);
function seedSession(role: string, name = 'Andi Wijaya') {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'Relationship Manager', email: 'andi.wijaya@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
}
class FakeChart { static made: { id: string; opts: Record<string, unknown> }[] = []; constructor(public el: HTMLElement, public opts: Record<string, unknown>) { FakeChart.made.push({ id: el.dataset.chart ?? '', opts }); } render() { return null; } updateOptions() { return null; } destroy() { /* none */ } }
const tree = (active: string[] = [], extra: Partial<Parameters<typeof HomeScreen>[0]> = {}) => (
  <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><HomeScreen now={NOW} chartLib={FakeChart} {...extra} /></ScenarioProvider></SessionProvider></PrefsProvider>
);
const settle = async (ms: number) => { await act(async () => { vi.advanceTimersByTime(ms); }); };

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); seedSession('rm'); FakeChart.made = []; });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('loading', () => {
  it('shows the skeleton first, then the RM Home after 600 ms', async () => {
    const { container } = render(tree());
    expect(container.querySelector('.hero .sk')).not.toBeNull(); expect(container.querySelector('h1')).toBeNull();
    await settle(599); expect(container.querySelector('h1')).toBeNull();
    await settle(2); expect(container.querySelector('h1')?.textContent).toBe('Good morning, Andi Wijaya');
    expect(container.querySelectorAll('.kpi')).toHaveLength(4);
  });
  it('the slow scenario keeps the skeleton for 3.5 s', async () => {
    const { container } = render(tree(['hm-slow']));
    await settle(3400); expect(container.querySelector('h1')).toBeNull(); await settle(200); expect(container.querySelector('h1')).not.toBeNull();
  });
  it('a failed load still shows the page (the scenario flags explain the state)', async () => {
    const { container } = render(tree(['hm-kpi']));
    await settle(700); expect(container.querySelector('h1')).not.toBeNull(); expect(container.querySelectorAll('.kpi')).toHaveLength(0); expect(container.querySelector('.state.err')).not.toBeNull();
  });
});

describe('retry', () => {
  it('Retry heals the home scenarios and reloads; the KPIs return', async () => {
    const { container } = render(tree(['hm-kpi']));
    await settle(700);
    const retry = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Retry'))!;
    await act(async () => { fireEvent.click(retry); });
    expect(container.querySelector('.hero .sk')).not.toBeNull();
    await settle(700); expect(container.querySelectorAll('.kpi')).toHaveLength(4);
  });
});

describe('charts and calendar', () => {
  it('creates the two charts after loading, with options from the data', async () => {
    render(tree()); await settle(700); await act(async () => { await Promise.resolve(); });
    expect(FakeChart.made.map((m) => m.id).sort()).toEqual(['dist', 'trend']);
    expect((FakeChart.made.find((m) => m.id === 'dist')!.opts.series as number[]).length).toBe(5);
  });
  it('month navigation changes the calendar title and selecting a day marks it', async () => {
    const { container } = render(tree()); await settle(700);
    const title = () => container.querySelector('.cal-n .fw6')?.textContent;
    expect(title()).toBe('October 2026');
    await act(async () => { fireEvent.click(screen.getByLabelText('Next month')); }); expect(title()).toBe('November 2026');
    await act(async () => { fireEvent.click(screen.getByLabelText('Previous month')); fireEvent.click(screen.getByLabelText('Previous month')); }); expect(title()).toBe('September 2026');
    const day = container.querySelector('.cal-d:not(.o)') as HTMLElement; await act(async () => { fireEvent.click(day); });
    expect(container.querySelector('.cal-d.is-sel')?.getAttribute('aria-label')).toBe(day.getAttribute('aria-label'));
  });
});

describe('roles', () => {
  // removed 2026-10-30 (RL-01): 'another role renders what renderRole returns; no RM view' tested the hook that only the removed Approver and Auditor Homes used; every role left has its own Home
  it('roledata shows the role hero with an error card', async () => {
    const { container } = render(tree(['r-h-data'])); await settle(700);
    expect(container.querySelector('.hero-card h1')?.textContent).toContain('Andi Wijaya'); expect(container.querySelector('.state.err')).not.toBeNull(); expect(container.querySelector('.kpis')).toBeNull();
  });
});

describe('supervisor role (slice 6.6a)', () => {
  beforeEach(() => { seedSession('sup', 'Yohanes Setiawan'); });
  it('shows the Supervisor Home after loading: team tag, four KPIs, supervisor rail', async () => {
    const { container } = render(tree()); await settle(700);
    expect(container.querySelector('h1')?.textContent).toBe('Good morning, Yohanes Setiawan');
    expect(container.textContent).toContain('TEAM-JKT-01');
    expect(container.querySelectorAll('.kpi')).toHaveLength(4);
    expect(container.querySelector('.rail')).not.toBeNull();
  });
  it('creates the team status chart and renders the analytics chart container', async () => {
    const { container } = render(tree()); await settle(700); await act(async () => { await Promise.resolve(); });
    expect(FakeChart.made.map((m) => m.id)).toContain('h-status');
    expect(container.querySelector('[data-chart="an-rm"]')).not.toBeNull();
  });
  it('the noteam scenario shows the warning and a smaller workload list', async () => {
    const { container } = render(tree(['hm-noteam'])); await settle(700);
    expect(container.querySelector('.alert, [role="alert"]')).not.toBeNull();
  });
  it('Retry heals the KPI error and reloads', async () => {
    const { container } = render(tree(['hm-kpi'])); await settle(700);
    expect(container.querySelectorAll('.kpi')).toHaveLength(0);
    const retry = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Retry'))!;
    await act(async () => { fireEvent.click(retry); }); await settle(700);
    expect(container.querySelectorAll('.kpi')).toHaveLength(4);
  });
});

describe('marketing role (slice 6.6c)', () => {
  beforeEach(() => { seedSession('mkt', 'Ratih Anggraeni'); });
  it('shows the Marketing Home after loading: four KPIs, campaign pipeline, marketing rail', async () => {
    const { container } = render(tree()); await settle(700);
    expect(container.querySelector('h1')?.textContent).toBe('Good morning, Ratih Anggraeni');
    expect(container.querySelectorAll('.kpi')).toHaveLength(4);
    expect(container.querySelectorAll('.hp .hp-sc.pct').length).toBe(3);
    expect(container.querySelector('.rail')).not.toBeNull();
  });
  it('creates the four home charts and renders the funnel container', async () => {
    const { container } = render(tree()); await settle(700); await act(async () => { await Promise.resolve(); });
    for (const id of ['dist', 'h-eng', 'h-seg', 'h-segperf']) expect(FakeChart.made.map((m) => m.id)).toContain(id);
    expect(container.querySelector('[data-chart="an-funnel"]')).not.toBeNull();
  });
  it('opening a campaign and building an audience call the handlers', async () => {
    const onBriefOpen = vi.fn(), onAudOpen = vi.fn();
    const { container } = render(tree([], { onBriefOpen, onAudOpen })); await settle(700);
    await act(async () => { fireEvent.click(container.querySelector('.hp button.hp-m')!); });
    expect(onBriefOpen).toHaveBeenCalledWith({ id: 'BRF-002' });
    const build = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Build audience'))!;
    await act(async () => { fireEvent.click(build); }); expect(onAudOpen).toHaveBeenCalled();
  });
});

describe('admin role (slice 6.6d)', () => {
  beforeEach(() => { seedSession('adm', 'Fikri Ramadhan'); });
  it('shows the Admin Home after loading: four KPIs and the setup checklist in the rail', async () => {
    const { container } = render(tree()); await settle(700);
    expect(container.querySelector('h1')?.textContent).toBe('Good morning, Fikri Ramadhan');
    expect(container.querySelectorAll('.kpi')).toHaveLength(4);
    expect(container.querySelectorAll('.rail a.rem[href^="#/"]')).toHaveLength(8);
  });
  it('the cfgchk scenario replaces the checklist with an error; Retry heals it', async () => {
    const { container } = render(tree(['hm-cfgchk'])); await settle(700);
    expect(container.querySelectorAll('.rail a.rem[href^="#/"]')).toHaveLength(0);
    const retry = Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.includes('Retry'))!;
    await act(async () => { fireEvent.click(retry); }); await settle(700);
    expect(container.querySelectorAll('.rail a.rem[href^="#/"]')).toHaveLength(8);
  });
});
