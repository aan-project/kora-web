import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider, useSession } from '../../src/app/providers/SessionProvider';
import { ScenarioProvider, useScenario, type ScenarioApi, type ScenarioHooks } from '../../src/scenarios/ScenarioProvider';
import { createApi } from '../../src/services/api';

const acct = { user: 'andi.wijaya', email: 'andi.wijaya@kora-demo.id', name: 'Andi Wijaya', role: 'rm' as const };

let sc!: ScenarioApi; let ss!: ReturnType<typeof useSession>;
function Probe() { sc = useScenario(); ss = useSession(); return <p data-testid="n">{sc.active.size}</p>; }
function mount() { return render(<PrefsProvider><SessionProvider><ScenarioProvider><Probe /></ScenarioProvider></SessionProvider></PrefsProvider>); }

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.useFakeTimers(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const settle = <T,>(p: Promise<T>) => { const o: { v?: T; e?: unknown; done: boolean } = { done: false }; p.then((v) => { o.v = v; o.done = true; }, (e) => { o.e = e; o.done = true; }); return o; };
const tick = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

describe('api(): latency and outcome', () => {
  const set = (...ids: string[]) => createApi(() => new Set(ids));

  it('fast path waits 600 ms and resolves with make(fx)', async () => {
    const r = settle(set()('opportunity-list', () => 'ok'));
    await vi.advanceTimersByTimeAsync(599); expect(r.done).toBe(false);
    await vi.advanceTimersByTimeAsync(1); expect(r).toMatchObject({ done: true, v: 'ok' });
  });
  it('slow and timeout scenarios wait 3500 ms', async () => {
    for (const id of ['hm-slow', 'l-timeout']) {
      const r = settle(set(id)(id === 'hm-slow' ? 'home' : 'opportunity-list', () => 'ok'));
      await vi.advanceTimersByTimeAsync(3499); expect(r.done).toBe(false);
      await vi.advanceTimersByTimeAsync(1); expect(r.done).toBe(true);
    }
  });
  it('timeout rejects "timeout"; forbidden rejects "forbidden" (earlier reason wins)', async () => {
    const a = settle(set('l-timeout')('opportunity-list', () => 1)); await vi.advanceTimersByTimeAsync(3500); expect(a.e).toBe('timeout');
    const b = settle(set('l-forbidden', 'l-timeout')('opportunity-list', () => 1)); await vi.advanceTimersByTimeAsync(3500); expect(b.e).toBe('forbidden');
  });
  it('an effect of another screen does not apply', async () => {
    const r = settle(set('l-forbidden')('analytics', () => 'ok')); await vi.advanceTimersByTimeAsync(600); expect(r.v).toBe('ok');
  });
  it('the outcome is decided when the timer fires, the delay when it is called', async () => {
    let on = new Set<string>(); const api = createApi(() => on);
    const a = settle(api('opportunity-list', () => 'ok')); on = new Set(['l-forbidden']);   // toggled mid-flight
    await vi.advanceTimersByTimeAsync(600); expect(a.e).toBe('forbidden');
    const b = settle(api('opportunity-list', () => 'ok')); on = new Set(['l-timeout']);      // delay was fixed at 600
    await vi.advanceTimersByTimeAsync(600); expect(b.e).toBe('timeout');
  });
  it('make receives the live fx, and a throw rejects with that error', async () => {
    const seen: boolean[] = []; const boom = new Error('boom');
    const a = settle(set('l-empty')('opportunity-list', (fx) => { seen.push(fx('empty'), fx('dup')); return 1; }));
    await vi.advanceTimersByTimeAsync(600); expect(seen).toEqual([true, false]); expect(a.v).toBe(1);
    const b = settle(set()('opportunity-list', () => { throw boom; })); await vi.advanceTimersByTimeAsync(600); expect(b.e).toBe(boom);
  });
});

describe('ScenarioProvider', () => {
  it('activate / restore / restoreAll change the set; hooks run in prototype order', () => {
    mount(); const log: string[] = [];
    const h: ScenarioHooks = { onApply: (i) => log.push('apply ' + i), onUndo: (i) => log.push('undo ' + i), onChange: () => log.push('change') };
    let off!: () => void; act(() => { off = sc.registerHooks(h); });
    act(() => sc.activate('l-empty')); act(() => sc.activate('l-dup'));
    expect(sc.active.has('l-empty') && sc.active.has('l-dup')).toBe(true); expect(sc.isOn('opportunity-list', 'empty')).toBe(true);
    act(() => sc.restore('l-empty')); expect(sc.isOn('opportunity-list', 'empty')).toBe(false);
    act(() => sc.restoreAll()); expect(sc.active.size).toBe(0);
    expect(log).toEqual(['apply l-empty', 'change', 'apply l-dup', 'change', 'undo l-empty', 'change', 'undo l-dup', 'change']);
    off(); act(() => sc.activate('l-empty')); expect(log.length).toBe(8);
  });
  it('heal removes net/ui and refresh/retry scenarios of that screen only', () => {
    mount();
    act(() => { sc.activate('l-timeout'); sc.activate('l-empty'); sc.activate('hm-slow'); });
    act(() => sc.heal('opportunity-list'));
    expect(sc.active.has('l-timeout')).toBe(false); expect(sc.active.has('hm-slow')).toBe(true);
  });
  it('drop removes silently, with no hooks', () => {
    mount(); const f = vi.fn(); act(() => { sc.registerHooks({ onUndo: f, onChange: f }); sc.activate('l-empty'); }); f.mockClear();
    act(() => sc.drop('l-empty')); expect(sc.active.size).toBe(0); expect(f).not.toHaveBeenCalled();
  });
  it('signing out clears every scenario; signing in drops only the login ones', () => {
    mount(); act(() => { sc.activate('lg-invalid'); sc.activate('l-empty'); });
    act(() => ss.signIn(acct, 'Relationship Manager'));
    expect(sc.active.has('lg-invalid')).toBe(false); expect(sc.active.has('l-empty')).toBe(true);
    act(() => ss.signOut()); expect(sc.active.size).toBe(0);
  });
  it('the provider api() sees state changed after the call and before the timer', async () => {
    mount(); const r = settle(sc.api('opportunity-list', () => 'ok'));
    act(() => sc.activate('l-forbidden')); await tick(600); expect(r.e).toBe('forbidden');
  });
  it('useScenario outside a provider throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Bad() { useScenario(); return null; }
    expect(() => render(<Bad />)).toThrow(/ScenarioProvider/); spy.mockRestore();
  });
});
