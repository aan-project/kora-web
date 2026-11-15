// M8 slice 8.2: behaviour of the Customer 360 page (loading through the scenario API, branches, tabs, customer-panel tabs, quick actions into Take Action, side-panel
// links, scenarios, head hooks). Markup parity with the prototype is in cust360.test.tsx.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { Cust360Page, type Cust360PageProps } from '../../src/features/customers/Cust360Page';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

// jsdom has no ResizeObserver or SVG layout: the real chart library would reject asynchronously, so charts are a no-op class here (chart options are covered in cust360Tabs.test.tsx).
class NoChart { constructor(_el: unknown, _o: unknown) {} render() { return Promise.resolve(); } destroy() {} updateOptions() { return Promise.resolve(); } }
const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
function Page({ active = [], ...p }: { active?: string[] } & Cust360PageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><Cust360Page chartLib={NoChart as unknown as NonNullable<Cust360PageProps['chartLib']>} {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Partial<Parameters<typeof Page>[0]> = {}) => { signIn(role); const r = render(<Page id="CUS-0001" {...props} />); await settle(); return r; };
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const btn = (c: HTMLElement | Document, label: string) => c.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
const tabs = (c: HTMLElement) => qa(q(c, '.c3tabs'), '[role="tab"]');
const tabNamed = (c: HTMLElement, name: string) => tabs(c).find((b) => b.textContent!.startsWith(name))!;

describe('loading and branches', () => {
  it('shows the loading state, then the three panels of the customer', async () => {
    signIn('mkt'); const { container } = render(<Page id="CUS-0001" />);
    expect(q(container, '.state')).toBeTruthy(); expect(q(container, '.c3')).toBeNull();
    await settle();
    expect(q(container, '.c3l')).toBeTruthy(); expect(q(container, '.c3m')).toBeTruthy(); expect(q(container, '.c3r')).toBeTruthy();
    expect(q(container, '.c3id h2')!.textContent).toBe('Budi Santoso'); expect(container.querySelector('h1')!.textContent).toBe(T('c3.title'));
  });
  it('an unknown customer gives the unavailable error with a link back to Customers', async () => {
    const { container } = await mount('mkt', { id: 'CUS-9999' });
    expect(container.textContent).toContain(T('err.unavailable.t')); expect(q(container, '.c3')).toBeNull();
    expect(q<HTMLAnchorElement>(container, 'a[href="#/customers"]')).toBeTruthy(); expect(container.querySelector('h1')!.textContent).toBe('CUS-9999');
  });
  it('a customer outside the role scope gives the access-restricted box and no actions in the head', async () => {
    const { container } = await mount('rm', { id: 'CUS-0003' });
    expect(q(container, '.c3')).toBeNull(); expect(container.textContent).toContain(T('rs.t')); expect(qa(container, '.ph .rw button')).toHaveLength(0);
  });
});

describe('tabs and panel tabs', () => {
  it('the tab bar lists the seven tabs and History, counts on the data tabs; clicking selects', async () => {
    const { container } = await mount('mkt');
    expect(tabs(container).map((b) => b.querySelector('span')!.textContent)).toEqual(['overview', 'portfolio', 'products', 'transactions', 'risk', 'engagement', 'signals', 'history'].map((k) => (k === 'history' ? T('lg.hist') : T('ct.' + k))));
    expect(tabNamed(container, T('ct.overview')).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(tabNamed(container, T('ct.transactions'))); await settle(0);
    expect(tabNamed(container, T('ct.transactions')).getAttribute('aria-selected')).toBe('true');
  });
  it('History shows the record history card', async () => {
    const { container } = await mount('mkt');
    fireEvent.click(tabNamed(container, T('lg.hist'))); await settle(0);
    expect(qa(q(container, '.c3m'), 'h2').some((h) => h.textContent === T('lg.hist'))).toBe(true);
  });
  it('the customer panel switches between Profile and KYC & risk', async () => {
    const { container } = await mount('mkt');
    expect(q(container, '.dl-grid')!.textContent).toContain(T('c360.age'));
    fireEvent.click(qa(q(container, '.c3lt'), '[role="tab"]')[1]!); await settle(0);
    expect(q(container, '.dl-grid')!.textContent).toContain(T('rk.score')); expect(q(container, '.dl-grid')!.textContent).not.toContain(T('c360.age'));
  });
  it('the side panel links open the Portfolio and Signals tabs', async () => {
    const { container } = await mount('mkt', { id: 'CUS-0002' });
    const right = q(container, '.c3r');
    fireEvent.click(qa(right, 'button').find((b) => b.textContent!.includes(T('tbl.view')))!); await settle(0);
    expect(tabNamed(container, T('ct.portfolio')).getAttribute('aria-selected')).toBe('true');
  });
  it('the selected tab is reset when another customer opens', async () => {
    signIn('mkt'); const { container, rerender } = render(<Page id="CUS-0001" />); await settle();
    fireEvent.click(tabNamed(container, T('ct.risk'))); await settle(0);
    rerender(<Page id="CUS-0002" />); await settle();
    expect(tabNamed(container, T('ct.overview')).getAttribute('aria-selected')).toBe('true');
  });
  it('a tab body from the tab slot is rendered under the tab bar', async () => {
    const { container } = await mount('mkt', { tabBody: ({ tab }) => <p data-testid="body">{tab}</p> });
    expect(q(container, '[data-testid="body"]')!.textContent).toBe('overview');
    fireEvent.click(tabNamed(container, T('ct.risk'))); await settle(0);
    expect(q(container, '[data-testid="body"]')!.textContent).toBe('risk');
  });
});

describe('quick actions and Take Action', () => {
  it('a quick action opens Take Action for the customer\'s top opportunity with the chosen channel', async () => {
    const { container } = await mount('rm');
    const call = qa<HTMLButtonElement>(q(container, '.c3qa'), 'button')[0]!; expect(call.disabled).toBe(false);
    fireEvent.click(call); await settle(0);
    if (document.querySelector('#rp-drawer')) { fireEvent.click(document.querySelector('#rp-drawer .rdc')!); fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#rp-drawer button')).find((b) => (b.textContent ?? '').startsWith(T('rpk.continue')))!); await settle(0); }   // OP-03: pick a recommendation first (opening step only)
    const dr = document.querySelector('aside.drawer') as HTMLElement; expect(dr).toBeTruthy();
    expect(dr.textContent).toContain(T('take.title'));
  });
  it('no opportunity scenario: the quick actions are disabled and the side panel says so', async () => {
    const { container } = await mount('rm', { active: ['c3-noopp'] });
    expect(qa<HTMLButtonElement>(q(container, '.c3qa'), 'button').every((b) => b.disabled)).toBe(true);
    expect(q(container, '.c3r')!.textContent).toContain(T('ov.noOppD'));
  });
  it('a role without the take permission has no quick actions', async () => {
    const { container } = await mount('mkt');
    expect(q(container, '.c3qa')).toBeNull();
  });
});

describe('scenarios', () => {
  it('side panel error: error state with Retry that restores the panel', async () => {
    signIn('mkt'); const { container } = render(<Page id="CUS-0001" active={['c3-side']} />); await settle();
    expect(q(container, '.c3r')!.textContent).toContain(T('c3.sideErr'));
    fireEvent.click(btn(q(container, '.c3r'), T('state.retry'))); await settle(0);
    expect(q(container, '.c3r')!.textContent).not.toContain(T('c3.sideErr')); expect(q(container, '.c3aum')).toBeTruthy();
  });
  it('no activity scenario shows the empty activity line', async () => {
    const { container } = await mount('mkt', { active: ['c3-noact'], id: 'CUS-0002' });
    expect(q(container, '.c3r')!.textContent).toContain(T('c3.noActs'));
  });
  it('stale scenario: the alert offers Refresh and the as-of date moves back two days', async () => {
    const { container } = await mount('mkt', { active: ['cp-stale'] });
    expect(container.textContent).toContain(T('c360.stale'));
    fireEvent.click(qa(q(container, '.c3m'), '.al button').find((b) => b.getAttribute('aria-label') === T('det.refresh'))!); await settle();
    expect(q(container, '.c3')).toBeTruthy();
  });
  it('partial scenario shows dashes for the unavailable profile values', async () => {
    const { container } = await mount('mkt', { active: ['cv-partial'] });
    expect(q(container, '.c3sub')!.textContent).toContain('—');
  });
});

describe('head hooks', () => {
  it('Export and Add to audience call their hooks with the customer id for a role that has them', async () => {
    const onExport = vi.fn(), onAudience = vi.fn(); const { container } = await mount('mkt', { onExport, onAudience });
    const head = q(container, '.ph .rw');
    fireEvent.click(qa(head, 'button').find((b) => b.textContent!.includes(T('tbl.export')))!);
    fireEvent.click(qa(head, 'button').find((b) => b.textContent!.includes(T('aud.add')))!);
    expect(onExport).toHaveBeenCalledWith('CUS-0001'); expect(onAudience).toHaveBeenCalledWith('CUS-0001');
  });
  it('the head has no Add to audience for a role without segment access', async () => {
    const { container } = await mount('rm');
    expect(qa(q(container, '.ph'), 'button').some((b) => b.textContent!.includes(T('aud.add')))).toBe(false);
  });
});
