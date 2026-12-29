// Scenario hooks wired in M4.4a: sign-in flags (expired / locked / pw / timeout / error / invalid).
// Behaviour is source-derived from login(). (The role switcher and its scenarios were removed on 2026-12-28, rule SB-14.)
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginView } from '../../src/features/auth/LoginView';
import { PagePlaceholder } from '../../src/app/pages/PlaceholderPages';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../src/app/providers/VeilProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenario, type ScenarioApi } from '../../src/scenarios/ScenarioProvider';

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
