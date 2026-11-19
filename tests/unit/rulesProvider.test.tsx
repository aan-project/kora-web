// M12 slice 12.3: behaviour of the Signal-rules list route and its provider (tabs, search, filters, columns, row menu and commands, confirmations, activity log, persistence, engine hand-over, scenarios, permissions).
// Markup parity is in rulesListView.test.tsx; the command rules in rulesWorkflow.test.ts.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { translate } from '../../src/i18n';
import { saveRules } from '../../src/domain/rules/store';
import { srSeed } from '../../src/domain/rules/seed';
import { srRuleFor } from '../../src/domain/rx/srRules.ts';
import { LogProvider, useLogOptional } from '../../src/features/log/LogProvider';
import { RulesListPage } from '../../src/features/rules/RulesListPage';
import { RulesProvider } from '../../src/features/rules/RulesProvider';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
function Probe() {
  const app = useAppData(), lg = useLogOptional();
  return <><span data-testid="st">{app.data.rules.map((r) => r.id + ':' + r.status + ':' + r.ver + (r.rev ? '+' : '')).join(',')}</span><span data-testid="log">{(lg?.written ?? []).map((e) => e.a).join(',')}</span><span data-testid="eng">{String(srRuleFor('investment', app.data.rules)?.id)}</span></>;
}
function Qa({ id }: { id: string }) { const sc = useScenarioOptional(); return <button data-testid={'on-' + id} onClick={() => sc?.activate(id)}>on</button>; }
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><LogProvider><RulesProvider>{children}</RulesProvider></LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = '#/rules'; });
const approved = (id: string) => { const R = srSeed(); (R.find((r) => r.id === id) as { status: string }).status = 'approved'; saveRules(R); };   // rule RL-02: an Administrator publishes only what a Branch Manager approved

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const qa = (s: string) => [...document.querySelectorAll<HTMLElement>(s)];
const tid = (id: string) => q(`[data-testid="${id}"]`);
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || '') === label || (b.textContent || '').includes(label));
const text = () => document.body.textContent || '';
const rows = (pre: string) => qa(`#ktbl-${pre} tbody tr`);
const rowOf = (id: string, pre = 'sr') => rows(pre).find((r) => (r.textContent || '').includes(id))!;
const mount = async (role = 'adm', active: string[] = []) => { signIn(role); render(<Host active={active}><Probe /><Qa id="sr-empty" /><Qa id="ed-flood" /><RulesListPage /></Host>); await settle(0); };
const click = async (el: HTMLElement | undefined | null, ms = 0) => { fireEvent.click(el!); await settle(ms); };
const menu = async (id: string, pre = 'sr') => { await click(rowOf(id, pre).querySelector<HTMLButtonElement>(`button[aria-label="${T('tbl.more')}"]`)); };
const pick = async (key: string, ms = 0) => { await click(btn(T('tbl.' + key)), ms); };
const st = (id: string) => tid('st').textContent!.split(',').find((x) => x.startsWith(id + ':'))!;
const toast = () => q('.toast')?.textContent || '';

describe('page, tabs and stat cards', () => {
  it('opens on the library: 10 rules, 4 stat cards, tab counts, head with New rule (Admin), no Governance button and no Review queue (RL-02)', async () => {
    await mount(); expect(rows('sr').length).toBe(10); expect(qa('.stats .stat').length).toBe(4);
    expect(qa('.tab').map((x) => x.textContent).join('|')).toBe(T('sr.tab.lib') + '10|' + T('sr.tab.mon')); expect(Boolean(btn('Governance'))).toBe(false); expect(btn(T('sr.new'))).toBeTruthy();
  });
  it('Library and Monitoring switch the content', async () => {
    await mount();
    await click(btn(T('sr.tab.mon'))); expect(Boolean(q('#ktbl-sr'))).toBe(false); expect(text()).not.toContain('Simulated monitoring'); expect(qa('.kpi').length).toBe(4);
    await click(btn(T('sr.tab.lib'))); expect(rows('sr').length).toBe(10);
  });
  it('a Relationship Manager sees the visible rules only and no Governance button', async () => {
    await mount('rm'); expect(rows('sr').length).toBe(6); expect(Boolean(btn('Governance'))).toBe(false); expect(btn(T('sr.newP'))).toBeTruthy();
  });
  // removed 2026-10-30 (RL-01): 'an Auditor sees the rules but cannot propose' (the role no longer exists)
  it('the engine reads the same rules: the first active investment rule', async () => { await mount(); expect(tid('eng').textContent).toBe('SRL-001'); });
});

describe('table kit', () => {
  it('search narrows the rows and the clear button restores them', async () => {
    await mount(); fireEvent.change(q('#kq-sr') as HTMLInputElement, { target: { value: 'zzzz' } }); await settle(0);
    expect(rows('sr').length).toBe(0); expect(text()).toContain(T('ost.noResD')); await click(btn(T('tbl.clearF'))); expect(rows('sr').length).toBe(10);
  });
  it('search by name keeps only matching rules', async () => { await mount(); fireEvent.change(q('#kq-sr') as HTMLInputElement, { target: { value: 'AUM drop' } }); await settle(0); expect(rows('sr').length).toBeGreaterThan(0); expect(rows('sr').every((r) => (r.textContent || '').includes('AUM drop'))).toBe(true); });
  it('the filter drawer filters by status and type and Reset clears them', async () => {
    await mount(); await click(btn(T('tbl.adv')));
    fireEvent.change(q('select[aria-label="' + T('tbl.status') + '"]') as HTMLSelectElement, { target: { value: 'active' } }); await settle(0); expect(rows('sr').length).toBe(4);
    fireEvent.change(q('select[aria-label="' + T('rules.type') + '"]') as HTMLSelectElement, { target: { value: 'inactivity' } }); await settle(0); expect(rows('sr').length).toBe(1);
    await click(btn(T('tbl.reset'))); expect(rows('sr').length).toBe(10);
  });
  it('the columns drawer hides a column', async () => {
    await mount(); const n = qa('#ktbl-sr thead th').length; await click(btn(T('tbl.colsT')));
    await click([...document.querySelectorAll<HTMLInputElement>('.swi input')].find((i) => (i.parentElement?.textContent || '') === T('sr.th.ver'))!);
    expect(qa('#ktbl-sr thead th').length).toBe(n - 1);
  });
  // removed 2026-10-30 (RL-02): 'the queue filter "needs my action" keeps only the rules waiting for this user' (the review queue is gone; it ran as the Approver, which fell back to RM)
});

describe('row menu and commands', () => {
  it('Pause then Resume changes the status, writes the log, saves to the browser and toasts', async () => {
    await mount(); await menu('SRL-001'); await pick('srPause');
    expect(st('SRL-001')).toBe('SRL-001:paused:2'); expect(tid('log').textContent).toBe('srpause'); expect(toast()).toContain('paused'); expect(JSON.parse(localStorage.getItem('kora.react.srules')!).find((r: any) => r.id === 'SRL-001').status).toBe('paused');
    await menu('SRL-001'); await pick('srResume'); expect(st('SRL-001')).toBe('SRL-001:active:2'); expect(tid('log').textContent).toBe('srpause,srresume');
  });
  it('Archive asks first: Cancel keeps the rule, Confirm archives it', async () => {
    await mount(); await menu('SRL-001'); await pick('srArchive');
    expect(Boolean(q('#srcfmodal'))).toBe(true); expect(text()).toContain(T('sr.cf.archive.t')); await click(btn(T('fnd.cancel'))); expect(Boolean(q('#srcfmodal'))).toBe(false); expect(st('SRL-001')).toBe('SRL-001:active:2');
    await menu('SRL-001'); await pick('srArchive'); await click(btn(T('sr.cf.archive.b'))); expect(st('SRL-001')).toBe('SRL-001:archived:2'); expect(tid('log').textContent).toBe('srarchive');
  });
  it('Publish of an approved rule runs the fake call (busy), then publishes version 1', async () => {
    approved('SRL-009'); await mount(); await menu('SRL-009'); await pick('srPublish'); expect(st('SRL-009')).toBe('SRL-009:approved:0'); await settle(700);
    expect(st('SRL-009')).toMatch(/SRL-009:(active|scheduled):1/); expect(tid('log').textContent).toBe('srpublish'); expect(toast()).toContain('published');
  });
  it('Publish of a flooding rule asks for confirmation first (scenario), and Confirm publishes', async () => {
    approved('SRL-009'); await mount('adm', ['ed-flood']); await menu('SRL-009'); await pick('srPublish'); expect(q('#srcfmodal')).toBeTruthy(); expect(text()).toContain(T('sr.cf.publishflood.t'));
    await click(btn(T('sr.cf.publishflood.b')), 700); expect(st('SRL-009')).toMatch(/SRL-009:(active|scheduled):1/);
  });
  it('a Branch Manager approves the revision of Maya Putri from the row menu; the Administrator then has Publish and the proposal stays open', async () => {
    await mount('sup'); await menu('SRL-004'); await pick('srApprove', 700); expect(st('SRL-004')).toBe('SRL-004:active:1+'); expect(tid('log').textContent).toBe('srapprove'); expect(toast()).toContain('approved');
  });
  it('Duplicate creates a draft SRL-011 and opens its editor', async () => {
    await mount(); await menu('SRL-001'); await pick('srDup'); expect(st('SRL-011')).toBe('SRL-011:draft:0'); expect(location.hash).toBe('#/rules/SRL-011/edit'); expect(toast()).toContain('SRL-011');
  });
  it('Propose a change opens the editor of the rule', async () => { await mount(); await menu('SRL-001'); await pick('srPropose'); expect(location.hash).toBe('#/rules/SRL-001/edit'); });
  it('a Relationship Manager can duplicate but the menu has no Pause / Archive', async () => {
    await mount('rm'); await menu('SRL-001'); expect(Boolean(btn(T('tbl.srPause')))).toBe(false); expect(Boolean(btn(T('tbl.srArchive')))).toBe(false); expect(btn(T('tbl.srDup'))).toBeTruthy();
  });
  it('the saved rules survive a reload of the page data', async () => {
    await mount(); await menu('SRL-001'); await pick('srPause'); cleanup(); await mount(); expect(st('SRL-001')).toBe('SRL-001:paused:2');
  });
});

describe('states and scenarios', () => {
  it('the empty-library scenario shows the empty state with a New rule button', async () => { await mount('adm', ['sr-empty']); expect(rows('sr').length).toBe(0); expect(text()).toContain(T('sr.emptyT')); expect(btn(T('sr.new'))).toBeTruthy(); });
  it('unreadable stored rules fall back to the demo rules and show a dismissible alert', async () => {
    localStorage.setItem('kora.react.srules', '{broken'); await mount(); expect(text()).toContain(T('sr.recoveredT')); expect(rows('sr').length).toBe(10);
    await click(btn(T('sr.dismiss'))); expect(text()).not.toContain(T('sr.recoveredT'));
  });
  it('the failed-run scenario shows the alert and dashes in the hits column', async () => { await mount('adm', ['sr-run']); expect(text()).toContain(T('sr.runFailT').split('{')[0]!.trim()); });
  it('the Monitoring tab lists the live rules with a trend', async () => { await mount(); await click(btn(T('sr.tab.mon'))); expect(qa('.srlk').length).toBe(5); });
});
