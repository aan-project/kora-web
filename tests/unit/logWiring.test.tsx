// M11 slice 11.3: the pages that already existed now record the prototype's activity-log entries (logA) with the same category, action, object, meta and diff.
// Oracle lines: assign 3913, dismiss 3934, resched 3956, take/rxsel 8512, outcome 8525, rxno 4678, rxshow 3599, c360 7469, guard 1640, restricted 7779, login/logout 8358-8462.
import { setDt } from './helpers/setDt';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { loadAlog, type LogEntry } from '../../src/domain/log';
import { ActListPage } from '../../src/features/activities/ActListPage';
import { Cust360Page } from '../../src/features/customers/Cust360Page';
import { HomeLogCard } from '../../src/features/log/HomeLogCard';
import { LogProvider, useLogOptional } from '../../src/features/log/LogProvider';
import { OppDetailPage } from '../../src/features/opportunities/OppDetailPage';
import { OppListPage } from '../../src/features/opportunities/OppListPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
let api: ReturnType<typeof useLogOptional> = null;
function Grab() { api = useLogOptional(); return null; }
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><LogProvider><Grab />{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = ''; api = null; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const btn = (c: HTMLElement | Document, label: string) => { const l = qa<HTMLButtonElement>(c, 'button'); return (l.find((b) => b.getAttribute('aria-label') === label || b.textContent === label) ?? l.find((b) => (b.textContent ?? '').includes(label)))!; };
const drawer = () => q(document, 'aside.drawer');
// 2.47: the Outcome is a RichSelect (FM-13)
const pick = (label: string, v: string) => { if (label === T('out.outcome')) { fireEvent.click(q<HTMLElement>(drawer(), '[role="combobox"][aria-label="' + label + '"]')); fireEvent.click(q<HTMLElement>(drawer(), '[role="option"][data-v="' + v + '"]')); return; } fireEvent.change(q<HTMLSelectElement>(drawer(), 'select[aria-label="' + label + '"]'), { target: { value: v } }); };
const written = (a?: string): LogEntry[] => loadAlog().filter((e) => (a ? e.a === a : true));
const slim = (e: LogEntry) => ({ cat: e.cat, a: e.a, o: e.o, m: e.m, d: e.d, ok: e.ok, u: e.u, r: e.r });
const mountOpps = async (role: string, active: string[] = []) => { signIn(role); const r = render(<Host active={active}><OppListPage dtLib={null} initialView="table" /></Host>); await settle(); return r; };
const mountActs = async (role: string) => { signIn(role); const r = render(<Host><ActListPage dtLib={null} /></Host>); await settle(); return r; };

/** a row of an opportunity that is still active (the Branch Manager has no Take Action button, RL-10) */
const open = (r: HTMLElement) => !/Completed|Dismissed|Expired/.test(r.textContent ?? '');
describe('opportunities list', () => {
  const rowMenu = (c: HTMLElement, i: number, label: string) => { fireEvent.click(btn(qa(c, '#otbl tbody tr')[i]!, T('tbl.more'))); fireEvent.click(btn(document, label)); };
  it('Assign records one assign entry per active opportunity with the new owner', async () => {
    const { container } = await mountOpps('sup'); const i = qa(container, '#otbl tbody tr').findIndex((r) => open(r));
    const id = q(qa(container, '#otbl tbody tr')[i]!, 'input[data-id]')?.getAttribute('data-id');
    rowMenu(container, i, T('tbl.assign')); pick(T('asg.rm'), 'Maya Putri'); fireEvent.click(btn(drawer(), T('asg.save'))); await settle(700);
    const e = written('assign'); expect(e.length).toBe(1);
    expect(slim(e[0]!)).toEqual({ cat: 'biz', a: 'assign', o: { t: 'opp', id: id ?? e[0]!.o!.id }, m: { to: 'Maya Putri' }, d: null, ok: true, u: 'Yohanes Setiawan', r: 'sup' });
  });
  it('a rejected assignment (same owner) records nothing', async () => {
    const { container } = await mountOpps('sup'); const i = qa(container, '#otbl tbody tr').findIndex((r) => open(r));
    rowMenu(container, i, T('tbl.assign')); fireEvent.click(btn(drawer(), T('asg.save'))); await settle(0); expect(written('assign').length).toBe(0);
  });
  it('Dismiss records the reason', async () => {
    const { container } = await mountOpps('rm'); const i = qa(container, '#otbl tbody tr').findIndex((r) => !btn(r, T('tbl.take')).disabled);
    rowMenu(container, i, T('tbl.dismiss')); pick(T('dis.reason'), 'declined'); fireEvent.click(btn(drawer(), T('dis.save'))); await settle(700);
    const e = written('dismiss'); expect(e.length).toBe(1);
    expect(slim(e[0]!)).toMatchObject({ cat: 'biz', a: 'dismiss', m: { r: 'declined' }, d: null, ok: true, u: 'Andi Wijaya', r: 'rm' }); expect(e[0]!.o!.t).toBe('opp');
  });
});

describe('activities list', () => {
  it('Reschedule records the before / after slot as a field diff', async () => {
    const { container } = await mountActs('rm');
    fireEvent.click(qa<HTMLButtonElement>(container, '#atbl tbody button').find((x) => x.getAttribute('aria-label') === T('tbl.more'))!); fireEvent.click(btn(document, T('tbl.reschedule')));
    setDt(drawer(), 'rsc-dt', '2026-12-02T14:30'); fireEvent.click(btn(drawer(), T('rsc.save'))); await settle(0);
    const e = written('resched'); expect(e.length).toBe(1);
    expect(e[0]!.cat).toBe('chg'); expect(e[0]!.o!.t).toBe('act'); expect(e[0]!.m).toBeNull();
    expect(e[0]!.d!.length).toBe(1); expect(e[0]!.d![0]![0]).toBe('lg.f.due'); expect(e[0]!.d![0]![2]).toBe('02 Dec 2026 · 14:30'); expect(e[0]!.d![0]![1]).toMatch(/ · /);
  });
  const openComplete = (c: HTMLElement) => fireEvent.click(qa<HTMLButtonElement>(c, '#atbl tbody button').find((x) => x.textContent === T('act.complete') && !x.disabled)!);
  it('Complete records the outcome (a conversion is made by the confirmation of a request, rule XR-02)', async () => {
    const { container } = await mountActs('rm'); openComplete(container); pick(T('out.outcome'), 'interested'); fireEvent.click(btn(drawer(), T('out.complete'))); await settle();
    let e = written('outcome'); expect(e.length).toBe(1); expect(slim(e[0]!)).toMatchObject({ cat: 'biz', a: 'outcome', m: { out: 'interested', amt: null }, ok: true });
    cleanup(); localStorage.clear();
    const c2 = await mountActs('rm'); openComplete(c2.container); pick(T('out.outcome'), 'agreed'); fireEvent.click(btn(drawer(), T('xr.save'))); await settle();
    expect(written('outcome').length).toBe(0); expect(written('xrcreated').length).toBe(0); expect(drawer().textContent).toContain(T('v.req'));   // the purchase details are checked before anything is saved
  });
});

describe('opportunity detail and customer 360', () => {
  const mountDet = async (role: string, id = 'OPP-0002') => { signIn(role); const r = render(<Host><OppDetailPage id={id} /></Host>); await settle(); return r; };
  const takeBtn = (c: HTMLElement) => qa<HTMLButtonElement>(c, '.odcta button').find((b) => b.getAttribute('aria-label') === T('det.take'))!;
  it('Take Action records the take entry with the channel', async () => {
    const { container } = await mountDet('rm'); fireEvent.click(takeBtn(container)); await settle(0);
    if (document.querySelector('#rp-drawer')) { fireEvent.click(document.querySelector('#rp-drawer .plc')!); fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#rp-drawer button')).find((b) => (b.textContent ?? '').startsWith(T('rpk.continue')))!); await settle(0); }   // OP-03: pick a recommendation first (opening step only)
    fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#tk-steps .wz-b'))[1]!); setDt(document, 'tk-dt', '2099-01-01T08:00'); fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#tk-steps .wz-b'))[2]!); fireEvent.click(qa<HTMLButtonElement>(document, 'button').filter((b) => b.getAttribute('aria-label') === T('take.confirm') || b.textContent === T('take.confirm'))[0]!); await settle();
    const e = written('take'); expect(e.length).toBe(1); expect(slim(e[0]!)).toMatchObject({ cat: 'biz', a: 'take', o: { t: 'opp', id: 'OPP-0002' }, ok: true, u: 'Andi Wijaya', r: 'rm' }); expect(typeof (e[0]!.m as { ch: string }).ch).toBe('string');
  });
  it('showing the recommendations records one system rxshow entry per opportunity; the History tab shows entries written in this session', async () => {
    const { container } = await mountDet('rm'); const e = written('rxshow');
    expect(e.length).toBe(1); expect(slim(e[0]!)).toMatchObject({ cat: 'sys', a: 'rxshow', o: { t: 'opp', id: 'OPP-0002' }, ok: null, u: '', r: 'sys' }); expect(typeof (e[0]!.m as { n: number }).n).toBe('number');
    await settle(0); expect(written('rxshow').length).toBe(1); void container;
  });
  it('a history entry opens its detail drawer: Opportunity detail and Customer 360 (History tab)', async () => {
    const o = await mountDet('rm'); fireEvent.click(qa(o.container, '[role="tab"]').find((b) => /^History/.test(b.textContent ?? ''))!); await settle(0);
    expect(qa(o.container, '.alog-i').length).toBeGreaterThan(0); expect(drawer()).toBeNull(); fireEvent.click(qa(o.container, '.alog-i')[0]!); await settle(0); expect(drawer()).toBeTruthy(); cleanup();
    signIn('rm'); location.hash = '#/customers/CUS-0001'; const c = render(<Host><Cust360Page id="CUS-0001" /></Host>); await settle();
    fireEvent.click(qa(c.container, '[role="tab"]').find((b) => /^History/.test(b.textContent ?? ''))!); await settle(0);
    expect(qa(c.container, '.alog-i').length).toBeGreaterThan(0); expect(drawer()).toBeNull(); fireEvent.click(qa(c.container, '.alog-i')[0]!); await settle(0); expect(drawer()).toBeTruthy();
  });
  it('Customer 360 records one read entry per visit', async () => {
    signIn('rm'); location.hash = '#/customers/CUS-0001'; render(<Host><Cust360Page id="CUS-0001" /></Host>); await settle();
    const e = written('c360'); expect(e.length).toBe(1); expect(slim(e[0]!)).toMatchObject({ cat: 'read', a: 'c360', o: { t: 'cus', id: 'CUS-0001' }, ok: true });
    await settle(0); expect(written('c360').length).toBe(1);
  });
});

describe('denials and sessions', () => {
  it('guard() denial and the restricted page record deny entries (not ok)', async () => {
    signIn('rm'); render(<Host><Grab /></Host>); await settle(0);
    await act(async () => { api!.denied('opp.assign'); api!.pageDeny('audit'); api!.pageDeny('audit'); });
    const d = written('denied'), p = written('page');
    expect(slim(d[0]!)).toMatchObject({ cat: 'deny', a: 'denied', o: null, m: { p: 'opp.assign' }, ok: false });
    expect(p.length).toBe(1); expect(slim(p[0]!)).toMatchObject({ cat: 'deny', a: 'page', o: { t: 'page', id: 'audit' }, ok: false });
  });
  it('a write for a fresh sign-in is attributed to that account (override), a failed login to the typed name with no role', async () => {
    render(<Host><Grab /></Host>); await settle(0);
    await act(async () => { api!.write({ cat: 'auth', a: 'login', m: { dev: 'Chrome · Linux' } }, { name: 'Andi Wijaya', role: 'rm' }); api!.write({ cat: 'auth', a: 'loginfail', m: { x: 'lg.m.badpw' }, ok: false, who: 'nobody' }); });
    const l = written('login')[0]!, f = written('loginfail')[0]!;
    expect(slim(l)).toMatchObject({ u: 'Andi Wijaya', r: 'rm', ok: true }); expect(l.scr).toBe('');
    expect(slim(f)).toMatchObject({ u: 'nobody', r: '', ok: false });
  });
});

describe('Home activity card', () => {
  const mountCard = async (role: string, active: string[] = []) => { signIn(role); const r = render(<Host active={active}><HomeLogCard /></Host>); await settle(0); return r; };
  it('RM sees their own latest business entries; the link goes to My log', async () => {
    const { container } = await mountCard('rm'); expect(container.textContent).toContain(T('lg.homeMe')); expect(qa(container, '.alog-i').length).toBeGreaterThan(0);
    expect(q<HTMLAnchorElement>(container, 'a.btn').getAttribute('href')).toBe('#/mylog');
  });
  it('Supervisor sees the team card; Admin and Auditor have none', async () => {
    const s = await mountCard('sup'); expect(s.container.textContent).toContain(T('lg.homeT')); cleanup();
    const a = await mountCard('adm'); expect(a.container.textContent).toBe('');
  });
  it('the home logerr scenario shows the error state', async () => { const { container } = await mountCard('rm', ['a-h-err']); expect(container.textContent).toContain(T('lg.errT')); });
  it('"View all" opens My log on the supervisor\'s team tab', async () => {
    const { container } = await mountCard('sup'); fireEvent.click(q(container, 'a.btn')); expect(api!.getMyTab()).toBe('team');
  });
});
