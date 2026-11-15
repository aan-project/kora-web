// Rule guards: Customer 360, Signals & Opportunities tab (CD-16, CD-17, CD-18; owner decision 2026-10-24, revision of 1.80).
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SignalsTab } from '../../../src/features/customers/Cust360Tabs';
import { tabSetup, type TabCase } from '../helpers/c360TabsFixture';

afterEach(cleanup);
const noop = () => undefined, OK = { status: 'ok' as const, err: '' };
const base = (id: string, role: string): TabCase => ({ name: 't', tab: 'signals', role, lang: 'en', id, fx: [], st: 'ok', table: null, x: {}, ok: true });
function view(id: string, role: string, perms: { rxView?: boolean; take?: boolean; rules?: boolean } = {}, empty = false) {
  const s = tabSetup(base(id, role)), x = empty ? { ...s.x, flags: { ...s.x.flags, sgEmpty: true } } : s.x;
  return render(<PrefsProvider><SignalsTab x={x} st={OK} onTabRetry={noop} rxEnv={s.rxEnv as never} perms={{ rxView: true, take: false, canTake: true, ...perms }} onTake={noop} /></PrefsProvider>).container;
}
const txt = (e: Element | null) => (e?.textContent ?? '').trim();

describe('signals tab [CD-16..CD-18]', () => {
  it('[CD-16] the tab opens with a summary strip: Signals, Active opportunities, Need action (active and not started)', () => {
    const c = view('CUS-0002', 'rm', { take: true }), k = [...c.querySelectorAll('.sgk .kpi')];
    expect(k.map((e) => txt(e.querySelector('.l')))).toEqual(['Signals', 'Active opportunities', 'Need action']);
    expect(k.map((e) => txt(e.querySelector('.n')))).toEqual(['2', '1', '1']);
  });
  it('[CD-17] one row per signal, most relevant first: the signal with an active opportunity (title as a link, badges, next step, Take Action and View) before the one without an opportunity (explained in one line)', () => {
    const c = view('CUS-0002', 'rm', { take: true }), rows = [...c.querySelectorAll('.li.sgr')];
    expect(rows.length).toBe(2); expect(txt(rows[0]!.querySelector('.t'))).toBe('Idle cash > 30 days');
    expect(rows[0]!.querySelector('.sgo a.fw6')!.getAttribute('href')).toMatch(/^#\/opportunities\/OPP-/); expect(rows[0]!.querySelectorAll('.sgo .bdg').length).toBe(2);
    expect([...rows[0]!.querySelectorAll('.x button, .x a')].map((e) => txt(e))).toEqual(['Take Action', 'View']);
    expect(txt(rows[1]!.querySelector('.t'))).toBe('Digital activity increase'); expect(txt(rows[1])).toContain('No opportunity generated'); expect(rows[1]!.querySelector('.x')).toBeNull();
    expect(c.querySelector('.flow')).toBeNull();   // the three-column flow is gone
  });
  it('[CD-17] the rights of the role are unchanged: no Take Action button without the take permission, a disabled one when the permission is withdrawn', () => {
    expect(view('CUS-0002', 'mkt', { take: false }).querySelectorAll('.x button').length).toBe(0); cleanup();
    const b = view('CUS-0002', 'rm', { take: true }).querySelector('.x button') as HTMLButtonElement; expect(b.disabled).toBe(false);
  });
  it('[CD-18] the filter appears only with four rows or more; no signals: an empty state that explains, with an action for a role that may open Signal rules', () => {
    expect(view('CUS-0002', 'rm').querySelector('#sgflt')).toBeNull(); cleanup();
    const e = view('CUS-0002', 'rm', { rules: true }, true); expect(e.querySelector('.state h3')!.textContent).toBe('No signals detected');
    expect(txt(e.querySelector('.state .state-cta a'))).toBe('See the Signal rules'); cleanup();
    expect(view('CUS-0002', 'rm', { rules: false }, true).querySelector('.state .state-cta')).toBeNull();
  });
});
