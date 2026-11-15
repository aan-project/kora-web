// M11 slice 11.2: behaviour of the log write path and the Audit log / My activity history pages (filters, paging, detail drawer, once-per-visit "log viewed", export, scenarios, permissions).
// Markup parity is in logView.test.tsx; the domain in logDomain.test.ts.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { loadAlog } from '../../src/domain/log';
import { AuditPage } from '../../src/features/log/AuditPage';
import { LogProvider, useLogOptional } from '../../src/features/log/LogProvider';
import { MyLogPage } from '../../src/features/log/MyLogPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan', aud: 'Bambang Hartono' };
let api: ReturnType<typeof useLogOptional> = null;
function Grab() { api = useLogOptional(); return null; }
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><LogProvider><Grab />{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = '#/audit'; api = null; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const qa = (s: string) => [...document.querySelectorAll<HTMLElement>(s)];
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || '') === label || (b.textContent || '').includes(label));
const text = () => document.body.textContent || '';
const mountAudit = async (role = 'adm', active: string[] = []) => { signIn(role); render(<Host active={active}><AuditPage /></Host>); await settle(0); };
const mountMy = async (role = 'rm', active: string[] = []) => { signIn(role); render(<Host active={active}><MyLogPage /></Host>); await settle(0); };
const click = async (el: HTMLElement | undefined | null) => { fireEvent.click(el!); await settle(0); };
const sel = (aria: string) => q(`select[aria-label="${aria}"]`) as HTMLSelectElement;

describe('write path', () => {
  it('logA records a frozen entry as the signed-in user and persists it under the React key', async () => {
    await mountAudit(); const before = loadAlog().length;
    let e: ReturnType<NonNullable<typeof api>['write']> | undefined;
    await act(async () => { e = api!.write({ cat: 'biz', a: 'take', o: { t: 'opp', id: 'OPP-0001' }, m: { ch: 'phone' } }); });
    expect(e!.u).toBe('Fikri Ramadhan'); expect(e!.r).toBe('adm'); expect(e!.ok).toBe(true); expect(Object.isFrozen(e)).toBe(true);
    expect(loadAlog().length).toBe(before + 1); expect(localStorage.getItem('kora.alog')).toBeNull(); expect(localStorage.getItem('kora.react.alog')).toBeTruthy();
  });
  it('a system write (who "") has no user and role sys; ids are unique within one tick', async () => {
    await mountAudit();
    let a: any, b: any;
    await act(async () => { a = api!.write({ cat: 'sys', a: 'rxshow', who: '', ok: null }); b = api!.write({ cat: 'sys', a: 'rxshow', who: '', ok: null }); });
    expect(a.u).toBe(''); expect(a.r).toBe('sys'); expect(a.id).not.toBe(b.id);
  });
  it('the detail drawer is refused (toast) for an entry the viewer may not see', async () => {
    signIn('rm'); location.hash = '#/mylog'; render(<Host><MyLogPage /></Host>); await settle(0);
    const other = api!.seed.find((e) => e.u === 'Fikri Ramadhan')!;
    await act(async () => { api!.openDetail(other.id); }); expect(q('#logdrawer')).toBeNull(); expect(text()).toContain(T('perm.action'));
  });
});

describe('Audit log', () => {
  it('shows the read-only note, the first 10 entries of the last 7 days and the footer count', async () => {
    await mountAudit(); expect(text()).toContain(T('lg.roNote'));
    expect(qa('tbody tr').length).toBe(10); expect(q('.pgn .ctr')!.textContent).toContain('1');   // the standard Pagination (TB-17), not the old .alog-pg footer
  });
  it('viewing the page is logged once per visit', async () => {
    await mountAudit(); const n = loadAlog().filter((e) => e.a === 'logview').length;
    expect(n).toBe(1); await act(async () => { api!.write({ cat: 'biz', a: 'take' }); }); await settle(0);
    expect(loadAlog().filter((e) => e.a === 'logview').length).toBe(1);
  });
  it('search narrows the list, an empty result offers a reset that restores it', async () => {
    await mountAudit(); fireEvent.change(q('#lgq') as HTMLInputElement, { target: { value: 'zzzz' } }); await settle(0);
    expect(qa('tbody tr').length).toBe(0); expect(text()).toContain(T('lg.noneT'));
    await click(btn(T('tbl.reset'))); expect(qa('tbody tr').length).toBe(10);
  });
  it('filters by category and result; the pager moves between pages and is bounded', async () => {
    await mountAudit(); await click(btn(T('tbl.adv')));   // the filters are in the Advanced filter drawer (TB-17)
    fireEvent.change(sel(T('lg.th.cat')), { target: { value: 'deny' } }); await settle(0); expect(qa('tbody tr').length).toBeGreaterThan(0);
    fireEvent.change(sel(T('lg.th.cat')), { target: { value: '' } }); fireEvent.change(sel(T('lg.per')), { target: { value: 'all' } }); await settle(0);
    const next = q('.pgn button[aria-label="next"]') as HTMLButtonElement, prev = q('.pgn button[aria-label="prev"]') as HTMLButtonElement;
    expect(prev.disabled).toBe(true); expect(next.disabled).toBe(false);
    await click(next); expect((q('.pgn button[aria-label="prev"]') as HTMLButtonElement).disabled).toBe(false);
  });
  it('a row opens the entry drawer and Close dismisses it', async () => {
    await mountAudit(); await click(q('a.alog-lk')); expect(q('#logdrawer')).toBeTruthy(); expect(text()).toContain(T('lg.lock'));
    await click(btn(T('lg.close'))); expect(q('#logdrawer')).toBeNull();
  });
  it('export downloads the filtered log and records one logexport entry', async () => {
    await mountAudit(); const before = loadAlog().filter((e) => e.a === 'logexport').length;
    await click(btn(T('lg.export'))); await settle(0);
    const x = loadAlog().filter((e) => e.a === 'logexport'); expect(x.length).toBe(before + 1); expect(x[x.length - 1]!.cat).toBe('exp'); expect(x[x.length - 1]!.o!.id).toMatch(/^kora-activity-log-2026-10-03\.csv$/);
  });
  it('the auditor may read the log but not export it', async () => {
    await mountAudit('aud'); expect((btn(T('lg.export')) as HTMLButtonElement).disabled).toBe(true);
  });
  it('the logerr scenario shows the error state and Retry heals it', async () => {
    await mountAudit('adm', ['a-a-err']); expect(text()).toContain(T('lg.errT')); expect(loadAlog().filter((e) => e.a === 'logview').length).toBe(0);
    await click(btn(T('state.retry'))); expect(qa('tbody tr').length).toBe(10);
  });
});

describe('My activity history', () => {
  it('an RM sees only their own non-sensitive entries; no tabs', async () => {
    await mountMy('rm'); expect(q('.alog-sc')).toBeNull(); expect(qa('.alog-i').length).toBeGreaterThan(0);
    expect(qa('.alog-i .alog-t').every((x) => !x.textContent!.includes('Rizky'))).toBe(true);
  });
  it('a supervisor can switch to the team tab, which shows the team note and the member filter', async () => {
    await mountMy('sup'); expect(q('.alog-sc')).toBeTruthy();
    await click(btn(T('lg.team'))); expect(text()).toContain(T('lg.teamNote')); expect(sel(T('lg.mem'))).toBeTruthy();
  });
  it('viewing is logged once per tab; an entry opens the drawer', async () => {
    await mountMy('rm'); expect(loadAlog().filter((e) => e.a === 'logview').length).toBe(1);
    await click(q('button.alog-i')); expect(q('#logdrawer')).toBeTruthy();
  });
  it('the logerr scenario shows the error state', async () => { await mountMy('rm', ['a-m-err']); expect(text()).toContain(T('lg.errT')); });
});
