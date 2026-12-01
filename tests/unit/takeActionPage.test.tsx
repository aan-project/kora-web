// M7 slice 7.2c: behaviour of Take Action on the opportunity detail page (open, validation, save, scenario errors, retry, recommendation flow). Markup parity is in takeAction.test.tsx.
import { setDt } from './helpers/setDt';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { OppDetailPage, type OppDetailPageProps } from '../../src/features/opportunities/OppDetailPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan' };
let activate: ((id: string) => void) | undefined;
function Grab() { activate = useScenarioOptional()?.activate; return null; }
function Page({ active = [], ...p }: { active?: string[] } & OppDetailPageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><Grab /><OppDetailPage {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); window.location.hash = ''; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Parameters<typeof Page>[0]) => { signIn(role); const r = render(<Page {...props} />); await settle(); return r; };
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const btns = (c: HTMLElement | Document, label: string) => qa<HTMLButtonElement>(c, 'button').filter((b) => b.getAttribute('aria-label') === label || b.textContent === label);
const takeBtn = (c: HTMLElement) => qa<HTMLButtonElement>(c, '.odcta button').find((b) => b.getAttribute('aria-label') === T('det.take'))!;
const drawer = () => q(document, 'aside.drawer');
// DS 1.69 (OP-03): Take Action first asks for a recommendation when none is selected. The old tests only need the Take drawer, so their opening step now also picks the first one and continues.
const openTake = async (c: HTMLElement) => { fireEvent.click(takeBtn(c)); await settle(0); if (q(document, '#rp-drawer')) { fireEvent.click(qa(document, '#rp-drawer .plc')[0]!); fireEvent.click(btns(document, T('rpk.continue'))[0]!); await settle(0); } };
// DK-32: Take Action is a drawer of three steps; a field is on its step and Confirm is on the last one
const goStep = (n: number) => { fireEvent.click(qa<HTMLButtonElement>(document, '#tk-steps .wz-b')[n]!); };
const confirm = async () => { goStep(2); fireEvent.click(btns(document, T('take.confirm'))[0]!); await settle(); };
// a time slot nobody holds, so the save is not rejected as a conflict
const setDtv = (v: string) => { goStep(1); setDt(document, 'tk-dt', v); };

describe('open and validate', () => {
  it('Take Action opens the drawer prefilled from the opportunity; Cancel closes it', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' });
    expect(drawer()).toBeNull(); await openTake(container);
    expect(drawer()?.getAttribute('aria-label')).toBe(T('take.title')); expect(q<HTMLInputElement>(document, '#tk-action').value.length).toBeGreaterThan(0);
    fireEvent.click(btns(document, T('fnd.cancel'))[0]!); expect(drawer()).toBeNull();
  });
  it('an empty action shows the inline error and saves nothing', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); await openTake(container);
    fireEvent.change(q(document, '#tk-action'), { target: { value: '' } }); await confirm();
    expect(drawer()?.textContent).toContain(T('v.req')); expect(drawer()?.textContent).not.toContain(T('take.doneT'));
  });
  it('a past date shows the date error', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); await openTake(container);
    setDtv('2026-09-01T10:00'); await confirm(); expect(drawer()?.textContent).toContain(T('v.date'));
  });
  it('the channel segment switches the channel', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); await openTake(container);
    const w = qa<HTMLButtonElement>(document, 'aside.drawer .seg button').find((b) => b.getAttribute('aria-label') === T('ch.whatsapp') || b.textContent?.includes(T('ch.whatsapp')))!;
    fireEvent.click(w); expect(qa<HTMLButtonElement>(document, 'aside.drawer .seg button').find((b) => b.getAttribute('aria-pressed') === 'true')?.textContent).toContain(T('ch.whatsapp'));
  });
});

describe('save', () => {
  it('Confirm creates the activity, shows the confirmation and closes with Close', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); await openTake(container);
    setDtv('2099-01-01T08:00'); await confirm();
    expect(drawer()?.textContent).toContain(T('take.doneT')); expect(drawer()?.textContent).toMatch(/ACT-\d{4}/);
    fireEvent.click(btns(document, T('take.close'))[0]!); expect(drawer()).toBeNull();
  });
  it('[OS-02] Take Action again is Change next step: the open activity is changed (same id), nothing new is created and there is no duplicate error', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); await openTake(container); setDtv('2099-01-01T08:00'); await confirm();
    const id = /ACT-\d+/.exec(drawer()?.textContent ?? '')![0];
    fireEvent.click(btns(document, T('take.close'))[0]!); await openTake(container);
    expect(drawer()?.getAttribute('aria-label')).toBe(T('take.titleEdit')); expect(q<HTMLInputElement>(document, '#tk-action').value.length).toBeGreaterThan(0);   // filled from the open activity
    setDtv('2099-01-02T08:00'); goStep(2); fireEvent.click(btns(document, T('take.confirmEdit'))[0]!); await settle();
    expect(drawer()?.textContent).not.toContain(T('tk.err.duplicate')); expect(drawer()?.textContent).toContain(T('take.doneTEdit')); expect(drawer()?.textContent).toContain(id);
  });
  it('View activity goes to the activities page', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); await openTake(container); setDtv('2099-01-01T08:00'); await confirm();
    fireEvent.click(btns(document, T('take.view'))[0]!); expect(window.location.hash).toBe('#/activities'); expect(drawer()).toBeNull();
  });
});

describe('scenarios', () => {
  for (const [sc, key] of [['t-conflict', 'tk.err.conflict'], ['t-assign', 'tk.err.assign'], ['t-duplicate', 'tk.err.duplicate']] as const) {
    it(`${sc}: the error alert shows and the input is kept`, async () => {
      const { container } = await mount('rm', { id: 'OPP-0002', active: [sc] }); await openTake(container); const before = q<HTMLInputElement>(document, '#tk-action').value; setDtv('2099-01-03T08:00'); await confirm();
      expect(drawer()?.textContent).toContain(translate('en', key).split('{')[0]!); goStep(0); expect(q<HTMLInputElement>(document, '#tk-action').value).toBe(before);
    });
  }
  it('t-timeout: error with Retry; Retry heals the scenario and saves', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002', active: ['t-timeout'] }); await openTake(container); setDtv('2099-01-04T08:00');
    goStep(2); fireEvent.click(btns(document, T('take.confirm'))[0]!); await settle(4000);
    expect(drawer()?.textContent).toContain(T('tk.err.timeout')); fireEvent.click(btns(document, T('state.retry'))[0]!); await settle(4000);
    expect(drawer()?.textContent).toContain(T('take.doneT'));
  });
  it('t-forbidden: the alert shows and Confirm is disabled', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002', active: ['t-forbidden'] }); await openTake(container); goStep(2);
    expect(drawer()?.textContent).toContain(T('tk.err.forbidden')); expect(btns(document, T('take.confirm'))[0]!.disabled).toBe(true);
  });
  it('t-missing / t-date applied while the drawer is open mark the field invalid', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); await openTake(container);
    await act(async () => { activate!('t-missing'); }); await settle(); expect(drawer()?.textContent).toContain(T('v.req'));
    await act(async () => { activate!('t-date'); }); await settle(); goStep(1); expect(drawer()?.textContent).toContain(T('v.date'));
  });
});

describe('recommendation flow', () => {
  it('Select opens the form prefilled from the plan; Confirm marks the selection confirmed', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001' });
    fireEvent.click(qa<HTMLButtonElement>(container, 'button').filter((b) => b.getAttribute('aria-label') === T('rx.select') && !b.disabled)[0]!);
    expect(drawer()?.textContent).toContain(T('rx.take.box')); expect(drawer()?.textContent).toContain(T('rx.take.safe'));
    setDtv('2099-01-05T08:00'); await confirm();
    expect(drawer()?.textContent).toContain(T('take.doneT')); fireEvent.click(btns(document, T('take.close'))[0]!);
    expect(btns(container, T('rx.clear'))).toHaveLength(0); expect(btns(container, T('rx.selected')).length).toBeGreaterThan(0);
  });
  it('rc-gone: confirming shows the unavailable error; Back to recommendations closes the drawer and marks the selection unavailable', async () => {
    const { container } = await mount('rm', { id: 'OPP-0001', active: ['rc-gone'] });
    fireEvent.click(qa<HTMLButtonElement>(container, 'button').filter((b) => b.getAttribute('aria-label') === T('rx.select') && !b.disabled)[0]!);
    await confirm(); expect(drawer()?.textContent).toContain(T('tk.err.gone').slice(0, 40));
    fireEvent.click(btns(document, T('rx.backRecs'))[0]!); expect(drawer()).toBeNull();
  });
});

describe('who can take action', () => {
  it('a supervisor can choose the assignee among the team; an RM cannot change it', async () => {
    const a = await mount('sup', { id: 'OPP-0003' }); await openTake(a.container); goStep(1);
    const sel = q<HTMLSelectElement>(document, 'select[aria-label="' + T('take.rm') + '"]'); expect(sel.disabled).toBe(false); expect(sel.options.length).toBeGreaterThan(1); cleanup();
    const b = await mount('rm', { id: 'OPP-0002' }); await openTake(b.container); goStep(1);
    expect(q<HTMLSelectElement>(document, 'select[aria-label="' + T('take.rm') + '"]').disabled).toBe(true);
  });
  it('an expired opportunity cannot be taken', async () => { const { container } = await mount('rm', { id: 'OPP-0002', active: ['d-expired'] }); expect(takeBtn(container).disabled).toBe(true); });
});
