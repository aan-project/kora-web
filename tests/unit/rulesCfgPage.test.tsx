// M11 slice 11.6: behaviour of the Rules configuration pages (weights draft and save, persistence, activity log, permissions, effect on the engine's data).
// Markup parity: rulesCfgView.test.tsx.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { loadAlog } from '../../src/domain/log';
import { loadWeights } from '../../src/domain/rx/config.ts';
import { RulesCfgPage } from '../../src/features/admin/RulesCfgPage';
import type { RulesCfgRoute } from '../../src/features/admin/RulesCfgView';
import { LogProvider } from '../../src/features/log/LogProvider';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { adm: 'Fikri Ramadhan', rm: 'Andi Wijaya', aud: 'Bambang Hartono' };
let HD: ReturnType<typeof useAppData>['data'];
function Grab() { HD = useAppData().data; return null; }
function Host({ children }: { children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><LogProvider><Grab />{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const text = () => document.body.textContent || '';
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || '').trim() === label);
const click = async (el: HTMLElement | undefined | null) => { fireEvent.click(el!); await settle(0); };
const mount = async (route: RulesCfgRoute, role = 'adm', sub?: string) => { signIn(role); render(<Host><RulesCfgPage route={route} sub={sub} /></Host>); await settle(0); };
const field = async (k: string, v: string) => { fireEvent.change(q(`[data-rxw="${k}"]`), { target: { value: v } }); await settle(0); };
const rules = (a: string) => loadAlog().filter((e) => e.a === a);

describe('scoring', () => {
  it('shows the saved weights; a changed field recolours the total; an invalid total shows the error only after editing', async () => {
    await mount('scoring'); expect(text()).not.toContain(T('rl.w.err').replace('{n}', '100'));
    await field('needs', '40'); expect(text()).toContain('110%'); expect(q('.al.i-danger')).not.toBeNull();
    await field('timing', '5'); expect(q('.al.i-danger')).toBeNull(); expect(text()).toContain('100%');
  });
  it('saving a valid set stores it, updates the app data, toasts and logs only the changed factors', async () => {
    await mount('scoring'); const before = loadAlog().length;
    await field('needs', '40'); await field('signal', '20'); await field('timing', '10'); await click(btn(T('rl.w.save')));
    expect(loadWeights()).toEqual({ needs: 40, signal: 20, outcome: 20, timing: 10, data: 10 }); expect(HD.weights.needs).toBe(40); expect(text()).toContain(T('rl.w.saved'));
    const w = loadAlog().slice(before).filter((e) => e.a === 'weights'); expect(w.length).toBe(1); expect(w[0]!.o).toEqual({ t: 'cfg', id: 'rules' }); expect(w[0]!.d!.length).toBe(3);
  });
  it('saving an invalid set stores and logs nothing; weights that are back to the saved ones leave no save button and no log entry (DK-35)', async () => {
    await mount('scoring'); const before = loadAlog().length; await field('data', '11'); await click(btn(T('rl.w.save')));
    expect(localStorage.getItem('kora.react.rxw')).toBeNull(); expect(rules('weights').length).toBe(0); expect(HD.weights.data).toBe(10);
    await field('data', '10'); expect(btn(T('rl.w.save'))).toBeUndefined(); expect(loadAlog().slice(before).filter((e) => e.a === 'weights').length).toBe(0);
  });
  it('reset puts the default weights back in the form and marks it edited, without saving', async () => {
    await mount('scoring'); await field('needs', '50'); await click(btn(T('rl.w.reset')));
    expect((q('[data-rxw="needs"]') as HTMLInputElement).value).toBe('30'); expect(localStorage.getItem('kora.react.rxw')).toBeNull();
  });
  it('a non-editor sees read-only values and no buttons', async () => {
    await mount('scoring', 'rm'); expect(q('[data-rxw]')).toBeNull(); expect(btn(T('rl.w.save')) === undefined).toBe(true); expect(text()).toContain('30%');
  });
});

describe('other pages', () => {
  it('detection counts, log policy and integration render for an admin; the Rules crumb is Admin only', async () => {
    await mount('detection'); expect(text()).toContain(T('rules.type')); expect(document.querySelector('table#ktbl-detection')).toBeTruthy(); expect(document.querySelectorAll('.stats .stat').length).toBe(4); expect(q('.crumb')!.textContent).toContain(T('nav.rules')); cleanup();   // DS 2.73: the detection page is the List pattern of the Signal rules (DK-22)
    await mount('logpolicy', 'aud'); expect(text()).toContain(T('lg.p.what')); expect(q('.crumb')!.textContent).not.toContain(T('nav.rules')); cleanup();
    await mount('integration', 'adm', 'sources'); expect(text()).toContain(T('di.note')); expect(document.querySelectorAll('[data-int-src]').length).toBe(5);   // P4 (rules DI-06, DI-07): the placeholder is now the page of the five sources
  });
});
