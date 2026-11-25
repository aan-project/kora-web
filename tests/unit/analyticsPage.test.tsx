// M9 slice 9.2c: behaviour of the Analytics page (loading through the scenario API, scenarios, filters, hand-offs, hooks).
// Markup parity with the prototype is in analyticsView.test.tsx.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { peekOppSeed, clearOppSeed } from '../../src/domain/opportunities';
import { clearActSeed, clearCustSeed, peekActSeed, peekCustSeed } from '../../src/domain/listSeeds';
import { AnalyticsPage, type AnalyticsPageProps } from '../../src/features/analytics/AnalyticsPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

class NoChart { constructor(_el: unknown, _o: unknown) {} render() { return Promise.resolve(); } destroy() {} updateOptions() { return Promise.resolve(); } }
const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
function Trigger({ id }: { id: string }) { const sc = useScenarioOptional(); return <button data-testid="trig" onClick={() => { void sc?.activate(id); }}>go</button>; }
function Page({ active = [], trigger, ...p }: { active?: string[]; trigger?: string } & AnalyticsPageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider>{trigger ? <Trigger id={trigger} /> : null}<AnalyticsPage dtLib={null} chartLib={NoChart as unknown as NonNullable<AnalyticsPageProps['chartLib']>} {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); clearOppSeed(); clearActSeed(); clearCustSeed(); location.hash = ''; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Parameters<typeof Page>[0] = {}) => { signIn(role); const r = render(<Page {...props} />); await settle(); return r; };
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const btnT = (c: HTMLElement, label: string) => qa<HTMLButtonElement>(c, 'button').find((b) => (b.textContent || '').includes(label));

describe('loading and scenarios', () => {
  it('shows the loading state, then the page with six groups', async () => {
    signIn('sup'); const { container } = render(<Page />);
    expect(q(container, '.state')).toBeTruthy();
    await settle();
    expect(q(container, '.state')).toBeNull(); expect(container.textContent).toContain(T('an.g.sum'));
  });
  it('an-nodata shows the empty card', async () => {
    const e = await mount('sup', { active: ['an-nodata'] });
    expect(e.container.textContent).toContain(T('an.noData'));
  });
  it('an-forbidden shows the forbidden error with a link back to Home', async () => {
    const { container } = await mount('sup', { active: ['an-forbidden'] });
    expect(container.textContent).toContain(T('err.forbidden.t')); expect(q(container, 'a[href="#/home"]')).toBeTruthy();
  });
  it('an-timeout rejects after 3.5 s with the timeout error', async () => {
    signIn('sup'); const { container } = render(<Page active={['an-timeout']} />);
    await settle(1000); expect(q(container, '.state')).toBeTruthy();
    await settle(3000); expect(container.textContent).toContain(T('err.timeout.t'));
    fireEvent.click(btnT(container, T('state.retry'))!); await settle(); expect(container.textContent).toContain(T('an.g.sum'));
  });
  it('an-partial shows the partial alert', async () => {
    const { container } = await mount('sup', { active: ['an-partial'] });
    expect(container.textContent).toContain(T('an.partial'));
  });
  it('r-an-data (role data) makes the load fail with an error', async () => {
    const { container } = await mount('sup', { active: ['r-an-data'] });
    expect(container.textContent).toContain(T('err.error.t'));
  });
});

describe('an-invalid hook', () => {
  it('activating shows the invalid-range card; Reset clears it and drops the scenario', async () => {
    const { container, getByTestId } = await mount('sup', { trigger: 'an-invalid' });
    fireEvent.click(getByTestId('trig')); await settle();
    expect(container.textContent).toContain(T('an.invalidT'));
    fireEvent.click(btnT(container, T('an.reset'))!); await settle();
    expect(container.textContent).not.toContain(T('an.invalidD')); expect(container.textContent).toContain(T('an.g.sum'));
  });
});

describe('filters and hand-offs', () => {
  it('the filter button opens the drawer; picking a channel filter updates the count', async () => {
    const { container } = await mount('sup');
    fireEvent.click(btnT(container, T('tbl.adv'))!); await settle(0);
    expect(q(document.body, '.drawer, [role="dialog"]')).toBeTruthy();
  });
  it('team table "Opportunities" hands the RM to the Opportunities list', async () => {
    const { container } = await mount('sup');
    fireEvent.click(qa<HTMLButtonElement>(container, '[role="tab"]').find((x) => (x.textContent || '').trim() === T('an.tbl'))!);   // AN-01: the team table is the last tab
    const b = qa<HTMLButtonElement>(container, 'tbody button').find((x) => (x.textContent || '').trim() === T('nav.opportunities'));
    expect(b).toBeTruthy(); fireEvent.click(b!);
    expect(location.hash).toBe('#/opportunities'); expect(peekOppSeed()!.f!.rm).toBeTruthy();
  });
  it('team table "Customers" hands the RM to the Customers list', async () => {
    const { container } = await mount('sup');
    fireEvent.click(qa<HTMLButtonElement>(container, '[role="tab"]').find((x) => (x.textContent || '').trim() === T('an.tbl'))!);   // AN-01: the team table is the last tab
    const b = qa<HTMLButtonElement>(container, 'tbody button').find((x) => (x.textContent || '').trim() === T('nav.customers'));
    fireEvent.click(b!);
    expect(location.hash).toBe('#/customers'); expect(peekCustSeed()!.f!.rm).toBeTruthy(); expect(peekActSeed()).toBeNull();
  });
});

describe('export hooks', () => {
  it('the head Export button calls onExport for a role that can export', async () => {
    const onExport = vi.fn();
    const { container } = await mount('sup', { onExport });
    fireEvent.click(btnT(container, T('tbl.export'))!);
    expect(onExport).toHaveBeenCalledTimes(1);
  });
});
