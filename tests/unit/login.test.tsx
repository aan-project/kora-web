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

function App() {
  return (
    <PrefsProvider><SessionProvider><ToastProvider><VeilProvider><OverlayProvider>
      <MemoryRouter initialEntries={['/login']}>
        <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <PagePlaceholder page={p} />} />} /></Routes>
      </MemoryRouter>
    </OverlayProvider></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>
  );
}
const type = (id: string, v: string) => fireEvent.change(document.getElementById(id)!, { target: { value: v } });
const send = () => { fireEvent.submit(document.getElementById('lf')!); };
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('login view', () => {
  it('empty submit shows two required errors and sends nothing', () => {
    render(<App />); send();
    expect(screen.getAllByText('This field is required.').length).toBe(2);
    expect(sessionStorage.getItem('kora.react.sess')).toBeNull();
  });
  it('valid sign-in: busy for 600 ms, then session + role stored under kora.react.*, lands on home, toast shown', () => {
    sessionStorage.setItem('kora.sess', 'SENTINEL');
    render(<App />); type('u', 'fikri.ramadhan'); type('pw', 'demo1234'); send();
    expect((screen.getByTestId('submit') as HTMLButtonElement).disabled).toBe(true);
    wait(599); expect(sessionStorage.getItem('kora.react.sess')).toBeNull();
    wait(2);
    expect(JSON.parse(sessionStorage.getItem('kora.react.role')!)).toBe('adm');
    expect(JSON.parse(sessionStorage.getItem('kora.react.sess')!).email).toBe('fikri.ramadhan@kora-demo.id');
    expect(sessionStorage.getItem('kora.sess')).toBe('SENTINEL');
    expect(screen.getByTestId('route').textContent).toBe('route=home arg=- sub=-');
    expect(screen.getByRole('status').textContent).toContain('Signed in as');
  });
  it('wrong password: error, counter message, 5th failure locks the form', () => {
    render(<App />);
    for (let i = 1; i <= 4; i++) { type('u', 'andi.wijaya'); type('pw', 'bad'); send(); wait(601); }
    expect(screen.getByText('Invalid username or password.')).toBeTruthy();
    expect(document.querySelector('.lg-left')!.textContent).toContain('1 attempts left');
    type('u', 'andi.wijaya'); type('pw', 'bad'); send(); wait(601);
    expect((screen.getByTestId('submit') as HTMLButtonElement).disabled).toBe(true);
    expect(document.body.textContent).toContain('Too many failed attempts. Try again in');
    expect(Number(JSON.parse(sessionStorage.getItem('kora.react.lglock')!))).toBeGreaterThan(Date.now());
  });
  it('demo account link fills the form; remember me keeps the username under kora.react.rem', () => {
    render(<App />); fireEvent.click(screen.getByTestId('acct-sup'));
    expect((document.getElementById('u') as HTMLInputElement).value).toBe('yohanes.setiawan@kora-demo.id');
    expect((document.getElementById('pw') as HTMLInputElement).value).toBe('demo1234');
    fireEvent.click(document.getElementById('rem')!); send(); wait(601);
    expect(JSON.parse(localStorage.getItem('kora.react.rem')!)).toBe('yohanes.setiawan@kora-demo.id');
    expect(localStorage.getItem('kora.rem')).toBeNull();
  });
  it('sign out clears sess and role; invalid stored role resets to rm', () => {
    sessionStorage.setItem('kora.react.sess', '{"name":"A","role":"x","email":"e"}');
    sessionStorage.setItem('kora.react.role', '"zzz"');
    render(<App />);
    expect(JSON.parse(sessionStorage.getItem('kora.react.role')!)).toBe('rm');
    fireEvent.click(screen.getByTestId('sign-out'));
    expect(sessionStorage.getItem('kora.react.sess')).toBeNull();
    expect(sessionStorage.getItem('kora.react.role')).toBeNull();
    expect(screen.getByTestId('login-title')).toBeTruthy();
  });
});
