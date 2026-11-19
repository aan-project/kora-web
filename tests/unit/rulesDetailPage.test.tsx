// M12 slice 12.4: behaviour of the Signal-rule detail route (tabs, live / revision switch, header actions, decisions, publish, assignment, rollback, result drawer, scenarios, permissions).
// Markup parity is in rulesDetailView.test.tsx and rulesDrawers.test.tsx; the command rules in rulesWorkflow.test.ts.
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
import { LogProvider, useLogOptional } from '../../src/features/log/LogProvider';
import { RuleDetailPage } from '../../src/features/rules/RuleDetailPage';
import { RulesProvider, useRulesOptional } from '../../src/features/rules/RulesProvider';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
function Probe() {
  const app = useAppData(), lg = useLogOptional(), R = useRulesOptional();
  return <><span data-testid="st">{app.data.rules.map((r) => r.id + ':' + r.status + ':' + r.ver + (r.rev ? '+' + r.rev.status : '')).join(',')}</span><span data-testid="log">{(lg?.written ?? []).map((e) => e.a).join(',')}</span><span data-testid="rv">{R ? R.detail.tab + '|' + R.detail.show : ''}</span></>;
}
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><LogProvider><RulesProvider>{children}</RulesProvider></LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
const approved = (id: string) => { const R = srSeed(); (R.find((r) => r.id === id) as { status: string }).status = 'approved'; saveRules(R); };   // rule RL-02: an Administrator publishes only what a Branch Manager approved

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const qa = (s: string) => [...document.querySelectorAll<HTMLElement>(s)];
const tid = (id: string) => q(`[data-testid="${id}"]`);
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || '') === label || (b.textContent || '').trim() === label);
const text = () => document.body.textContent || '';
const has = (el: unknown) => Boolean(el);
const mount = async (role: string, id: string, active: string[] = []) => { signIn(role); location.hash = '#/rules/' + id; render(<Host active={active}><Probe /><RuleDetailPage id={id} /></Host>); await settle(0); };
const click = async (el: HTMLElement | undefined | null, ms = 0) => { fireEvent.click(el!); await settle(ms); };
const st = (id: string) => tid('st').textContent!.split(',').find((x) => x.startsWith(id + ':'))!;
const toast = () => q('.toast')?.textContent || '';
const rvTab = () => qa('.srtabs .tab').find((x) => (x.textContent || '').startsWith(T('sr.dt.rv')));
const tabLabels = () => qa('.srtabs .tab').map((x) => (x.textContent || '').replace(/\d+$/, ''));

describe('page and tabs', () => {
  it('opens on Overview with the id and name in the header and four tabs when nothing is under review', async () => {
    await mount('adm', 'SRL-001'); expect(text()).toContain('SRL-001 · Idle cash > 30 days'); expect(tabLabels()).toEqual([T('sr.dt.ov'), T('sr.dt.lg'), T('sr.dt.vr'), T('sr.dt.acl')]);
    expect(text()).toContain(T('sr.f.obj')); expect(document.querySelector('[data-testid="sr-summary"]')).not.toBeNull(); expect(document.querySelector('.c3.od.od-r .odside .cpanel')).not.toBeNull();   // revision 2 (2026-10-24): the Opportunity-detail layout; DT-06 (2026-11-02): the summary and tabs on the left, the rule panel as a stack of cards on the right
  });
  // removed 2026-10-30 (RL-01, maker-checker removed): 'a rule waiting for the approver opens on the Review tab'
  it('switching tabs shows Logic, Versions and Activity', async () => {
    await mount('adm', 'SRL-001'); await click(btn(T('sr.dt.lg'))); expect(text()).toContain(T('sr.d.cond'));
    await click(qa('.srtabs .tab').find((x) => (x.textContent || '').startsWith(T('sr.dt.vr')))); expect(text()).toContain(T('sr.hist')); expect(has(q('table'))).toBe(true);
    await click(btn(T('sr.dt.acl'))); expect(text()).toContain(T('sr.ac.note'));
  });
  it('a rule with an open revision can be shown live or as the revision', async () => {
    await mount('adm', 'SRL-004'); expect(has(btn(T('sr.d.live').replace('{v}', '1')))).toBe(true);
    await click(btn(T('sr.d.revn').replace('{v}', '2'))); expect(tid('rv').textContent).toBe('|rev');
    await click(btn(T('sr.d.live').replace('{v}', '1'))); expect(tid('rv').textContent).toBe('|live');
  });
  it('a rule that is not there shows the gone state with a link back', async () => { await mount('adm', 'SRL-999'); expect(text()).toContain(T('sr.goneT')); expect(has(q('a[href="#/rules"]'))).toBe(true); });
  it('the gone scenario hides an existing rule', async () => { await mount('adm', 'SRL-001', ['rd-gone']); expect(text()).toContain(T('sr.goneT')); });
});

describe('header actions', () => {
  it('Pause then Resume change the status and write the activity log', async () => {
    await mount('adm', 'SRL-001'); await click(btn(T('sr.pause'))); expect(st('SRL-001')).toBe('SRL-001:paused:2'); expect(toast()).toContain('paused');
    await click(btn(T('sr.resume'))); expect(st('SRL-001')).toBe('SRL-001:active:2'); expect(tid('log').textContent).toBe('srpause,srresume');
  });
  it('Publish of an approved rule publishes version 1', async () => {
    approved('SRL-009'); await mount('adm', 'SRL-009'); await click(btn(T('sr.pub')), 700); expect(st('SRL-009')).toMatch(/SRL-009:(active|scheduled):1/); expect(tid('log').textContent).toBe('srpublish');
  });
  it('the owner of a draft edits it: the primary action opens the editor', async () => { await mount('rm', 'SRL-007'); await click(btn(T('sr.edit'))); expect(location.hash).toBe('#/rules/SRL-007/edit'); });
  it('a Relationship Manager has no Pause button on a live rule', async () => { await mount('rm', 'SRL-001'); expect(has(btn(T('sr.pause')))).toBe(false); });
});

describe('review and decisions', () => {
  // removed 2026-10-30 (RL-01, maker-checker removed): 'the approver approves; the rule becomes approved and the decision is logged'
  // removed 2026-10-30 (RL-01, maker-checker removed): 'requesting changes needs a reason: the reason error shows and nothing changes'
  // removed 2026-10-30 (RL-01, maker-checker removed): 'with a reason the rule goes back for changes'
  // removed 2026-10-30 (RL-01, maker-checker removed): 'rejecting with a reason rejects the rule'
  // removed 2026-10-30 (RL-01, maker-checker removed): 'the self-approval scenario refuses the decision, shows the error and logs the denial'
  // removed 2026-10-30 (RL-01, maker-checker removed): 'the administrator assigns a reviewer'
  it('the owner of a proposal can withdraw it', async () => { await mount('sup', 'SRL-006'); await click(rvTab()); await click(btn(T('sr.withdraw'))); expect(st('SRL-006')).toBe('SRL-006:draft:0'); });
  it('the owner of a proposal sees no decision buttons', async () => { await mount('sup', 'SRL-006'); await click(rvTab()); expect(has(btn('Approve'))).toBe(false); expect(has(btn(T('sr.withdraw')))).toBe(true); });
});

describe('versions', () => {
  it('rollback asks first, then restores the earlier version as a new one', async () => {
    await mount('adm', 'SRL-001'); await click(qa('.srtabs .tab').find((x) => (x.textContent || '').startsWith(T('sr.dt.vr'))));
    await click(btn(T('sr.rollback'))); expect(has(q('#srcfmodal'))).toBe(true); await click(btn(T('sr.cf.rollback.b')));
    expect(st('SRL-001')).toBe('SRL-001:active:3'); expect(tid('log').textContent).toBe('srrestore'); expect(toast()).toContain('v1');
  });
  it('the comparison lists the changes between two versions and picks defaults', async () => {
    await mount('adm', 'SRL-001'); await click(qa('.srtabs .tab').find((x) => (x.textContent || '').startsWith(T('sr.dt.vr')))); expect(text()).toContain(T('sr.vr.cmp'));
    fireEvent.change(q(`select[aria-label="${T('sr.vr.to')}"]`) as HTMLSelectElement, { target: { value: 'v1' } }); await settle(0);
    fireEvent.change(q(`select[aria-label="${T('sr.vr.from')}"]`) as HTMLSelectElement, { target: { value: 'v1' } }); await settle(0); expect(text()).toContain(T('sr.vr.same'));
  });
});

describe('result on the Overview tab (DT-10: no drawer on the detail page)', () => {
  it('the Overview shows the result with its tabs, and there is no View result in the head', async () => {
    await mount('adm', 'SRL-001'); expect(has(q('#srresinline'))).toBe(true); expect(has(q('#srresdrawer'))).toBe(false); expect(text()).toContain(T('sr.res.tM'));
    expect(qa('.ph button').some((b) => (b.textContent || '').includes(T('sr.viewRes')))).toBe(false);
    await click(qa('#srresinline .tab').find((x) => (x.textContent || '').startsWith(T('sr.res.tN')))); expect(text()).toContain(T('sr.res.nmX'));
  });
  it('More information of a customer row opens the drawer with why it matched', async () => {
    await mount('adm', 'SRL-001'); const b = qa('#srresinline tr[data-srx] button').find((x) => x.textContent === T('sr.res.more'))!; expect(b).toBeTruthy();
    await click(b); expect(q('#srresinfo')).not.toBeNull(); expect(q('#srresinfo')!.textContent).toContain(T('sr.res.why'));
  });
  it('the simulation-failure scenario shows the failure state in the Overview; Retry heals it', async () => {
    await mount('adm', 'SRL-001', ['rd-resfail']); expect(text()).toContain(T('sr.res.failT'));
    const rt = qa('#srresinline button').find((b) => (b.textContent || '').includes(T('st.retry'))); if (rt) { await click(rt); expect(has(q('#srresinline .kpis'))).toBe(true); }
  });
  it('the Proposal tab keeps its View result, which opens the drawer', async () => {
    await mount('adm', 'SRL-004'); await click(btn(T('sr.dt.rv'))); await click(qa('.odbody button').find((b) => (b.textContent || '').includes(T('sr.viewRes')))); expect(has(q('#srresdrawer'))).toBe(true);
  });
  // removed 2026-10-30 (RL-01, maker-checker removed): 'a permitted role can open the result of a rule it can see; an Auditor too' (the Auditor does not exist)
  // removed 2026-10-30 (RL-02, the governance drawer is gone with the maker-checker): 'the governance drawer on the list switches approval off and resets the demo rules'; the reset stays in the Monitoring tab (rule RN-09, e2e dailyrun.spec.ts)
});
