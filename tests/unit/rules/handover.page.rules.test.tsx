// Rule guards (owner 2026-12-08, HO-05): the handover inside the app: the data after a load, the temporary view of the substitute, the owner who stays the owner, the follow-up and the daily run. A failing test here means a rule is broken: do not weaken it.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { setDt } from '../helpers/setDt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { loadAlog } from '../../../src/domain/log';
import { ntBuild, type NtCtx } from '../../../src/domain/notifications/notify';
import { UsersPage } from '../../../src/features/admin/UsersPage';
import { ActListPage } from '../../../src/features/activities/ActListPage';
import { LogProvider } from '../../../src/features/log/LogProvider';
import { RulesProvider, useRulesOptional } from '../../../src/features/rules/RulesProvider';
import { createHomeData, loadHomeData } from '../../../src/domain/home/data';
import { loadLeave, removeAbsence, saveAbsence, saveLeave, type LeaveState } from '../../../src/domain/handover/leave';
import { hoFollowUp, hoRun, hoSync } from '../../../src/domain/handover/plan';
import { DEMO_ORG } from '../../../src/domain/org/demo';
import { asgApply } from '../../../src/domain/opportunities';
import { initTake, takeEffect } from '../../../src/domain/opportunities/take';
import { Cust360Page, type Cust360PageProps } from '../../../src/features/customers/Cust360Page';
import { OppDetailPage } from '../../../src/features/opportunities/OppDetailPage';
import { translate } from '../../../src/i18n';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const OWNER = 'Andi Wijaya', SUB = 'Dewi Lestari', OTHER = 'Maya Putri', TODAY = '2026-10-03';
class NoChart { constructor(_el: unknown, _o: unknown) {} render() { return Promise.resolve(); } destroy() {} updateOptions() { return Promise.resolve(); } }
const chart = NoChart as unknown as NonNullable<Cust360PageProps['chartLib']>;
const seed0 = createHomeData().seed, ACT = seed0.ACTS.find((a) => a.id === 'ACT-0002')!, OPP = seed0.OPPS[ACT.oi]!;
const handed = (): LeaveState => ({ v: 1, absences: [{ id: 'ABS-001', rm: OWNER, type: 'leave', from: '2026-10-03', to: '2026-10-09' }], items: [{ act: ACT.id, from: OWNER, owner: OPP.rm, to: SUB, due: '2026-10-05', at: '14:00', wasDue: ACT.due, wasAt: ACT.at, made: TODAY, status: 'active', no: [] }] });
const mount = async (name: string, page: React.ReactNode) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm'));
  const r = render(<PrefsProvider><SessionProvider><ScenarioProvider initialActive={[]}><AppDataProvider><ToastProvider>{page}</ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>);
  await act(async () => { vi.advanceTimersByTime(700); });
  return r;
};
const named = (c: HTMLElement, label: string) => Array.from(c.querySelectorAll('button')).filter((b) => b.textContent === label || b.getAttribute('aria-label') === label);
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Handover inside the app (HO-05)', () => {
  it('[HO-05] after a load the stored handover is on the task; the opportunity keeps its owner', () => {
    saveLeave(handed()); const d = loadHomeData(), a = d.seed.ACTS.find((x) => x.id === ACT.id)!;
    expect([a.rm, a.due, a.at]).toEqual([SUB, '2026-10-05', '14:00']); expect(d.seed.OPPS[ACT.oi]!.rm).toBe(OWNER);
  });
  it('[HO-05] the substitute sees the opportunity and the customer, without Take Action, quick actions or export; another RM does not', async () => {
    saveLeave(handed());
    const opp = await mount(SUB, <OppDetailPage id={OPP.id} />);
    expect(opp.container.textContent).not.toContain(T('det.denied')); expect(opp.container.querySelector('.c3')).toBeTruthy();
    expect(named(opp.container, T('det.take'))).toHaveLength(0); expect(named(opp.container, T('tbl.export'))).toHaveLength(0); expect(named(opp.container, T('rx.recNone'))).toHaveLength(0);
    cleanup(); const cus = await mount(SUB, <Cust360Page id={OPP.cid} chartLib={chart} />);
    expect(cus.container.querySelector('.c3')).toBeTruthy(); expect(cus.container.querySelectorAll('.c3qa button')).toHaveLength(0); expect(named(cus.container, T('tbl.export'))).toHaveLength(0);
    cleanup(); const no = await mount(OTHER, <OppDetailPage id={OPP.id} />);
    expect(no.container.querySelector('.c3')).toBeNull();
  });
  it('[HO-05] the owner who changes the next step of a handed task stays the owner of the opportunity', () => {
    const T0 = { ...initTake(OPP, 'en'), editId: ACT.id, rm: SUB, dt: '2026-10-06T10:00', action: 'Call' };
    expect(takeEffect(T0, OPP, ACT.oi, [ACT], undefined).rm).toBe(SUB);   // as before for a task that is not handed
    expect(takeEffect(T0, OPP, ACT.oi, [ACT], undefined, true).rm).toBe(OPP.rm);
  });
  it('[HO-05] a follow-up of a handed task goes back to the first doer, and is handed again when it is still inside the absence', () => {
    const d = { ...createHomeData(), leave: handed() }, fu = { ...ACT, id: 'ACT-9999', due: '2026-10-07', at: '10:00', state: 'followup' as const, rm: SUB };
    const back = hoFollowUp(d.leave, ACT.id, fu); expect(back.rm).toBe(OWNER); expect(hoFollowUp(d.leave, 'ACT-0001', fu).rm).toBe(SUB);
    d.seed = { ...d.seed, ACTS: [...d.seed.ACTS, back] };
    expect(hoRun(d, DEMO_ORG, TODAY).map((h) => h.act)).toContain('ACT-9999');
    expect(d.seed.ACTS.find((a) => a.id === 'ACT-9999')!.rm).not.toBe(OWNER);
  });
  it('[HO-05] the daily run hands over the high priority tasks of a person who is away', () => {
    const d = createHomeData(); d.leave = saveAbsence(d.leave, { rm: OWNER, type: 'sick', from: '2026-10-03', to: '2026-10-09' }, TODAY).state;
    expect(hoRun(d, DEMO_ORG, TODAY).map((h) => [h.act, h.status])).toEqual([[ACT.id, 'active']]); expect(hoRun(d, DEMO_ORG, TODAY)).toEqual([]);
  });
  it('[HO-05] saving in the app keeps the records in step: Assign by the Branch Manager closes the handover and is stored', async () => {
    saveLeave(handed());
    let api!: ReturnType<typeof useAppData>; const Probe = () => { api = useAppData(); return null; };
    render(<AppDataProvider><Probe /></AppDataProvider>);
    act(() => api.mutate((d) => { const r = asgApply({ ids: [OPP.id], rm: OTHER }, d.seed.OPPS, d.seed.ACTS); d.seed = { ...d.seed, OPPS: r.opps, ACTS: r.acts }; }));
    expect(api.data.seed.ACTS.find((x) => x.id === ACT.id)!.rm).toBe(OTHER); expect(loadLeave().items[0]!.status).toBe('closed');
  });
});

describe('Absence screen, marker, notifications and log (HO-06)', () => {
  const drawer = () => document.querySelector('aside.drawer') as HTMLElement;
  const asAdmin = async (user: string) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    const r = render(<PrefsProvider><SessionProvider><ScenarioProvider initialActive={[]}><AppDataProvider><ToastProvider><LogProvider><UsersPage /></LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>);
    await act(async () => { vi.advanceTimersByTime(700); });
    const row = Array.from(r.container.querySelectorAll('tbody tr')).find((x) => x.textContent!.includes(user)) as HTMLElement;
    fireEvent.click(named(row, T('tbl.view'))[0]!);
    return r;
  };
  const tab = () => Array.from(drawer().querySelectorAll('[role="tab"]')).find((x) => x.textContent === T('usr.tAway')) as HTMLElement | undefined;
  const date = (id: string, v: string) => fireEvent.change(drawer().querySelector(`input[name="${id}-iso"]`)!, { target: { value: v } });

  it('[HO-06] only an RM has the tab Absence, in the drawer of the Administrator', async () => {
    await asAdmin(OWNER); expect(tab()).toBeTruthy(); cleanup();
    await asAdmin('Yohanes Setiawan'); expect(tab()).toBeUndefined();
  });
  it('[HO-06] saving asks for every field, then stores the absence, hands the task over and writes the log', async () => {
    await asAdmin(OWNER); fireEvent.click(tab()!);
    fireEvent.click(named(drawer(), T('ab.add'))[0]!); expect(drawer().textContent).toContain(T('ab.err.req')); expect(loadLeave().absences).toEqual([]);
    date('ab-from', '2026-10-03'); date('ab-to', '2026-10-09'); fireEvent.click(named(drawer(), T('ab.add'))[0]!);
    const s = loadLeave(); expect(s.absences.map((a) => [a.rm, a.type, a.from, a.to])).toEqual([[OWNER, 'leave', '2026-10-03', '2026-10-09']]);
    expect(s.items.map((h) => [h.act, h.status])).toEqual([[ACT.id, 'active']]);
    expect(drawer().textContent).toContain(T('ab.t.leave'));
    expect(loadAlog().map((e) => e.a)).toEqual(expect.arrayContaining(['absence', 'handover']));
  });
  it('[HO-06] the substitute reads who the task came from in My Tasks', async () => {
    saveLeave(handed());
    const { container } = await mount(SUB, <ActListPage dtLib={null} />);
    const row = Array.from(container.querySelectorAll('#atbl tbody tr')).find((x) => x.textContent!.includes(ACT.id)) as HTMLElement;
    expect(row.textContent).toContain(T('ho.mark')); expect(row.textContent).toContain(OWNER);
  });
  it('[HO-06] the substitute is told; the Branch Manager is told when nobody is present; no customer name or id', () => {
    const d = createHomeData(), s = handed();
    const ctx = (role: 'rm' | 'sup', name: string, leave: LeaveState): NtCtx => ({ role, name, actor: name, today: TODAY, rules: [], run: d.run, int: {} as NtCtx['int'], opps: d.seed.OPPS, acts: d.seed.ACTS, log: [], pack: false, leave });
    const mine = ntBuild(ctx('rm', SUB, s)).filter((n) => n.kind === 'handover');
    expect(mine.map((n) => [n.a.id, n.a.from, n.dest])).toEqual([[ACT.id, OWNER, '#/activities']]);
    const none: LeaveState = { ...s, items: [{ ...s.items[0]!, status: 'none', to: '' }] };
    const boss = ntBuild(ctx('sup', 'Yohanes Setiawan', none)).filter((n) => n.kind === 'handoverNone');
    expect(boss.map((n) => [n.a.id, n.a.from])).toEqual([[ACT.id, OWNER]]);
    expect(ntBuild(ctx('rm', OTHER, s)).filter((n) => n.kind === 'handover')).toEqual([]);
    const text = JSON.stringify([...mine, ...boss]); expect(text).not.toContain(OPP.cid); expect(text).not.toContain(d.seed.CUS.find((c) => c.id === OPP.cid)!.name);
  });
});

describe('Found by the review of the branch (HO-02, HO-05, HO-06)', () => {
  const away = (rm: string, id: string) => ({ id, rm, type: 'leave' as const, from: '2026-10-03', to: '2026-10-09' });
  it('[HO-05] after the Branch Manager assigned the opportunity to the substitute, the follow-up stays with the new owner', () => {
    const s = handed(); s.items = [{ ...s.items[0]!, status: 'closed' }];
    expect(hoFollowUp(s, ACT.id, { ...ACT, id: 'ACT-9999', rm: SUB }).rm).toBe(SUB);
  });
  it('[HO-02] a substitute who is away too, with nobody free: the task goes back to its first doer and the Branch Manager is told', () => {
    const d = { ...createHomeData(), leave: handed() };
    d.seed = { ...d.seed, ACTS: d.seed.ACTS.map((a) => (a.id === ACT.id ? { ...a, rm: SUB, due: '2026-10-05', at: '14:00' } : a)) };
    d.leave.absences.push(away(SUB, 'ABS-002'), away(OTHER, 'ABS-003'), away('Rizky Pratama', 'ABS-004'));
    hoRun(d, DEMO_ORG, TODAY);
    const synced = hoSync(d.leave, d.seed.ACTS, d.seed.OPPS), a = synced.acts.find((x) => x.id === ACT.id)!;
    expect([a.rm, a.due, a.at]).toEqual([OWNER, ACT.due, ACT.at]);
    expect(synced.state.items.filter((h) => h.act === ACT.id).map((h) => [h.status, h.from])).toEqual([['none', OWNER]]);   // the task of another absent person has its own record
  });
  it('[HO-05] after a reload a record without its task is dropped, and a task that is open again is handed over again', () => {
    const s = handed(); s.items = [{ ...s.items[0]!, status: 'closed' }, { ...s.items[0]!, act: 'ACT-9999' }];
    saveLeave(s);
    const d = loadHomeData();
    expect(d.leave.items.some((h) => h.act === 'ACT-9999')).toBe(false);
    expect(d.leave.items.filter((h) => h.act === ACT.id && h.status === 'active')).toHaveLength(1);
    expect(d.seed.ACTS.find((a) => a.id === ACT.id)!.rm).not.toBe(OWNER);
  });
  it('[HO-05] correcting an absence does not undo a new date the substitute gave the task', () => {
    const acts = createHomeData().seed.ACTS.map((a) => (a.id === ACT.id ? { ...a, rm: SUB, due: '2026-10-08', at: '11:00' } : a));
    const s = hoSync(handed(), acts, seed0.OPPS).state;
    expect(removeAbsence(s, 'ABS-001', TODAY).back).toEqual([]);
  });
  it('[HO-06] a follow-up that is handed over is written to the activity log', async () => {
    saveLeave(handed());
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: SUB, role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm'));
    const { container } = render(<PrefsProvider><SessionProvider><ScenarioProvider initialActive={[]}><AppDataProvider><ToastProvider><LogProvider><ActListPage dtLib={null} /></LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>);
    const settle = () => act(async () => { vi.advanceTimersByTime(700); });
    await settle();
    fireEvent.click(named(container.querySelector('#atbl') as HTMLElement, T('act.complete'))[0]!);
    const dw = () => document.querySelector('aside.drawer') as HTMLElement;
    fireEvent.click(dw().querySelector('[role="combobox"]')!); fireEvent.click(dw().querySelector('[role="option"][data-v="follow_up"]')!);
    setDt(dw(), 'ou-fu', '2026-10-07');
    fireEvent.click(Array.from(dw().querySelectorAll('button')).find((b) => b.textContent!.endsWith(T('out.complete')))!); await settle();
    expect(loadLeave().items.filter((h) => h.status === 'active')).toHaveLength(1);
    expect(loadAlog().map((e) => e.a)).toContain('handover');
  });
  it('[HO-06] a handover made by the daily run is written to the activity log', async () => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    let exec!: (k: 'run') => void, api!: ReturnType<typeof useAppData>; const Probe = () => { api = useAppData(); exec = useRulesOptional()!.run.exec; return null; };
    render(<PrefsProvider><SessionProvider><ScenarioProvider initialActive={[]}><AppDataProvider><ToastProvider><LogProvider><RulesProvider><Probe /></RulesProvider></LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>);
    act(() => api.mutate((d) => { d.leave = { ...handed(), items: [] }; }));   // an absence nothing has planned yet: the run is what hands the task over
    await act(async () => { exec('run'); vi.advanceTimersByTime(700); });
    expect(loadAlog().map((e) => e.a)).toContain('handover');
  });
});
