// Rule guards (owner 2026-12-08, flow B; HO-07..09): the substitute may refuse a handover, the Branch Manager decides. A failing test here means a rule is broken: do not weaken it.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { createHomeData } from '../../../src/domain/home/data';
import { loadLeave, saveLeave, type LeaveState } from '../../../src/domain/handover/leave';
import { hoSync, type HoCtx } from '../../../src/domain/handover/plan';
import { hoCandidates, hoDecide, hoReject } from '../../../src/domain/handover/reject';
import { loadAlog } from '../../../src/domain/log';
import { ntBuild, type NtCtx } from '../../../src/domain/notifications/notify';
import { DEMO_ORG } from '../../../src/domain/org/demo';
import { ActListPage } from '../../../src/features/activities/ActListPage';
import { LogProvider } from '../../../src/features/log/LogProvider';
import { translate } from '../../../src/i18n';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const OWNER = 'Andi Wijaya', SUB = 'Dewi Lestari', OTHER = 'Maya Putri', AWAY = 'Rizky Pratama', BM = 'Yohanes Setiawan', TODAY = '2026-10-03';
const d0 = createHomeData(), ACT = d0.seed.ACTS.find((a) => a.id === 'ACT-0002')!, OPP = d0.seed.OPPS[ACT.oi]!;
const handed = (): LeaveState => ({ v: 1, absences: [{ id: 'ABS-001', rm: OWNER, type: 'leave', from: '2026-10-03', to: '2026-10-09' }, { id: 'ABS-002', rm: AWAY, type: 'sick', from: '2026-10-03', to: '2026-10-09' }], items: [{ act: ACT.id, from: OWNER, owner: OPP.rm, to: SUB, due: '2026-10-05', at: '14:00', wasDue: ACT.due, wasAt: ACT.at, made: TODAY, status: 'active', no: [] }] });
const ctx = (): HoCtx => ({ acts: d0.seed.ACTS.map((a) => (a.id === ACT.id ? { ...a, rm: SUB, due: '2026-10-05', at: '14:00' } : a)), opps: d0.seed.OPPS, org: DEMO_ORG, today: TODAY });
const ok = (r: ReturnType<typeof hoReject>): LeaveState => { if (!r.ok) throw new Error(r.err); return r.state; };
const err = (r: ReturnType<typeof hoReject>) => (r.ok ? '' : r.err);
const nt = (role: 'rm' | 'sup', name: string, leave: LeaveState) => ntBuild({ role, name, actor: name, today: TODAY, rules: [], run: d0.run, int: {} as NtCtx['int'], opps: d0.seed.OPPS, acts: d0.seed.ACTS, log: [], pack: false, leave });

describe('Refusing a handover (HO-07)', () => {
  it('[HO-07] a kind and a reason of 1 to 300 characters are required', () => {
    expect(err(hoReject(handed(), ACT.id, SUB, '', 'Full day', TODAY))).toBe('ho.err.kind');
    expect(err(hoReject(handed(), ACT.id, SUB, 'move', '   ', TODAY))).toBe('ho.err.why');
    expect(err(hoReject(handed(), ACT.id, SUB, 'move', 'x'.repeat(301), TODAY))).toBe('ho.err.why');
    expect(ok(hoReject(handed(), ACT.id, SUB, 'move', 'x'.repeat(300), TODAY)).items[0]!.status).toBe('rejected');
  });
  it('[HO-07] only the person who has the handed task now may refuse it, and only while it is active', () => {
    expect(err(hoReject(handed(), ACT.id, OTHER, 'move', 'No', TODAY))).toBe('ho.err.state');
    const once = ok(hoReject(handed(), ACT.id, SUB, 'move', 'No', TODAY));
    expect(err(hoReject(once, ACT.id, SUB, 'explain', 'Again', TODAY))).toBe('ho.err.state');
  });
});

describe('The decision of the Branch Manager (HO-08)', () => {
  const refused = (kind: 'move' | 'explain') => ok(hoReject(handed(), ACT.id, SUB, kind, 'My day is full', TODAY));
  it('[HO-08] the people offered are present and are neither the first doer nor the one who refused', () => {
    expect(hoCandidates(refused('move'), ACT.id, ctx())).toEqual([OTHER]);
  });
  it('[HO-08] reassigning changes the person, who is told and may refuse; the one who refused cannot get it back', () => {
    expect(err(hoDecide(refused('move'), ACT.id, BM, { to: AWAY }, ctx()))).toBe('ho.err.rm');
    expect(err(hoDecide(refused('move'), ACT.id, BM, {}, ctx()))).toBe('ho.err.rm');
    const s = ok(hoDecide(refused('move'), ACT.id, BM, { to: OTHER }, ctx())), h = s.items[0]!;
    expect([h.status, h.to, h.no]).toEqual(['active', OTHER, [SUB]]);
    expect(nt('rm', OTHER, s).filter((n) => n.kind === 'handover')).toHaveLength(1);
    expect(nt('rm', SUB, s).filter((n) => n.kind === 'handoverDecided').map((n) => [n.a.id, n.a.to])).toEqual([[ACT.id, OTHER]]);
    expect(hoReject(s, ACT.id, OTHER, 'explain', 'Also full', TODAY).ok).toBe(true);
  });
  it('[HO-08] answering a reason needs a reason, keeps the task and ends the refusal', () => {
    expect(err(hoDecide(refused('explain'), ACT.id, BM, { why: ' ' }, ctx()))).toBe('ho.err.why');
    const s = ok(hoDecide(refused('explain'), ACT.id, BM, { why: 'Please keep it' }, ctx())), h = s.items[0]!;
    expect([h.status, h.to, h.dec?.why]).toEqual(['active', SUB, 'Please keep it']);
    expect(nt('rm', SUB, s).filter((n) => n.kind === 'handoverDecided').map((n) => n.a.why)).toEqual(['Please keep it']);
    expect(err(hoReject(s, ACT.id, SUB, 'move', 'No', TODAY))).toBe('ho.err.state');
  });
  it('[HO-08] the Branch Manager is told of a waiting refusal, without a customer name or id', () => {
    const list = nt('sup', BM, refused('move')).filter((n) => n.kind === 'handoverReject');
    expect(list.map((n) => [n.a.id, n.a.from, n.dest])).toEqual([[ACT.id, SUB, '#/activities']]);
    const text = JSON.stringify(list); expect(text).not.toContain(OPP.cid); expect(text).not.toContain(d0.seed.CUS.find((c) => c.id === OPP.cid)!.name);
  });
});

describe('In the app (HO-09)', () => {
  beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  const mount = async (name: string, role: 'rm' | 'sup') => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role));
    const r = render(<PrefsProvider><SessionProvider><ScenarioProvider initialActive={[]}><AppDataProvider><ToastProvider><LogProvider><ActListPage dtLib={null} /></LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>);
    await act(async () => { vi.advanceTimersByTime(700); });
    return r;
  };
  // the text of a button without the ligature of its icon
  const named = (c: Element, label: string) => Array.from(c.querySelectorAll('button')).filter((b) => b.textContent!.endsWith(label));
  const drawer = () => document.querySelector('aside.drawer') as HTMLElement;
  const row = (c: HTMLElement) => Array.from(c.querySelectorAll('#atbl tbody tr')).find((x) => x.textContent!.includes(ACT.id)) as HTMLElement;
  const card = (c: HTMLElement) => c.querySelector('#ktbl-horef');
  const card0 = (kind: 'move' | 'explain') => saveLeave(ok(hoReject(handed(), ACT.id, SUB, kind, 'My day is full', TODAY)));

  it('[HO-09] the substitute refuses from My Tasks; the task then waits and can still be completed; the step is logged', async () => {
    saveLeave(handed());
    const { container } = await mount(SUB, 'rm');
    fireEvent.click(named(row(container), T('ho.reject'))[0]!);
    fireEvent.click(named(drawer(), T('ho.send'))[0]!);
    expect(drawer().textContent).toContain(T('ho.err.kind')); expect(loadLeave().items[0]!.status).toBe('active');
    fireEvent.click(drawer().querySelectorAll('.rdc')[0]!);
    fireEvent.change(drawer().querySelector('textarea')!, { target: { value: 'My day is full' } });
    fireEvent.click(named(drawer(), T('ho.send'))[0]!);
    expect([loadLeave().items[0]!.status, loadLeave().items[0]!.rej?.kind]).toEqual(['rejected', 'move']);
    expect(row(container).textContent).toContain(T('ho.wait'));
    expect(named(row(container), T('ho.reject'))).toHaveLength(0); expect(named(row(container), T('act.complete'))).toHaveLength(1);
    expect(loadAlog().map((e) => e.a)).toContain('horeject');
  });
  it('[HO-09] the Branch Manager sees the card only while a refusal waits, and decides there; the step is logged', async () => {
    saveLeave(handed()); let r = await mount(BM, 'sup'); expect(card(r.container)).toBeNull(); cleanup();
    card0('move'); r = await mount(BM, 'sup');
    expect(card(r.container)!.textContent).toContain('My day is full');
    fireEvent.click(named(card(r.container)!, T('ho.decide'))[0]!);
    expect(drawer().textContent).toContain(OTHER);
    fireEvent.click(named(drawer(), T('ho.save'))[0]!);   // the first candidate is already filled in
    expect([loadLeave().items[0]!.status, loadLeave().items[0]!.to]).toEqual(['active', OTHER]);
    expect(card(r.container)).toBeNull(); expect(row(r.container).textContent).toContain(OTHER);
    expect(loadAlog().map((e) => e.a)).toContain('hodecide');
  });
  it('[HO-09] a reason-only refusal asks the Branch Manager for a reason', async () => {
    card0('explain'); const r = await mount(BM, 'sup');
    fireEvent.click(named(card(r.container)!, T('ho.decide'))[0]!);
    fireEvent.click(named(drawer(), T('ho.save'))[0]!);
    expect(loadLeave().items[0]!.status).toBe('rejected');
    fireEvent.change(drawer().querySelector('textarea')!, { target: { value: 'Please keep it' } });
    fireEvent.click(named(drawer(), T('ho.save'))[0]!);
    expect([loadLeave().items[0]!.to, loadLeave().items[0]!.dec?.why]).toEqual([SUB, 'Please keep it']);
  });
  it('[HO-09] completing a refused task closes it, so no row waits for the Branch Manager', () => {
    const s = ok(hoReject(handed(), ACT.id, SUB, 'move', 'No', TODAY));
    const done = ctx().acts.map((a) => (a.id === ACT.id ? { ...a, state: 'done' as const } : a));
    expect(hoSync(s, done, d0.seed.OPPS).state.items[0]!.status).toBe('closed');
  });
});
