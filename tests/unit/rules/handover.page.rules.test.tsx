// Rule guards (owner 2026-12-08, HO-05): the handover inside the app: the data after a load, the temporary view of the substitute, the owner who stays the owner, the follow-up and the daily run. A failing test here means a rule is broken: do not weaken it.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { createHomeData, loadHomeData } from '../../../src/domain/home/data';
import { loadLeave, saveAbsence, saveLeave, type LeaveState } from '../../../src/domain/handover/leave';
import { hoFollowUp, hoRun } from '../../../src/domain/handover/plan';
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
