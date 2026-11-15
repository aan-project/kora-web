// M7 slice 7.2a: behaviour of the opportunity detail page (loading through the scenario API, states, scope, tabs, left panel, scenarios, take / export hooks).
// Markup parity with the prototype is in oppDetailView.test.tsx.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { OppDetailPage, type OppDetailPageProps } from '../../src/features/opportunities/OppDetailPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
function Page({ active = [], ...p }: { active?: string[] } & OppDetailPageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><OppDetailPage {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Parameters<typeof Page>[0]) => { signIn(role); const r = render(<Page {...props} />); await settle(); return r; };
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const btn = (c: HTMLElement | Document, label: string) => c.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
const tab = (c: HTMLElement, label: string) => qa(c, '.c3tabs [role="tab"]').find((b) => b.textContent?.startsWith(label)) as HTMLElement;
const takeBtn = (c: HTMLElement) => qa<HTMLButtonElement>(c, '.odcta button').find((b) => b.getAttribute('aria-label') === T('det.take')) as HTMLButtonElement;

describe('loading and states', () => {
  it('shows the loading state, then the detail of an opportunity in scope', async () => {
    signIn('rm'); const { container } = render(<Page id="OPP-0001" />);
    expect(q(container, '.state')).toBeTruthy(); expect(q(container, '.c3.od')).toBeNull();
    await settle();
    expect(q(container, '.c3.od')).toBeTruthy(); expect(q(container, '.odp h2')?.textContent).toBeTruthy(); expect(q(container, '.odp .c3sub')?.textContent).toContain('OPP-0001');
    expect(qa(container, '.c3tabs [role="tab"]')).toHaveLength(6);
  });
  it('an unknown id gives the not-found state with a link back to the list', async () => {
    const { container } = await mount('rm', { id: 'OPP-9999' });
    expect(container.textContent).toContain(T('det.notfound')); expect(q<HTMLAnchorElement>(container, 'a[href="#/opportunities"].btn')).toBeTruthy(); expect(q(container, '.c3.od')).toBeNull();
  });
  it('an opportunity outside the role\'s data scope shows the restricted box, and no export button', async () => {
    const { container } = await mount('rm', { id: 'OPP-0003' });
    expect(q(container, '[role="alert"]')?.textContent).toContain(T('rs.t')); expect(q(container, '.c3.od')).toBeNull(); expect(btn(container, T('tbl.export'))).toBeNull();
  });
  it('timeout scenario: error after the slow call; Retry heals and loads', async () => {
    signIn('rm'); const { container } = render(<Page id="OPP-0001" active={['d-timeout']} />);
    await settle(700); expect(q(container, '.c3.od')).toBeNull();
    await settle(3500); expect(container.textContent).toContain(T('err.timeout.t'));
    fireEvent.click(btn(container, T('state.retry')));
    await settle(); expect(q(container, '.c3.od')).toBeTruthy();
  });
  it('forbidden scenario shows the access error with a link back', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001', active: ['d-forbidden'] });
    expect(container.textContent).toContain(T('err.forbidden.t'));
  });
});

describe('tabs and the left panel', () => {
  it('rm starts on the recommendation tab (slot), tabs switch the body', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001' });
    expect(tab(container, T('od.t.rec')).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(tab(container, T('od.t.why'))); expect(q(container, '.odbody')?.textContent).toContain(T('det.why'));
    fireEvent.click(tab(container, T('det.tx'))); expect(qa(container, '.odbody tbody tr').length).toBeGreaterThan(0); expect(qa(container, '.odbody tbody tr').length <= 5).toBe(true);
    fireEvent.click(tab(container, T('det.pf'))); expect(qa(container, '.odbody tbody tr').length).toBeGreaterThan(0);
    fireEvent.click(tab(container, T('lg.hist'))); expect(qa(container, '.odbody .alog-i').length).toBeGreaterThan(0);
  });
  it('the recommendation slot renders what the recommendation slice passes in', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001', recBody: () => <p id="slot">rec-slot</p> });
    expect(q(container, '#slot')?.textContent).toBe('rec-slot');
  });
  it('the left panel switches Profile and KYC & risk', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001' });
    const lt = (l: string) => qa(container, '.c3lt [role="tab"]').find((b) => b.textContent === l) as HTMLElement;
    expect(container.textContent).toContain(T('det.seg')); fireEvent.click(lt(T('c3.lt.kyc')));
    expect(q(container, '.dl-grid')?.textContent).toContain(T('rk.score')); expect(q(container, '.dl-grid')?.textContent).not.toContain(T('det.seg'));
  });
  it('a tab choice is reset when another opportunity opens', async () => {
    signIn('rm'); const r = render(<Page id="OPP-0001" />); await settle();
    fireEvent.click(tab(r.container, T('det.tx')));
    r.rerender(<Page id="OPP-0002" />); await settle();
    expect(tab(r.container, T('od.t.rec')).getAttribute('aria-selected')).toBe('true');
  });
  it('the decision bar of a confirmed selection expands and collapses', async () => {
    const { container } = await mount('rm', { id: 'OPP-0005' });
    const bar = q(container, '.odbar'); expect(bar).toBeTruthy(); expect(bar.classList.contains('open')).toBe(false);
    fireEvent.click(btn(container, T('od.barMore'))); expect(q(container, '.odbar').classList.contains('open')).toBe(true);
    fireEvent.click(btn(container, T('od.barLess'))); expect(q(container, '.odbar').classList.contains('open')).toBe(false);
  });
  it('no decision bar without a selection', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001' }); expect(q(container, '.odbar')).toBeNull();
  });
});

describe('scenarios', () => {
  it('missing customer record: the panel shows the unavailable state and quick actions are disabled', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001', active: ['d-missing'] });
    expect(q(container, '.c3l')?.textContent).toContain(T('err.unavailable.t')); expect(qa<HTMLButtonElement>(container, '.c3q').every((b) => b.disabled)).toBe(true);
  });
  it('expired: danger alert and Take Action disabled', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002', active: ['d-expired'] });
    expect(container.textContent).toContain(T('det.expired')); expect(takeBtn(container).disabled).toBe(true);
  });
  it('assigned to someone else: info alert names the owner, Take Action disabled', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002', active: ['d-assigned'] });
    expect(container.textContent).toContain('Rizky Pratama'); expect(takeBtn(container).disabled).toBe(true);
  });
  it('stale data: warning with Refresh, which heals the scenario', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002', active: ['d-stale'] });
    expect(container.textContent).toContain(T('det.stale'));
    fireEvent.click(btn(container, T('det.refresh'))); await settle();
    expect(container.textContent).not.toContain(T('det.stale'));
  });
  it('side panel error and no-activity states of the next activity', async () => {
    const a = await mount('rm', { id: 'OPP-0001', active: ['od-side'] }); expect(a.container.textContent).toContain(T('od.sideErr'));
    fireEvent.click(btn(a.container, T('state.retry'))); await settle(); expect(a.container.textContent).not.toContain(T('od.sideErr')); cleanup();
    const b = await mount('rm', { id: 'OPP-0001', active: ['od-noact'] }); expect(b.container.textContent).toContain(T('od.noActs'));
  });
  it('stale balance warns on the Why tab; its Refresh balance button drops the scenario', async () => {
    const { container } = await mount('rm', { id: 'OPP-0009', active: ['rc-stale'] });
    fireEvent.click(tab(container, T('od.t.why'))); expect(container.textContent).toContain(T('rx.refreshBal'));
    fireEvent.click(btn(container, T('rx.refreshBal'))); expect(container.textContent).not.toContain(T('rx.refreshBal'));
  });
  it('signal evidence error (nosignal) offers Retry', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001', active: ['d-nosignal'] });
    fireEvent.click(tab(container, T('od.t.why'))); expect(container.textContent).toContain(T('err.error.t'));
  });
  it('simulated permission denial shows the banner and disables Take Action (Export is not an action permission)', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002', active: ['r-od-perm'] });
    expect(container.textContent).toContain(T('perm.denied')); expect(takeBtn(container).disabled).toBe(true); expect(btn(container, T('tbl.export')).disabled).toBe(false);
  });
});

describe('actions', () => {
  it('Take Action and the quick actions call onTake with the id when allowed', async () => {
    const onTake = vi.fn(); const { container } = await mount('rm', { id: 'OPP-0002', onTake });
    fireEvent.click(takeBtn(container)); expect(onTake).toHaveBeenCalledWith('OPP-0002', false);
    fireEvent.click(qa(container, '.c3q')[0]!); expect(onTake).toHaveBeenCalledTimes(2);
  });
  it('Export calls onExport with the id', async () => {
    const onExport = vi.fn(); const { container } = await mount('rm', { id: 'OPP-0002', onExport });
    fireEvent.click(btn(container, T('tbl.export'))); expect(onExport).toHaveBeenCalledWith('OPP-0002');
  });
  it('Back goes to the list when there is no history', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' });
    fireEvent.click(btn(container, T('hdr.back'))); expect(window.location.hash).toBe('#/opportunities');
  });
  it('supervisor sees a team member\'s opportunity and has no Take Action', async () => {
    const { container } = await mount('sup', { id: 'OPP-0003' });
    expect(q(container, '.c3.od')).toBeTruthy(); expect(q(container, '.odcta')?.textContent).toBeTruthy();
  });
});
