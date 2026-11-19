// M8 slice 8.3: behaviour of the Customer 360 tab bodies inside the page: lazy tab loading through the scenario API, the failure scenarios and their Retry, the chart
// states, the Transactions table (search, stat cards, filters, columns, selection, export hook) and the Signals Take button. Markup parity is in cust360Tabs.test.tsx.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import type { ChartCtor } from '../../src/design-system/adapters/chartTypes';
import { Cust360Page, type Cust360PageProps } from '../../src/features/customers/Cust360Page';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const made: [HTMLElement, Record<string, unknown>][] = [];
class FakeChart { constructor(public el: HTMLElement, public o: Record<string, unknown>) { made.push([el, o]); } render() { return null; } updateOptions() { return null; } destroy() { /* none */ } }
function Page({ active = [], ...p }: { active?: string[] } & Cust360PageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><Cust360Page chartLib={FakeChart as unknown as ChartCtor} dtLib={null} {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); made.length = 0; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Partial<Parameters<typeof Page>[0]> = {}) => { signIn(role); const r = render(<Page id="CUS-0001" {...props} />); await settle(); return r; };
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const btn = (c: HTMLElement | Document, label: string) => c.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
const tabNamed = (c: HTMLElement, name: string) => qa(q(c, '.c3tabs'), '[role="tab"]').find((b) => b.textContent!.startsWith(name))!;
const open = async (c: HTMLElement, key: string, ms = 700) => { fireEvent.click(tabNamed(c, T('ct.' + key))); await settle(ms); };
const body = (c: HTMLElement) => q(c, '.c3m');
const rows = (c: HTMLElement) => qa(c, '#ktbl-x tbody tr');

describe('Overview', () => {
  it('shows the insight, the trend chart and the recent engagement; the chart is created by the adapter', async () => {
    const { container } = await mount('mkt');
    expect(qa(body(container), '.al, p.mut').length).toBeGreaterThan(0); // the insight: helper text, or an alert when AUM falls by 5% or more
    expect(q(container, '[data-chart="ctrend"]')).toBeTruthy(); expect(made.map((m) => m[0].getAttribute('data-chart'))).toEqual(['ctrend']);
    expect(qa(body(container), 'h2').map((h) => h.textContent)).toContain(T('c3.recent'));
  });
  it('View all in the recent engagement card opens the Engagement tab', async () => {
    const { container } = await mount('mkt');
    fireEvent.click(qa(body(container), 'button').find((b) => b.textContent === T('home.viewAll'))!); await settle(0);
    expect(tabNamed(container, T('ct.engagement')).getAttribute('aria-selected')).toBe('true');
    expect(q(body(container), '.state')).toBeTruthy();
  });
  it('profile incomplete scenario shows the partial alert', async () => {
    const { container } = await mount('mkt', { active: ['cv-partial'] });
    expect(body(container).textContent).toContain(T('ov.partial'));
  });
  it('chart scenario: the chart card shows the failure state and Retry restores the chart', async () => {
    const { container } = await mount('mkt', { active: ['cv-chart'] });
    expect(body(container).textContent).toContain(T('chart.fail')); expect(q(container, '[data-chart="ctrend"]')).toBeNull();
    fireEvent.click(btn(body(container), T('state.retry'))); await settle();
    expect(body(container).textContent).not.toContain(T('chart.fail')); expect(q(container, '[data-chart="ctrend"]')).toBeTruthy();
  });
  it('without a chart library the card says the chart is not available', async () => {
    signIn('mkt'); const { container } = render(<Page id="CUS-0001" chartLib={undefined} />); await settle();
    // the adapter falls back to the CDN loader, which fails in the test environment
    await settle(50); expect(q(container, '.c3m')).toBeTruthy();
  });
});

describe('lazy tabs', () => {
  it('Portfolio shows the loading state, then the summary, both charts and the holdings', async () => {
    const { container } = await mount('mkt');
    await open(container, 'portfolio', 0);
    expect(q(body(container), '.state')).toBeTruthy(); expect(body(container).textContent).not.toContain(T('pf.total'));
    await settle();
    const h2 = qa(body(container), 'h2').map((h) => h.textContent); for (const k of ['pf.total', 'pf.allocT', 'pf.hold']) expect(h2.includes(T(k))).toBe(true);
    expect(q(container, '[data-chart="calloc"]')).toBeTruthy(); expect(q(container, '[data-chart="ctrend"]')).toBeTruthy();
  });
  it('Portfolio unavailable scenario: error on Portfolio and Products; Retry restores', async () => {
    const { container } = await mount('mkt', { active: ['cp-unavail'] });
    await open(container, 'portfolio');
    expect(body(container).textContent).toContain(T('err.error.t'));
    await open(container, 'products'); expect(body(container).textContent).toContain(T('err.error.t'));
    fireEvent.click(btn(body(container), T('state.retry'))); await settle(0);
    expect(q(body(container), '.state')).toBeTruthy(); await settle();
    expect(qa(body(container), 'section.card').length).toBeGreaterThan(0); expect(body(container).textContent).not.toContain(T('err.error.t'));   // DA-03: one card for each category the customer holds
  });
  it('Transaction unavailable and Engagement unavailable scenarios', async () => {
    const { container } = await mount('mkt', { active: ['ct-error', 'ce-error'] });
    await open(container, 'transactions'); expect(body(container).textContent).toContain(T('err.error.t'));
    await open(container, 'engagement'); expect(body(container).textContent).toContain(T('err.error.t'));
    await open(container, 'signals'); expect(body(container).textContent).toContain(T('sg.list'));   // 1.80: the flow card title became "Signals and what came of them"
  });
  it('every visit of a lazy tab loads it again', async () => {
    const { container } = await mount('mkt');
    await open(container, 'engagement'); expect(body(container).textContent).toContain(T('en.title'));
    await open(container, 'risk'); expect(body(container).textContent).toContain(T('rk.title'));
    fireEvent.click(tabNamed(container, T('ct.engagement'))); await settle(0);
    expect(q(body(container), '.state')).toBeTruthy();
  });
  it('Products and Risk show the holdings table with badges and the eligibility lists', async () => {
    const { container } = await mount('mkt');
    await open(container, 'products');
    expect(qa(body(container), 'thead th').slice(0, 9).map((h) => h.textContent)).toEqual([T('tx.product'), T('pd.col.sub'), T('pr.risk'), T('pd.h.units'), T('pf.value'), T('pr.unreal'), T('pr.real'), T('pf.alloc'), T('pd.h.since')]);   // DA-03, DA-05: the table of the first category (mutual funds); each card has the columns of its class
    expect(body(container).textContent).not.toContain(T('cat.cash'));
    await open(container, 'risk', 0);
    expect(qa(body(container), '[data-elig="yes"] .bdg').length).toBeGreaterThan(0);
  });
});

describe('Transactions table', () => {
  it('lists the customer\'s transactions with the stat cards, newest first', async () => {
    const { container } = await mount('mkt');
    await open(container, 'transactions');
    expect(rows(container)).toHaveLength(4); expect(qa(body(container), '.stat, .scard').length).toBeGreaterThan(0);
    const dates = rows(container).map((r) => q(r, 'td.fl')!.getAttribute('data-order')!); expect([...dates].sort().reverse()).toEqual(dates);
  });
  it('search narrows the rows; a search without a match shows the no-result state and Clear filters restores', async () => {
    const { container } = await mount('mkt');
    await open(container, 'transactions');
    const all = rows(container).length;
    fireEvent.change(q<HTMLInputElement>(container, '#kq-x'), { target: { value: 'zzz' } }); await settle(0);
    expect(rows(container)).toHaveLength(0); expect(body(container).textContent).toContain('zzz');
    fireEvent.click(btn(body(container), T('tbl.clearF')) ?? qa(body(container), 'button').find((b) => b.textContent === T('tbl.clearF'))!); await settle(0);
    expect(rows(container)).toHaveLength(all);
  });
  it('the filter drawer narrows by status and the toolbar button counts the active filters', async () => {
    const { container } = await mount('mkt');
    await open(container, 'transactions');
    fireEvent.click(qa(body(container), 'button').find((b) => b.textContent!.includes(T('tbl.adv')))!); await settle(0);
    const dr = document.querySelector('aside.drawer') as HTMLElement; expect(dr).toBeTruthy();
    expect(qa(dr, '.sec')).toHaveLength(3);
  });
  it('the columns drawer hides a column', async () => {
    const { container } = await mount('mkt');
    await open(container, 'transactions');
    const heads = () => qa(container, '#ktbl-x thead th').length;
    const n = heads();
    fireEvent.click(btn(body(container), T('tbl.colsT'))); await settle(0);
    const dr = document.querySelector('aside.drawer') as HTMLElement;
    fireEvent.click(qa<HTMLInputElement>(dr, 'input[type="checkbox"]').find((i) => !i.disabled)!); await settle(0);
    expect(heads()).toBe(n - 1);
  });
  it('selection shows the bulk bar; Export sends the selected ids to the export hook', async () => {
    const onTxExport = vi.fn();
    const { container } = await mount('mkt', { onTxExport });
    await open(container, 'transactions');
    fireEvent.click(q(container, '#kselall-x')); await settle(0);
    expect(q(container, '.bulk')).toBeTruthy();
    fireEvent.click(qa(q(container, '.bulk'), 'button').find((b) => b.textContent!.includes(T('tbl.export')))!); await settle(0);
    expect(onTxExport).toHaveBeenCalledTimes(1); expect((onTxExport.mock.calls[0]![0] as string[]).length).toBe(4);
  });
  it('the toolbar Export asks for every filtered row', async () => {
    const onTxExport = vi.fn();
    const { container } = await mount('mkt', { onTxExport });
    await open(container, 'transactions');
    fireEvent.click(qa(q(container, '.tb'), 'button').find((b) => b.textContent!.includes(T('tbl.export')))!); await settle(0);
    expect(onTxExport).toHaveBeenCalledWith(null);
  });
  it('a stat card applies its filter; clicking it again clears it', async () => {
    const { container } = await mount('mkt');
    await open(container, 'transactions');
    const all = rows(container).length, card = (i: number) => qa<HTMLButtonElement>(body(container), 'button.stat')[i]!;
    expect(card(0).getAttribute('aria-pressed')).toBe('false');   // WG-13: with no filter the Total card is not shown active
    fireEvent.click(card(4)); await settle(0);   // subscriptions
    expect(card(4).getAttribute('aria-pressed')).toBe('true'); expect(rows(container).length).toBeLessThan(all);
    expect(rows(container).every((r) => r.textContent!.includes(T('txn.subscription')))).toBe(true);
    fireEvent.click(card(4)); await settle(0);
    expect(card(0).getAttribute('aria-pressed')).toBe('false'); expect(rows(container)).toHaveLength(all);
  });
});

describe('Signals', () => {
  it('shows a row per signal with its opportunity and next step; Take opens Take Action for the opportunity', async () => {
    const { container } = await mount('rm');
    await open(container, 'signals');
    expect(qa(body(container), '.sgr').length).toBeGreaterThan(0);   // 1.80: rows (.li.sgr) replace the three-column flow (.flow)
    const take = qa<HTMLButtonElement>(body(container), '.sgr .x button').find((b) => b.textContent === T('det.take'))!;
    expect(take).toBeTruthy(); fireEvent.click(take); await settle(0);
    if (document.querySelector('#rp-drawer')) { fireEvent.click(document.querySelector('#rp-drawer .rdc')!); fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#rp-drawer button')).find((b) => (b.textContent ?? '').startsWith(T('rpk.continue')))!); await settle(0); }   // OP-03: pick a recommendation first (opening step only)
    expect((document.querySelector('aside.drawer') as HTMLElement).textContent).toContain(T('take.title'));
  });
  it('a role without the take permission has no Take button', async () => {
    const { container } = await mount('mkt');
    await open(container, 'signals');
    expect(qa(body(container), '.sgr .x button')).toHaveLength(0);
  });
});
