// [OP-03] Take Action asks for a recommendation first (pick drawer) when none is selected; Back returns to the pick with the choice kept; a selected recommendation goes straight to Take Action without Back.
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
function Grab() { useScenarioOptional(); return null; }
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
const goStep = (n: number) => { fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#tk-steps .wz-b'))[n]!); };   // DK-32
const setDtv = (v: string) => { goStep(1); setDt(document, 'tk-dt', v); };
const hasPick = () => !!q(document, '#rp-drawer');
const cont = () => btns(document, T('rpk.continue'))[0] ?? qa<HTMLButtonElement>(document, '#rp-drawer button').find((b) => (b.textContent ?? '').startsWith(T('rpk.continue')))!;
const cards = () => qa<HTMLButtonElement>(document, '#rp-drawer .rdc');
const backBtn = () => qa<HTMLButtonElement>(document, 'aside.drawer button').find((b) => b.getAttribute('aria-label') === T('hdr.back') || b.textContent === T('hdr.back'));

describe('Take Action without a selected recommendation', () => {
  it('opens the pick drawer first: Continue is disabled until a card is selected; Cancel closes without a Take drawer', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); fireEvent.click(takeBtn(container)); await settle(0);
    expect(hasPick()).toBe(true); expect(drawer()?.getAttribute('aria-label')).toBe(T('rpk.title')); expect(cards().length).toBeGreaterThan(0); expect(cont().disabled).toBe(true);
    fireEvent.click(cards()[0]!); expect(cards()[0]!.getAttribute('aria-pressed')).toBe('true'); expect(cont().disabled).toBe(false);
    fireEvent.click(btns(document, T('fnd.cancel'))[0]!); expect(drawer()).toBeNull(); expect(q(document, '#tk-action')).toBeNull();
  });
  it('Continue opens Take Action with the recommendation filled in and a Back button; Back returns to the pick with the choice kept; then submit works as usual', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); fireEvent.click(takeBtn(container)); await settle(0);
    fireEvent.click(cards()[1] ?? cards()[0]!); const chosen = cards().findIndex((c) => c.getAttribute('aria-pressed') === 'true'); fireEvent.click(cont()); await settle(0);
    expect(hasPick()).toBe(false); expect(drawer()?.getAttribute('aria-label')).toBe(T('take.title')); expect(q<HTMLInputElement>(document, '#tk-action').value.length).toBeGreaterThan(0); expect(drawer()?.textContent).toContain(T('rx.take.box')); expect(backBtn()).toBeTruthy();
    fireEvent.click(backBtn()!); await settle(0);
    expect(hasPick()).toBe(true); expect(cards()[chosen]!.getAttribute('aria-pressed')).toBe('true'); expect(cont().disabled).toBe(false);
    fireEvent.click(cont()); await settle(0); setDtv('2099-01-01T08:00'); goStep(2); fireEvent.click(btns(document, T('take.confirm'))[0]!); await settle();
    expect(drawer()?.textContent).toContain(T('take.doneT')); expect(drawer()?.textContent).toMatch(/ACT-\d{4}/);
  });
  it('Esc closes only the top drawer and cancelling after Back leaves no recommendation selected (the next Take Action asks again)', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' }); fireEvent.click(takeBtn(container)); await settle(0); fireEvent.click(cards()[0]!); fireEvent.click(cont()); await settle(0);
    fireEvent.click(backBtn()!); await settle(0); fireEvent.keyDown(document, { key: 'Escape' }); await settle(0); expect(drawer()).toBeNull();
    fireEvent.click(takeBtn(container)); await settle(0); expect(hasPick()).toBe(true); expect(cards().every((c) => c.getAttribute('aria-pressed') === 'false')).toBe(true);
  });
});

describe('Take Action with a selected recommendation', () => {
  it('goes straight to the Take drawer (no pick drawer) and shows no Back button', async () => {
    const { container } = await mount('rm', { id: 'OPP-0002' });
    fireEvent.click(qa<HTMLButtonElement>(container, 'button').filter((b) => b.getAttribute('aria-label') === T('rx.select') && !b.disabled)[0]!); await settle(0);
    expect(hasPick()).toBe(false); expect(drawer()?.getAttribute('aria-label')).toBe(T('take.title')); expect(backBtn()).toBeUndefined();
    fireEvent.click(btns(document, T('fnd.cancel'))[0]!); await settle(0); fireEvent.click(takeBtn(container)); await settle(0);
    expect(hasPick()).toBe(false); expect(drawer()?.getAttribute('aria-label')).toBe(T('take.title')); expect(backBtn()).toBeUndefined();   // the selection made in the panel is kept: no pick step
  });
});
