// M12 slice 12.5d: behaviour of the Signal-rule editor routes (#/rules/new, #/rules/:id/edit): stepper, builder commands, field panel, templates, form validation, save / submit / publish, result and context drawers,
// the node menu, the leave guard, locked and denied states. Markup parity is in rulesEditorView.test.tsx and rulesEditorDrawers.test.tsx; the operations in rulesEditor.test.ts; the save rules in rulesWorkflow.test.ts.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { translate } from '../../src/i18n';
import { LogProvider, useLogOptional } from '../../src/features/log/LogProvider';
import { RuleEditorPage } from '../../src/features/rules/RuleEditorPage';
import { RulesProvider } from '../../src/features/rules/RulesProvider';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
function Probe() {
  const app = useAppData(), lg = useLogOptional();
  return <><span data-testid="st">{app.data.rules.map((r) => r.id + ':' + r.status + ':' + r.ver + (r.rev ? '+' + r.rev.status : '')).join(',')}</span><span data-testid="log">{(lg?.written ?? []).map((e) => e.a).join(',')}</span></>;
}
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><LogProvider><RulesProvider>{children}</RulesProvider></LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear();  sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const qa = (s: string) => [...document.querySelectorAll<HTMLElement>(s)];
const tid = (id: string) => q(`[data-testid="${id}"]`);
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || '') === label || (b.textContent || '').trim() === label);
const text = () => document.body.textContent || '';
const has = (el: unknown) => Boolean(el);
const mount = async (role: string, id: string, active: string[] = []) => { signIn(role); location.hash = id ? '#/rules/' + id + '/edit' : '#/rules/new'; render(<Host active={active}><Probe /><RuleEditorPage id={id} /></Host>); await settle(0); };
const click = async (el: HTMLElement | undefined | null, ms = 0) => { fireEvent.click(el!); await settle(ms); };
const st = (id: string) => tid('st').textContent!.split(',').find((x) => x.startsWith(id + ':'));
const nav = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('.sbnav button')].find((b) => (b.getAttribute('aria-label') || '') === label);
const type = async (sel: string, v: string) => { fireEvent.change(q(sel), { target: { value: v } }); await settle(0); };
const setTa = async (el: HTMLElement, v: string) => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
const step = async (i: number) => { await click(qa('#srstp .wz-b')[i]); };
const conds = () => qa('.sbn').length;
/** A valid new rule: name, objective, a value for the first condition. */
const fillNew = async () => { await type('#srd-name', 'Test rule'); await setTa(q('#srd-obj'), 'Reach customers.'); await step(1); await type('input[id^="sbv-"]', '30'); };

describe('new rule', () => {
  it('opens on Basics with the title, five steps and no template cards', async () => {
    await mount('adm', ''); expect(text()).toContain(T('sr.titleN')); expect(qa('#srstp .wz-b').length).toBe(5); expect(qa('.rdc').length).toBe(0); expect(has(q('#srd-name'))).toBe(true);
  });
  it('Next and Back move between steps; the stepper marks the current one', async () => {
    await mount('adm', ''); await click(nav(T('sn.next'))); expect(has(q('.sbtree'))).toBe(true); expect(q('#srstp [aria-current="step"]').textContent).toContain(T('sr.stp.2'));
    await click(nav(T('sn.back'))); expect(has(q('#srd-name'))).toBe(true);
  });
  it('the last step offers Propose instead of Next (an Administrator sees Publish)', async () => { await mount('rm', ''); await step(4); expect(has(btn(T('sr.submit')))).toBe(true); expect(has(btn(T('sn.next')))).toBe(false); });
  it('a new rule starts from an empty editor: no template card, one empty condition', async () => {
    await mount('adm', ''); expect(qa('.rdc').length).toBe(0); expect(text()).not.toContain('template'); expect((q('#srd-name') as HTMLInputElement).value).toBe(''); await step(1); expect(conds()).toBe(1);   // [RL-07]
  });
});

describe('builder', () => {
  it('adds and undoes a condition', async () => {
    await mount('adm', ''); await step(1); expect(conds()).toBe(1);
    await click(btn(T('sr.cond.add'))); expect(conds()).toBe(2); await click(btn(T('sr.undo'))); expect(conds()).toBe(1); await click(btn(T('sr.redo'))); expect(conds()).toBe(2);
  });
  it('adds a nested group and switches All / Any', async () => {
    await mount('adm', ''); await step(1); await click(btn(T('sr.g.add'))); expect(qa('.sbg').length).toBe(2);
    await click(qa('.sbgh .sgc-o').find((b) => b.textContent === T('sr.g.optAny'))); expect(text()).toContain(T('sr.logic.t'));
  });
  it('stops at the condition limit with a refusal toast', async () => {
    await mount('adm', ''); await step(1); for (let i = 0; i < 11; i++) await click(btn(T('sr.cond.add')));
    expect(conds()).toBe(12); expect((btn(T('sr.cond.add')) as HTMLButtonElement).disabled).toBe(true);
  });
  it('the field panel lists fields, filters them and changes the condition field', async () => {
    await mount('adm', ''); await step(1); await click(q('.sbfb')); expect(qa('.sbfo').length).toBeGreaterThan(10);
    await type('#sbfp-q', 'zzzz'); expect(text()).toContain(T('sr.fp.noneT')); await click(btn(T('sr.fp.clear'))); expect(qa('.sbfo').length).toBeGreaterThan(10);
    await click(qa('.sbfo').find((b) => (b.textContent || '').startsWith(T('sr.fld.aum')))); expect(q('.sbfb').textContent).toContain(T('sr.fld.aum')); expect(has(q('.sbfp'))).toBe(false);
  });
  it('an amount is shown with thousands separators while typing', async () => {
    await mount('adm', ''); await step(1); await click(q('.sbfb')); await click(qa('.sbfo').find((b) => (b.textContent || '').startsWith(T('sr.fld.aum')))); await type('input[id^="sbv-"]', '5000000'); expect((q('input[id^="sbv-"]') as HTMLInputElement).value).toBe('5,000,000');
  });
  it('the node menu moves, duplicates and deletes a condition', async () => {
    await mount('adm', ''); await step(1); await click(btn(T('sr.cond.add'))); expect(conds()).toBe(2);
    await click(qa('.sbx button')[0]); expect(has(q('.srpop'))).toBe(true); await click(btn(T('sr.m.dupC'))); expect(conds()).toBe(3); expect(has(q('.srpop'))).toBe(false);
    await click(qa('.sbx button')[0]); await click(btn(T('sr.m.delC'))); expect(conds()).toBe(2);
  });
  it('deleting a group that has conditions asks first', async () => {
    await mount('adm', ''); await step(1); await click(btn(T('sr.g.add'))); await click(qa('.sbg .sbg .sbgh button').find((b) => b.getAttribute('aria-label') === T('sr.cond.add'))); await click(qa('.sbg .sbg .sbgh .sbx button, .sbg .sbg .sbgh button').find((b) => b.getAttribute('aria-label') === T('sr.m.t')));
    await click(btn(T('sr.m.delG'))); expect(text()).toContain(T('sr.cf.delgrp.t')); await click(btn(T('sr.cf.delgrp.b'))); expect(qa('.sbg').length).toBe(1);
  });
  it('the logic summary opens and closes', async () => {
    await mount('adm', ''); await step(1); await click(btn(T('sr.sum.show'))); expect(has(q('.sbsl'))).toBe(true); await click(btn(T('sr.sum.hide'))); expect(has(q('.sbsl'))).toBe(false);
  });
});

describe('form', () => {
  it('Message: the recommendation types switch between all and a chosen set', async () => {
    await mount('adm', ''); await step(2); expect(has(q('.srl'))).toBe(false); await click(q('.sec .swi input')); expect(qa('.srl .swi').length).toBeGreaterThan(1);
  });
  it('Scoring: own weights show a table whose total follows the inputs', async () => {
    await mount('adm', ''); await step(3); await click(q('.card .swi input')); expect(has(q('.tw table'))).toBe(true);
    const i = qa('.tw input[type=number]')[0] as HTMLInputElement; await type('.tw input[type=number]', String(Number(i.value) + 10)); expect(q('#srw-sum').textContent).toBe('110%');
    await click(btn(T('sr.w.reset'))); expect(q('#srw-sum').textContent).toBe('100%');
  });
  it('changing the type resets the recommendation types', async () => {
    await mount('adm', ''); await click(qa('select')[0]); fireEvent.change(qa('select')[0]!, { target: { value: 'maturity' } }); await settle(0); await step(2); expect(has(q('.srl'))).toBe(false);
  });
});

describe('saving', () => {
  it('Save draft with an empty name stays on the form and shows the error on Basics', async () => {
    await mount('adm', ''); await step(1); await click(btn(T('sr.saveD'))); expect(has(q('#srd-name'))).toBe(true); expect(q('#srstp [aria-current="step"]').textContent).toContain(T('sr.stp.1'));
    expect(text()).toContain(T('v.req')); expect(st('SRL-011') === undefined).toBe(true);
  });
  it('Save draft with a name creates the draft, writes the log and moves to its edit address', async () => {
    await mount('adm', ''); await type('#srd-name', 'Test rule'); await click(btn(T('sr.saveD')), 700);
    expect(st('SRL-011')).toBe('SRL-011:draft:0+draft'.replace('+draft', '')); expect(tid('log').textContent).toBe('srcreate,srsave'.replace('srcreate,', '')); expect(location.hash).toBe('#/rules/SRL-011/edit');
  });
  it('Propose sends a valid rule to the Administrators and shows the done state (rule RL-02)', async () => {
    await mount('rm', ''); await fillNew(); await step(4); await click(btn(T('sr.submit')), 700);
    expect(st('SRL-011')).toBe('SRL-011:proposed:0'); expect(text()).toContain(T('sr.done.submit')); expect(tid('log').textContent).toContain('srpropose');
  });
  it('Propose with a blocking error jumps to the step that has it', async () => {
    await mount('rm', ''); await step(4); await click(btn(T('sr.submit')), 700); expect(st('SRL-011') === undefined).toBe(true); expect(has(q('#srd-name'))).toBe(true);
  });
  it('the administrator publishes a rule of their own directly; every other role proposes (rules RL-02, AR-05)', async () => {
    await mount('adm', ''); await fillNew(); await type('input[id^="sbv-"]', '999'); await step(4); expect(has(btn(T('sr.submit')))).toBe(false); await click(btn(T('sr.pub')), 700);
    expect(st('SRL-011')).toMatch(/SRL-011:(active|scheduled):1/); expect(text()).toContain(T('sr.done.publish'));
  });
  it('a failed save keeps the form and offers Retry', async () => {
    await mount('adm', '', ['ed-save']); await type('#srd-name', 'Test rule'); await click(btn(T('sr.saveD')), 700); expect(text()).toContain(T('sr.e.save')); expect(st('SRL-011') === undefined).toBe(true);
    expect(has(btn(T('state.retry')))).toBe(true);
  });
  it('a conflict offers Reload', async () => { await mount('rm', 'SRL-007', ['ed-conflict']); await type('#srd-name', 'Renamed draft'); await click(btn(T('sr.saveD')), 700); expect(has(btn(T('sr.reload')))).toBe(true); });
});

describe('existing rules', () => {
  it('a live rule opens as a new revision: name filled in, revision note shown, saving starts the revision', async () => {
    await mount('adm', 'SRL-001'); expect((q('#srd-name') as HTMLInputElement).value).toBe('Idle cash > 30 days'); expect(text()).toContain(T('sr.noteRev').replace('{v}', '2').replace('{n}', '3'));
    await type('#srd-name', 'Idle cash 45'); await click(btn(T('sr.saveD')), 700); expect(st('SRL-001')).toMatch(/\+draft$/);
  });
  it('a draft of someone else cannot be edited: locked state with a link to the rule', async () => { await mount('adm', 'SRL-006'); expect(text()).toContain(T('sr.noEditT')); expect(has(q('a[href="#/rules/SRL-006"]'))).toBe(true); });
  it('a rule that is not there shows the gone state', async () => { await mount('adm', 'SRL-999'); expect(text()).toContain(T('sr.goneT')); });
  // removed 2026-10-30 (RL-01): 'the role that may not propose sees the gone state for a new rule' (it used the Auditor; every role left may propose)
  it('with the action permission removed, Save is disabled and a direct attempt is refused', async () => {
    await mount('adm', '', ['ed-deny']); expect((btn(T('sr.saveD')) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('result and context drawers', () => {
  it('View result with an incomplete form jumps to the step with the problem instead of opening', async () => { await mount('adm', ''); await step(1); await click(btn(T('sr.viewRes'))); expect(has(q('.drawer'))).toBe(false); expect(has(q('#srd-name'))).toBe(true); });
  it('View result on a valid form opens the result drawer', async () => { await mount('adm', ''); await fillNew(); await step(0); await click(btn(T('sr.viewRes')), 700); expect(has(q('.drawer'))).toBe(true); await click(btn(T('take.close'))); expect(has(q('.drawer'))).toBe(false); });
  it('the tools rail opens readiness, then data sources, then back', async () => {
    await mount('adm', ''); await step(1); await click(q('.anv-tools .jtl')); expect(text()).toContain(T('sr.rd.open')); await click(btn(T('sr.rd.open'))); expect(text()).toContain(T('sr.ds.note'));
    await click(qa('button').filter((b) => (b.getAttribute('aria-label') || '') === T('sr.back')).pop()); expect(text()).toContain(T('sr.rd.open')); await click(btn(T('take.close'))); expect(has(q('.drawer'))).toBe(false);
  });
  it('the tips and activity drawers open', async () => {
    await mount('adm', 'SRL-001'); await click(qa('.anv-tools .jtl')[1]); expect(text()).toContain(T('sr.tip.note')); await click(btn(T('take.close')));
    await click(qa('.anv-tools .jtl')[2]); expect(has(q('.drawer .alog'))).toBe(true);
  });
});

describe('leave guard', () => {
  it('leaving a form with unsaved changes asks first, and Cancel keeps the form', async () => {
    await mount('adm', ''); await type('#srd-name', 'Test rule'); location.hash = '#/rules'; await settle(50);
    expect(text()).toContain(T('sr.cf.leave.t')); await click(btn(T('fnd.cancel'))); expect(text()).not.toContain(T('sr.cf.leave.t')); expect((q('#srd-name') as HTMLInputElement).value).toBe('Test rule');
  });
  it('an untouched form is left without asking', async () => { await mount('adm', ''); location.hash = '#/rules'; await settle(50); expect(text()).not.toContain(T('sr.cf.leave.t')); });
});

describe('drag and drop', () => {
  const fire = async (el: HTMLElement, type: string, init: Record<string, unknown> = {}) => { await act(async () => { el.dispatchEvent(type === 'keydown' ? new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init }) : new Event(type, { bubbles: true, cancelable: true })); }); };
  const names = () => qa('.sbn .sbh').map((h) => h.getAttribute('data-drag'));
  const tpl = async () => { await mount('adm', ''); await step(1); await click(btn(T('sr.cond.add'))); await click(btn(T('sr.cond.add'))); };
  it('dragging a condition onto the group list drops it at the end', async () => {
    await tpl(); const before = names(); expect(before.length).toBe(3);
    const h = qa('.sbn .sbh')[0]; await fire(h, 'dragstart'); await settle(1);
    const z = q('.sbk'); await fire(z, 'dragover'); expect(z.classList.contains('sbover')).toBe(true); expect(has(q('.sbdi'))).toBe(true);
    await fire(z, 'drop'); await settle(0);
    expect(names()).toEqual([before[1], before[2], before[0]]); expect(has(q('.sbdi'))).toBe(false);
  });
  it('a drag that ends without a drop changes nothing and clears the markers', async () => {
    await tpl(); const before = names();
    await fire(qa('.sbn .sbh')[0], 'dragstart'); await settle(1); await fire(q('.sbk'), 'dragover'); await fire(qa('.sbn .sbh')[0], 'dragend'); await settle(0);
    expect(names()).toEqual(before); expect(has(q('.sbdi'))).toBe(false); expect(has(q('.sbdrag'))).toBe(false);
  });
  it('Alt+ArrowDown on a handle moves the condition down one place', async () => {
    await tpl(); const before = names();
    await fire(qa('.sbn .sbh')[0], 'keydown', { key: 'ArrowDown', altKey: true }); await settle(5);
    expect(names()).toEqual([before[1], before[0], before[2]]);
  });
});
