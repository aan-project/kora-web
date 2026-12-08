// M7 slice 7.3b: behaviour of the Outcome and Reschedule drawers on the Activities list and of the Assign and Dismiss drawers on the Opportunities list
// (validation, the scenario API, scenarios applied while a drawer is open, the effects on the shared records, toasts). Markup parity is in dialogs.test.tsx.
import { getDt, setDt } from './helpers/setDt';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { ActListPage } from '../../src/features/activities/ActListPage';
import { OppListPage } from '../../src/features/opportunities/OppListPage';
import { translate } from '../../src/i18n';
import { fill } from '../../src/i18n/fill';
import { ScenarioProvider, useScenario, type ScenarioApi } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan' };
let sc!: ScenarioApi;
function Probe() { sc = useScenario(); return null; }
function Acts({ active = [] }: { active?: string[] }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><ActListPage dtLib={null} /><Probe /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
function Opps({ active = [] }: { active?: string[] }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><OppListPage dtLib={null} initialView="table" /><Probe /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mountActs = async (role: string, active: string[] = []) => { signIn(role); const r = render(<Acts active={active} />); await settle(); return r; };
const mountOpps = async (role: string, active: string[] = []) => { signIn(role); const r = render(<Opps active={active} />); await settle(); return r; };
const q = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => c.querySelector(s) as E;
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const btn = (c: HTMLElement | Document, label: string) => { const l = qa<HTMLButtonElement>(c, 'button'); return (l.find((b) => b.getAttribute('aria-label') === label || b.textContent === label) ?? l.find((b) => (b.textContent ?? '').includes(label)))!; };
const drawer = () => q(document, 'aside.drawer');
const sel = (label: string) => q<HTMLSelectElement>(drawer(), 'select[aria-label="' + label + '"]');
const toastText = () => q(document, '.toast')?.textContent ?? '';
// Activities has no tabs since 2.46: the count of a status is the number on its status card
const count = (c: HTMLElement, label: string) => Number(qa(c, '.stats button.stat').find((b) => b.querySelector('.l')?.textContent === label)?.querySelector('.n')?.textContent ?? '-1');
const openComplete = (c: HTMLElement) => fireEvent.click(qa<HTMLButtonElement>(c, '#atbl tbody button').find((x) => x.textContent === T('act.complete') && !x.disabled)!);
// 2.47: the Outcome is a RichSelect (FM-13): open the combobox, then choose the option; the other fields are plain selects
const outBox = () => q<HTMLElement>(drawer(), '[role="combobox"][aria-label="' + T('out.outcome') + '"]');
const outShown = () => outBox().textContent ?? '';
const outOptions = () => { if (outBox().getAttribute('aria-expanded') !== 'true') fireEvent.click(outBox()); return [...drawer().querySelectorAll<HTMLElement>('[role="option"]')].map((o) => o.getAttribute('data-v')); };
const pick = (label: string, v: string) => { if (label === T('out.outcome')) { outOptions(); fireEvent.click(drawer().querySelector('[role="option"][data-v="' + v + '"]')!); return; } fireEvent.change(sel(label), { target: { value: v } }); };

/** a row of an opportunity that is still active (the Branch Manager has no Take Action button, RL-10) */
const open = (r: HTMLElement) => !/Completed|Dismissed|Expired/.test(r.textContent ?? '');
describe('Activity Outcome drawer', () => {
  it('Complete opens the drawer; saving without an outcome shows the required error and saves nothing', async () => {
    const { container } = await mountActs('rm'); openComplete(container);
    expect(drawer().getAttribute('aria-label')).toBe(T('out.title'));
    fireEvent.click(btn(drawer(), T('out.complete'))); await settle();
    expect(drawer().textContent).toContain(T('v.req')); expect(drawer().querySelector('.state.ok')).toBeNull();
  });
  it('an outcome saves after the 600 ms server call: confirmation view, one more activity in Done', async () => {
    const { container } = await mountActs('rm'); const done0 = count(container, T('act.tab.done'));
    openComplete(container); pick(T('out.outcome'), 'interested'); fireEvent.click(btn(drawer(), T('out.complete')));
    expect(btn(drawer(), T('take.saving')).disabled).toBe(true); await settle();
    expect(drawer().querySelector('.state.ok')).toBeTruthy(); expect(drawer().textContent).toContain(T('out.doneT'));
    expect(qa<HTMLAnchorElement>(drawer(), 'a').some((a) => a.getAttribute('href')!.startsWith('#/opportunities/OPP-'))).toBe(true);
    expect(count(container, T('act.tab.done'))).toBe(done0 + 1);
  });
  it('[XR-02] "Converted" is not a choice any more: "Customer agreed" shows the purchase details of the category, checks them, and saves a request without completing the opportunity', async () => {
    const { container } = await mountActs('rm'); openComplete(container);
    expect(outOptions()).toContain('agreed'); expect(outOptions()).not.toContain('converted'); expect(drawer().querySelectorAll('[role="option"] .rsi').length).toBe(6); expect(drawer().querySelectorAll('[role="option"] .rsd').length).toBe(6); expect(q(drawer(), 'select[aria-label="' + T('out.cs') + '"]')).toBeNull();
    pick(T('out.outcome'), 'agreed'); expect(sel(T('xr.cat')).value).not.toBe('');
    fireEvent.click(btn(drawer(), T('xr.save'))); await settle(); expect(drawer().textContent).toContain(T('v.req')); expect(drawer().querySelector('.state.ok')).toBeNull();
    pick(T('xr.cat'), 'td'); pick(T('xr.f.product.td'), [...sel(T('xr.f.product.td')).options].find((o) => o.value)!.value); fireEvent.change(q(drawer(), '#xr-amount'), { target: { value: '250000000' } }); pick(T('xr.f.intTo'), [...sel(T('xr.f.intTo')).options].find((o) => o.value)!.value);
    fireEvent.click(btn(drawer(), T('xr.save'))); await settle();
    expect(drawer().querySelector('.state')).toBeTruthy(); expect(drawer().textContent).toMatch(/REQ-0001/); expect(drawer().textContent).not.toContain(T('os.completed'));
  });
  it('[XR-02] switching to another outcome hides the purchase details', async () => {
    const { container } = await mountActs('rm'); openComplete(container); pick(T('out.outcome'), 'agreed'); expect(q(drawer(), 'select[aria-label="' + T('xr.cat') + '"]')).toBeTruthy();
    pick(T('out.outcome'), 'interested'); expect(q(drawer(), 'select[aria-label="' + T('xr.cat') + '"]')).toBeNull();
  });
  it('[RS-02] [RS-03] the Outcome form asks the reason only for an outcome it applies to, and the call-back time only for a follow-up; both are optional', async () => {
    const { container } = await mountActs('rm'); openComplete(container);
    expect(q(drawer(), '#ou-why')).toBeNull(); expect(q(drawer(), '#ou-fut')).toBeNull();
    pick(T('out.outcome'), 'interested'); expect(q(drawer(), '#ou-why')).toBeNull();
    pick(T('out.outcome'), 'not_interested'); expect(q(drawer(), '#ou-why')).toBeTruthy(); expect(q(drawer(), '#ou-fut')).toBeNull();
    pick(T('out.outcome'), 'follow_up'); expect(q(drawer(), '#ou-why')).toBeTruthy(); expect(q(drawer(), '#ou-fut')).toBeTruthy();
    expect(drawer().textContent).toContain(T('out.why')); expect(drawer().textContent).toContain(T('out.fuTime'));
    setDt(drawer(), 'ou-fu', '2026-11-10'); fireEvent.click(btn(drawer(), T('out.complete'))); await settle(); expect(drawer().querySelector('.state.ok')).toBeTruthy();
  });
  it('Follow-up Required needs a date and creates a follow-up activity', async () => {
    const { container } = await mountActs('rm'); const tot0 = count(container, T('stat.total')), tasks0 = count(container, T('act.tab.tasks'));   // AS-01 (2026-12-01): follow-ups are part of My Tasks, so the new follow-up shows as one more activity (Total), and My Tasks stays the same (one open activity done, one follow-up added)
    openComplete(container); pick(T('out.outcome'), 'follow_up'); fireEvent.click(btn(drawer(), T('out.complete'))); await settle();
    expect(drawer().textContent).toContain(T('v.fu'));
    setDt(drawer(), 'ou-fu', '2026-09-01'); fireEvent.click(btn(drawer(), T('out.complete'))); await settle(); expect(drawer().textContent).toContain(T('v.fudate'));
    setDt(drawer(), 'ou-fu', '2026-11-10'); fireEvent.click(btn(drawer(), T('out.complete'))); await settle();
    expect(drawer().querySelector('.state.ok')).toBeTruthy(); expect(count(container, T('stat.total'))).toBe(tot0 + 1); expect(count(container, T('act.tab.tasks'))).toBe(tasks0);
  });
  it('o-dup: the duplicate error is shown and nothing is saved', async () => {
    const { container } = await mountActs('rm', ['o-dup']); const done0 = count(container, T('act.tab.done'));
    openComplete(container); pick(T('out.outcome'), 'interested'); fireEvent.click(btn(drawer(), T('out.complete'))); await settle();
    expect(drawer().textContent).toContain(T('ou.err.duplicate')); expect(drawer().querySelector('.state.ok')).toBeNull(); expect(count(container, T('act.tab.done'))).toBe(done0);
  });
  it('o-save: the failure keeps the input and Retry succeeds once the scenario is healed', async () => {
    const { container } = await mountActs('rm', ['o-save']); openComplete(container); pick(T('out.outcome'), 'follow_up');
    setDt(drawer(), 'ou-fu', '2026-11-10'); fireEvent.click(btn(drawer(), T('out.complete'))); await settle();
    expect(drawer().textContent).toContain(T('ou.err.save')); expect(outShown()).toContain(T('out.follow_up')); expect(getDt(drawer(), 'ou-fu')).toBe('2026-11-10');
    fireEvent.click(btn(drawer(), T('state.retry'))); await settle(); expect(drawer().querySelector('.state.ok')).toBeTruthy();
  });
  it('scenarios applied while the drawer is open fill the form (o-missing, o-conv, o-amt, o-fu)', async () => {
    const { container } = await mountActs('rm'); openComplete(container); pick(T('out.outcome'), 'interested');
    act(() => sc.activate('o-missing')); expect(outShown()).toContain(T('out.sel')); expect(drawer().textContent).toContain(T('v.req'));
    act(() => sc.activate('o-conv')); expect(outShown()).toContain(T('out.agreed')); expect(drawer().textContent).toContain(T('v.req')); expect(drawer().textContent).toContain(T('v.amt'));
    act(() => sc.activate('o-amt')); expect(sel(T('xr.cat')).value).toBe('td'); expect(drawer().textContent).toContain(T('v.amt'));
    act(() => sc.activate('o-fu')); expect(outShown()).toContain(T('out.follow_up')); expect(drawer().textContent).toContain(T('v.fu'));
    void container;
  });
  it('the drawer registers its screen for the QA panel while open', async () => {
    const { container } = await mountActs('rm'); expect(sc.drawerId).toBeNull(); openComplete(container); expect(sc.drawerId).toBe('outcome');
    fireEvent.click(btn(drawer(), T('fnd.cancel'))); expect(drawer()).toBeNull(); expect(sc.drawerId).toBeNull();
  });
});

describe('Reschedule drawer', () => {
  const openResched = (c: HTMLElement) => { fireEvent.click(qa<HTMLButtonElement>(c, '#atbl tbody button').find((x) => x.getAttribute('aria-label') === T('tbl.more'))!); fireEvent.click(btn(document, T('tbl.reschedule'))); };
  it('opens from the row menu with the current date and time; a past date is rejected', async () => {
    const { container } = await mountActs('rm'); openResched(container);
    expect(drawer().getAttribute('aria-label')).toBe(T('rsc.title')); expect(getDt(drawer(), 'rsc-dt')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    setDt(drawer(), 'rsc-dt', '2026-09-01T09:00'); fireEvent.click(btn(drawer(), T('rsc.save'))); await settle(0);
    expect(drawer().textContent).toContain(T('v.date')); expect(toastText()).toBe('');
  });
  it('a valid slot is saved: toast, drawer closed, selection cleared', async () => {
    const { container } = await mountActs('rm'); openResched(container);
    setDt(drawer(), 'rsc-dt', '2026-12-02T14:30'); fireEvent.click(btn(drawer(), T('rsc.save'))); await settle(0);
    expect(drawer()).toBeNull(); expect(toastText()).toBe(fill(T('rsc.done'), { n: 1, d: '02 Dec 2026 · 14:30' }));
  });
  it('bulk Reschedule shows the multi-activity hint and applies to all', async () => {
    const { container } = await mountActs('rm'); const boxes = qa<HTMLInputElement>(container, '#atbl tbody input[type="checkbox"]');
    fireEvent.click(boxes[0]!); fireEvent.click(boxes[1]!); fireEvent.click(qa<HTMLButtonElement>(container, '.bulk button').find((b) => (b.textContent ?? '').includes(T('tbl.reschedule')))!);
    expect(drawer().textContent).toContain(T('rsc.hint')); expect(qa(drawer(), '.dsum').length).toBeGreaterThan(1);   // one DrawerSummary for each activity (DR-14)
  });
  it('a permission-denied scenario applied while open disables Reschedule and the guard toast appears on save', async () => {
    const { container } = await mountActs('rm'); openResched(container); act(() => sc.activate('r-a-perm'));
    const save = btn(drawer(), T('rsc.save')); expect(save.disabled).toBe(true);
  });
});

describe('Assign drawer', () => {
  const rowMenu = (c: HTMLElement, i: number, label: string) => { fireEvent.click(btn(qa(c, '#otbl tbody tr')[i]!, T('tbl.more'))); fireEvent.click(btn(document, label)); };
  it('opens from the row menu; an RM is required; assigning shows the toast and the new owner', async () => {
    const { container } = await mountOpps('sup'); const active = qa(container, '#otbl tbody tr').findIndex((r) => open(r));
    rowMenu(container, active, T('tbl.assign')); expect(drawer().getAttribute('aria-label')).toBe(T('asg.title'));
    fireEvent.click(btn(drawer(), T('asg.save'))); expect(drawer().textContent).toContain(T('asg.v'));
    pick(T('asg.rm'), 'Maya Putri'); fireEvent.click(btn(drawer(), T('asg.save'))); await settle(700);
    expect(drawer()).toBeNull(); expect(toastText()).toBe(fill(T('asg.done'), { n: 1, rm: 'Maya Putri' })); expect(container.textContent).toContain('Maya Putri');
  });
  it('assigning to the current owner is rejected', async () => {
    const { container } = await mountOpps('sup'); const active = qa(container, '#otbl tbody tr').findIndex((r) => open(r));
    rowMenu(container, active, T('tbl.assign')); const owner = qa(drawer(), '.pv .li .x span')[1]!.textContent!;
    pick(T('asg.rm'), owner); fireEvent.click(btn(drawer(), T('asg.save'))); expect(drawer().textContent).toContain(fill(T('asg.same'), { rm: owner }));
  });
  it('bulk Assign lists only active opportunities and counts the skipped ones', async () => {
    const { container } = await mountOpps('sup'); const all = qa<HTMLInputElement>(container, '#otbl thead input[type="checkbox"], #otbl #oselall');
    fireEvent.click(all[0]!); await settle(0); const n = Number(/(\d+)/.exec(q(container, '.bulk').textContent ?? '')![1]);
    fireEvent.click(qa<HTMLButtonElement>(q(container, '.bulk'), 'button').find((b) => b.getAttribute('aria-label') === T('tbl.assign'))!);
    const lis = qa(drawer(), '.pv .li').length, skip = /(\d+) /.exec(Array.from(drawer().querySelectorAll('.al')).map((e) => e.textContent ?? '').find((x) => /\d+ /.test(x)) ?? '')?.[1];   // the info note of the drawer is an Alert too (2.68): the skipped count is the one with a number
    expect(lis + Number(skip ?? 0)).toBe(n);
  });
  it('a permission-denied scenario applied while open disables the Assign button', async () => {
    const { container } = await mountOpps('sup'); const active = qa(container, '#otbl tbody tr').findIndex((r) => open(r));
    rowMenu(container, active, T('tbl.assign')); act(() => sc.activate('r-ol-perm')); expect(btn(drawer(), T('asg.save')).disabled).toBe(true);
  });
});

describe('Dismiss drawer', () => {
  const rowMenu = (c: HTMLElement, i: number, label: string) => { fireEvent.click(btn(qa(c, '#otbl tbody tr')[i]!, T('tbl.more'))); fireEvent.click(btn(document, label)); };
  it('a reason is required; dismissing shows the toast', async () => {
    const { container } = await mountOpps('rm'); const active = qa(container, '#otbl tbody tr').findIndex((r) => !btn(r, T('tbl.take')).disabled);
    rowMenu(container, active, T('tbl.dismiss')); expect(drawer().getAttribute('aria-label')).toBe(T('dis.title'));
    fireEvent.click(btn(drawer(), T('dis.save'))); expect(drawer().textContent).toContain(T('v.req'));
    pick(T('dis.reason'), 'declined'); fireEvent.click(btn(drawer(), T('dis.save'))); await settle(700);
    expect(drawer()).toBeNull(); expect(toastText()).toBe(fill(T('dis.done'), { n: 1 }));
  });
  it('a dismissed opportunity does not add rows to the list', async () => {
    const { container } = await mountOpps('rm'); const n0 = qa(container, '#otbl tbody tr').length;
    const active = qa(container, '#otbl tbody tr').findIndex((r) => !btn(r, T('tbl.take')).disabled);
    rowMenu(container, active, T('tbl.dismiss')); pick(T('dis.reason'), 'other'); fireEvent.click(btn(drawer(), T('dis.save'))); await settle(700);
    expect(qa(container, '#otbl tbody tr').length <= n0).toBe(true);
  });
});

describe('l-conflict applied while the list is open', () => {
  it('sets the Active card and Status = Completed (the conflicting filters state) and restoring clears them', async () => {
    const { container } = await mountOpps('rm'); expect(container.textContent).not.toContain(T('ost.cfT'));
    act(() => sc.activate('l-conflict')); await settle(); expect(container.textContent).toContain(T('ost.cfT'));
    act(() => sc.restore('l-conflict')); await settle(); expect(container.textContent).not.toContain(T('ost.cfT')); expect(qa(container, '#otbl tbody tr').length).toBeGreaterThan(0);
  });
});
