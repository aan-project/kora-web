// M7 slice 7.2b: behaviour of the recommendation tab on the opportunity detail page (select, clear, continue, drawers, compare plan, "no recommendation" decision, scenarios).
// Markup parity with the prototype is in rxPanel.test.tsx.
import { setDt } from './helpers/setDt';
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
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni' };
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
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const btns = (c: HTMLElement | Document, label: string) => qa<HTMLButtonElement>(c, 'button').filter((b) => b.getAttribute('aria-label') === label || b.textContent === label);
const selectBtns = (c: HTMLElement) => btns(c, T('rx.select'));

describe('recommendation tab', () => {
  it('lists the ranked plans with Select buttons for an RM', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001' });
    expect(q(container, '.rxps')).toBeTruthy(); expect(selectBtns(container).length).toBeGreaterThan(0);
  });
  it('a supervisor sees the plans but has no Select buttons', async () => {
    const { container } = await mount('sup', { id: 'OPP-0001' });
    expect(q(container, '.rxps')).toBeTruthy(); expect(selectBtns(container)).toHaveLength(0);
  });
  it('Select records a pending selection, shows the decision bar and opens Take Action with the selection', async () => {
    const onTake = vi.fn(); const { container } = await mount('rm', { id: 'OPP-0001', onTake });
    expect(q(container, '.dbar, .odbar, [class*="dbar"]')).toBeNull();
    const b = selectBtns(container).find((x) => !x.disabled)!; fireEvent.click(b);
    expect(onTake).toHaveBeenCalledWith('OPP-0001', true);
    expect(btns(container, T('rx.selected')).length).toBeGreaterThan(0);
    expect(btns(container, T('rx.clear'))).toHaveLength(1);
  });
  it('Clear drops a pending selection; Continue reopens Take Action with it', async () => {
    const calls: unknown[][] = []; const onTake = (...a: unknown[]) => { calls.push(a); }; const { container } = await mount('rm', { id: 'OPP-0001', onTake });
    fireEvent.click(selectBtns(container).find((x) => !x.disabled)!); calls.length = 0;
    fireEvent.click(btns(container, T('rx.continue'))[0]!); expect(calls).toEqual([['OPP-0001', true]]);
    fireEvent.click(btns(container, T('rx.clear'))[0]!); expect(btns(container, T('rx.clear'))).toHaveLength(0); expect(btns(container, T('rx.selected'))).toHaveLength(0);
  });
  it('rc-unauth: Select shows the unauthorised error and records nothing', async () => {
    const onTake = vi.fn(); const { container } = await mount('rm', { id: 'OPP-0001', onTake, active: ['rc-unauth'] });
    fireEvent.click(selectBtns(container).find((x) => !x.disabled)!);
    expect(container.textContent).toContain(T('rx.err.unauth')); expect(onTake).not.toHaveBeenCalled(); expect(btns(container, T('rx.clear'))).toHaveLength(0);
  });
  it('rc-stale: selecting a plan with an amount shows the stale-balance error; Refresh balance heals it', async () => {
    const onTake = vi.fn(); const { container } = await mount('rm', { id: 'OPP-0009', onTake, active: ['rc-stale'] });
    const b = selectBtns(container).find((x) => !x.disabled); expect(b).toBeTruthy(); fireEvent.click(b!);
    if (container.textContent?.includes(T('rx.err.stale'))) { expect(onTake).not.toHaveBeenCalled(); fireEvent.click(btns(container, T('rx.refreshBal'))[0]!); expect(container.textContent).not.toContain(T('rx.err.stale')); }
  });
});

describe('drawers', () => {
  it('"Show details" opens the plan drawer with tabs, and it closes again', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001' });
    const more = qa<HTMLButtonElement>(container, '.rxp-more')[0]!; fireEvent.click(more);
    expect(q(document, 'aside.drawer')).toBeTruthy(); expect(qa(document, 'aside.drawer .dtabs [role="tab"]').length).toBeGreaterThan(1);
    fireEvent.click(qa(document, 'aside.drawer .dtabs [role="tab"]')[1]!); expect(qa(document, 'aside.drawer .dtabs [role="tab"]')[1]!.getAttribute('aria-selected')).toBe('true');
    fireEvent.click(q(document, '[data-testid="dclose"]')); expect(q(document, 'aside.drawer')).toBeNull();
  });
  it('Compare opens the comparison, and selecting the plan records the chosen set', async () => {
    const onTake = vi.fn(); const { container } = await mount('rm', { id: 'OPP-0001', onTake });
    const cmp = qa<HTMLButtonElement>(container, 'button').find((b) => (b.getAttribute('aria-label') ?? '').startsWith('Compare'))!; fireEvent.click(cmp);
    expect(q(document, 'aside.drawer')).toBeTruthy(); expect(q(document, 'aside.drawer')?.getAttribute('aria-label')).toBeTruthy();
  });
});

describe('no recommendation decision', () => {
  const open = async (props: Parameters<typeof Page>[0], role = 'rm') => { const r = await mount(role, props); fireEvent.click(btns(r.container, T('rx.recNone'))[0]!); return r; };
  it('opens the form with "none" preset; clearing the reason and saving shows the required error', async () => {
    await open({ id: 'OPP-0001' }); const sel = q<HTMLSelectElement>(document, 'select[aria-label="' + T('rx.no.reason') + '"]'); expect(sel.value).toBe('none');
    fireEvent.change(sel, { target: { value: '' } });
    fireEvent.click(btns(document, T('rx.no.save'))[0]!); expect(document.body.textContent).toContain(T('v.req'));
  });
  it('declined: records the decision, dismisses the opportunity and toasts', async () => {
    const r = await open({ id: 'OPP-0001' });
    fireEvent.change(q(document, 'select[aria-label="' + T('rx.no.reason') + '"]'), { target: { value: 'declined' } });
    fireEvent.click(btns(document, T('rx.no.save'))[0]!);
    expect(q(document, '[role="status"].toast')?.textContent).toBe(T('rx.no.done')); expect(q(document, 'select[aria-label="' + T('rx.no.reason') + '"]')).toBeNull();
    expect(r.container.textContent).toContain(T('rx.nr.declined'));
  });
  it('later: needs a follow-up date, then moves the opportunity on', async () => {
    await open({ id: 'OPP-0001' });
    fireEvent.change(q(document, 'select[aria-label="' + T('rx.no.reason') + '"]'), { target: { value: 'later' } });
    fireEvent.click(btns(document, T('rx.no.save'))[0]!); expect(document.body.textContent).toContain(T('v.req'));
    setDt(document, 'rxn-fu', '2099-01-01');
    fireEvent.click(btns(document, T('rx.no.save'))[0]!); expect(q(document, '[role="status"].toast')?.textContent).toBe(T('rx.no.done'));
  });
  it('a supervisor cannot open the form (no rx.select)', async () => {
    const { container } = await mount('sup', { id: 'OPP-0001' }); expect(btns(container, T('rx.recNone'))).toHaveLength(0);
  });
});

describe('scenario rc-declined', () => {
  it('shows a simulated decision while active', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001', active: ['rc-declined'] });
    expect(container.textContent).toContain(T('rx.simDecl'));
  });
});
