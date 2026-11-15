// Scenario hooks wired in M4.4a: sign-in flags (expired / locked / pw / timeout / error / invalid) and the role switcher flags (rolecfg / roleswitch).
// Markup of the role switcher states equals the oracle (roleSwitcher.test below); behaviour is source-derived from login() / switchRole() / 'rretry'.
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import golden from '../../baseline/golden/role-switcher.json';
import { LoginView } from '../../src/features/auth/LoginView';
import { PagePlaceholder } from '../../src/app/pages/PlaceholderPages';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../src/app/providers/VeilProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';
import { RoleMenu } from '../../src/app/shell/RoleSwitcher';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenario, type ScenarioApi } from '../../src/scenarios/ScenarioProvider';
import { canon } from './helpers/canon';

const T = (k: string) => translate('en', k);
let sc!: ScenarioApi;
function Probe() { sc = useScenario(); return null; }
function Tree({ at }: { at: string }) {
  return (
    <PrefsProvider><SessionProvider><ToastProvider><VeilProvider><OverlayProvider><ScenarioProvider>
      <MemoryRouter initialEntries={[at]}>
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes>
      </MemoryRouter><Probe />
    </ScenarioProvider></OverlayProvider></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>
  );
}
const type = (id: string, v: string) => fireEvent.change(document.getElementById(id)!, { target: { value: v } });
const send = () => fireEvent.submit(document.getElementById('lf')!);
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const submitBtn = () => screen.getByTestId('submit') as HTMLButtonElement;
const alerts = () => Array.from(document.querySelectorAll('.al')).map((e) => e.textContent ?? '');
const has = (text: string) => alerts().some((a) => a.includes(text));   // an alert's text also holds its icon name and button labels
const fillGood = () => { type('u', 'andi.wijaya'); type('pw', 'demo1234'); };

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('sign-in scenarios', () => {
  it('expired shows an info alert; locked shows a warning, disables the button and sends nothing', () => {
    render(<Tree at="/login" />);
    act(() => sc.activate('lg-expired')); expect(has(T('lg.expired'))).toBe(true);
    act(() => sc.activate('lg-locked')); expect(has(T('lg.locked'))).toBe(true); expect(submitBtn().disabled).toBe(true);
    fillGood(); send(); expect(submitBtn().disabled).toBe(true); wait(5000); expect(sessionStorage.getItem('kora.react.sess')).toBeNull();
    act(() => sc.restore('lg-locked')); expect(submitBtn().disabled).toBe(false);
  });
  it('pw: valid fields still fail validation on the password with the scenario message, nothing is sent', () => {
    render(<Tree at="/login" />); act(() => sc.activate('lg-pw')); fillGood(); send();
    expect(screen.getByText(T('lg.pw'))).toBeTruthy(); expect(submitBtn().disabled).toBe(false); wait(5000);
    expect(sessionStorage.getItem('kora.react.sess')).toBeNull();
  });
  it('timeout: waits 3500 ms (3499 still busy), then shows the timeout alert with Retry', () => {
    render(<Tree at="/login" />); act(() => sc.activate('lg-timeout')); fillGood(); send();
    wait(3499); expect(submitBtn().disabled).toBe(true); wait(1);
    expect(has(T('lg.timeout'))).toBe(true); expect(submitBtn().disabled).toBe(false);
  });
  it('error: after 600 ms the API error alert with Retry; Retry after restoring signs in', () => {
    render(<Tree at="/login" />); act(() => sc.activate('lg-api')); fillGood(); send(); wait(600);
    expect(has(T('lg.api'))).toBe(true);
    act(() => sc.restore('lg-api')); fireEvent.click(screen.getByTestId('retry')); wait(600); wait(2000);
    expect(sessionStorage.getItem('kora.react.sess')).not.toBeNull();
  });
  it('invalid: correct credentials are rejected like a wrong password', () => {
    render(<Tree at="/login" />); act(() => sc.activate('lg-invalid')); fillGood(); send(); wait(600);
    expect(has(T('auth.bad'))).toBe(true); expect(sessionStorage.getItem('kora.react.sess')).toBeNull();
  });
  it('the outcome is read when the request answers, the delay when it is sent', () => {
    render(<Tree at="/login" />); fillGood(); send();
    act(() => sc.activate('lg-api'));                 // turned on while the request is in flight
    wait(600); expect(has(T('lg.api'))).toBe(true);
    cleanup(); sessionStorage.clear(); render(<Tree at="/login" />); fillGood(); send();
    act(() => sc.activate('lg-timeout'));             // too late to make the request slow
    wait(600); expect(has(T('lg.timeout'))).toBe(true);
  });
  it('a successful sign-in drops the login scenarios', () => {
    render(<Tree at="/login" />); act(() => sc.activate('lg-expired')); fillGood(); send(); wait(600); wait(2000);
    expect(sessionStorage.getItem('kora.react.sess')).not.toBeNull(); expect(sc.active.has('lg-expired')).toBe(false);
  });
});

const signIn = (role = 'rm') => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Demo User', role: 'x', email: 'e' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
const rsw = () => screen.getByTestId('user'); // the user button opens the menu with the role switcher (DS 1.58)
const opts = () => Array.from(document.querySelectorAll('.ropt')) as HTMLButtonElement[];
const storedRole = () => sessionStorage.getItem('kora.react.role');

describe('role switcher scenarios', () => {
  it('role configuration unavailable: warning icon, error with Retry, every role disabled, switching blocked; Retry heals and reopens', () => {
    signIn(); render(<Tree at="/home" />);
    fireEvent.click(rsw()); act(() => sc.activate('r-h-cfg'));
    expect(rsw().className).toContain('warn'); expect(has(T('role.cfgErr'))).toBe(true);
    expect(opts().every((b) => b.disabled)).toBe(true);
    fireEvent.click(opts()[1]!); expect(storedRole()).toBe(JSON.stringify('rm'));
    fireEvent.click(screen.getByText(T('state.retry')));
    expect(sc.active.has('r-h-cfg')).toBe(false); expect(rsw().className).not.toContain('warn');
    expect(document.querySelector('.upop')).toBeTruthy(); expect(opts().some((b) => !b.disabled)).toBe(true);
  });
  it('a role-config scenario of another screen also disables the switcher (scAny)', () => {
    signIn(); render(<Tree at="/home" />); act(() => sc.activate('r-u-cfg'));
    expect(rsw().className).toContain('warn');
  });
  it('switch failure: busy for 600 ms, then an error; role unchanged; Retry heals and switches', () => {
    signIn(); render(<Tree at="/home" />);
    fireEvent.click(rsw()); act(() => sc.activate('r-h-switch'));
    fireEvent.click(screen.getByTestId('role-sup'));
    expect(screen.getByText(T('role.switching'))).toBeTruthy(); expect(opts().every((b) => b.disabled)).toBe(true);
    wait(599); expect(screen.queryByText(T('role.switching'))).toBeTruthy(); wait(1);
    expect(screen.queryByText(T('role.switching'))).toBeNull();
    expect(alerts().some((a) => a.includes('Switching to Branch Manager failed') && a.includes('Relationship Manager'))).toBe(true);
    expect(storedRole()).toBe(JSON.stringify('rm'));
    fireEvent.click(screen.getAllByText(T('state.retry'))[0]!);
    expect(sc.active.has('r-h-switch')).toBe(false); expect(storedRole()).toBe(JSON.stringify('sup'));
    expect(document.querySelector('.upop')).toBeNull();
  });
  it('closing the menu or opening it again clears the switch error', () => {
    signIn(); render(<Tree at="/home" />);
    fireEvent.click(rsw()); act(() => sc.activate('r-h-switch')); fireEvent.click(screen.getByTestId('role-sup')); wait(600);
    expect(alerts().length).toBeGreaterThan(0);
    fireEvent.keyDown(document, { key: 'Escape' }); expect(document.querySelector('.upop')).toBeNull();
    fireEvent.click(rsw()); expect(document.querySelector('.upop .al')).toBeNull();
  });
  it('picking the current role just closes the menu', () => {
    signIn(); render(<Tree at="/home" />); fireEvent.click(rsw()); act(() => sc.activate('r-h-switch'));
    fireEvent.click(screen.getByTestId('role-rm')); expect(document.querySelector('.upop')).toBeNull();
  });
});

describe('role switcher markup equals the prototype (golden)', () => {
  it('golden provenance', () => {
    expect(golden.meta.oracleSha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]); expect(golden.cases.length).toBe(28);   // 42 until 2026-10-30: the 14 cases of the Auditor were removed with the role (RL-01)
  });
  for (const c of golden.cases) {
    it(`${c.lang} ${c.role} ${c.state}`, () => {
      localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: c.lang }));
      // The trigger button (#rswb) is gone: the menu content now lives in the user menu. Open-menu cases compare the menu content (heading, alerts, options);
      // closed cases have no markup of their own any more (the golden's trigger is checked as absent from the shell in appShell.test).
      const t = document.createElement('template'); t.innerHTML = c.html;
      const pop = t.content.querySelector('.pop.rpop');
      if (!c.menu) { expect(pop).toBeNull(); return; }
      const html = renderToStaticMarkup(<PrefsProvider><div className="pop rpop" role="menu" aria-label={translate(c.lang as 'en', 'role.menu')}><RoleMenu role={c.role as 'rm'} cfg={c.cfg} busy={c.busy} errTo={c.err} /></div></PrefsProvider>);
      expect(canon(html)).toBe(canon(pop!.outerHTML));
    });
  }
});
