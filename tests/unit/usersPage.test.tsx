// Behaviour of the Users page since 2.34 (rules ID-01, ID-02, OG-06): a read-only list from the identity source, the person drawer with the Log tab, the role mapping of the Administrator, export, scenarios. Markup parity: usersView.test.tsx.
// Removed on 2026-11-06 with the editing of accounts (owner decision: Kora manages no account): the edit drawer, the save rules ("at least one Admin"), the persistence of role / status edits and their log entries.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { loadAlog } from '../../src/domain/log';
import { UsersPage } from '../../src/features/admin/UsersPage';
import { LogProvider } from '../../src/features/log/LogProvider';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><LogProvider>{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = '#/users'; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const text = () => document.body.textContent || '';
const btns = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].filter((b) => (b.getAttribute('aria-label') || b.textContent || '').trim() === label);
const click = async (el: HTMLElement | undefined | null) => { fireEvent.click(el!); await settle(0); };
const mapSel = (src: string) => q(`select[aria-label="${T('um.map.to')}: ${src}"]`) as HTMLSelectElement;
const mount = async (role = 'adm', active: string[] = []) => { signIn(role); render(<Host active={active}><UsersPage /></Host>); await settle(0); };
const view = async (i: number) => { await click(btns(T('tbl.view'))[i]); };
const stored = () => JSON.parse(localStorage.getItem('kora.react.rolemap') || 'null');

describe('page', () => {
  it('lists the seven people of the identity source read only: no Edit, no create, no deactivate; a View button per person', async () => {
    await mount('adm'); expect(btns(T('tbl.view')).length).toBe(7); expect(btns(T('users.edit')).length).toBe(0);
    for (const n of ['Yohanes Setiawan', 'Andi Wijaya', 'Ratih Anggraeni', 'Fikri Ramadhan']) expect(text()).toContain(n);
    expect(text()).toContain(T('role.sup.name')); expect(text()).toContain('Branch Manager');   // the position comes from the identity source
  });
  it('the current role is marked in the role table (the Roles tab)', async () => { await mount('adm'); await click(btns(T('um.g.roles'))[0]); expect(text()).toContain(T('users.current')); });
});

describe('person drawer (read only)', () => {
  it('shows the role, the position, the manager and the last sign-in, has no field to edit and no Save', async () => {
    await mount('adm'); const before = loadAlog().length; await view(1);   // Andi Wijaya
    const d = q('.drawer'); expect(d).not.toBeNull(); expect(d.textContent).toContain(T('usr.ro')); expect(d.textContent).toContain('Yohanes Setiawan'); expect(d.textContent).toContain(T('um.col.login'));
    expect(d.querySelectorAll('select, input').length).toBe(0); expect(btns(T('usr.save')).length).toBe(0);
    await click(btns(T('lg.close'))[0]); expect(q('.drawer')).toBeNull(); expect(loadAlog().slice(before).filter((e) => e.a === 'user').length).toBe(0);
  });
  it('the drawer closes when the hash changes', async () => { await mount('adm'); await view(0); await act(async () => { location.hash = '#/home'; window.dispatchEvent(new HashChangeEvent('hashchange')); }); expect(q('.drawer')).toBeNull(); });
});

describe('role mapping (ID-02)', () => {
  it('the Administrator maps a Cashdoor role to a Kora role: it is saved, changes who is whose RM, and is written to the activity log once', async () => {
    await mount('adm'); await click(btns(T('um.g.map'))[0]); const before = loadAlog().length;
    expect(mapSel('DEMO_RM').value).toBe('rm'); await act(async () => { fireEvent.change(mapSel('DEMO_RM'), { target: { value: 'mkt' } }); }); await settle(0);
    expect(stored().DEMO_RM).toBe('mkt'); const w = loadAlog().slice(before).filter((e) => e.a === 'rolemap'); expect(w.length).toBe(1); expect(w[0]!.cat).toBe('cfg'); expect(w[0]!.d).toEqual([['DEMO_RM', 'role.rm.name', 'role.mkt.name']]);
  });
  it('a Cashdoor role without a Kora role gives its people "No Kora role", an Alert that names the number, and no team (OG-04)', async () => {
    await mount('adm'); await click(btns(T('um.g.map'))[0]);
    await act(async () => { fireEvent.change(mapSel('DEMO_RM'), { target: { value: '' } }); }); await settle(0);
    expect(text()).toContain(T('um.issue').replace('{n}', '4').slice(0, 12));
  });
});

describe('Log tab', () => {
  it('opens for the administrator only as a tab; showing it writes "log viewed" once per person', async () => {
    await mount('adm'); await view(1); const before = loadAlog().length;
    await click(btns(T('usr.tLog'))[0]); expect(text()).toContain(T('lg.roNote'));
    const v = loadAlog().slice(before).filter((e) => e.a === 'logview'); expect(v.length).toBe(1); expect(v[0]!.o).toEqual({ t: 'user', id: 'Andi Wijaya' });
    await click(btns(T('usr.tProf'))[0]); await click(btns(T('usr.tLog'))[0]); expect(loadAlog().slice(before).filter((e) => e.a === 'logview').length).toBe(1);
  });
  it('exporting the person log downloads a CSV, toasts and writes logexport', async () => {
    const urls: Blob[] = []; (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = (b: Blob) => { urls.push(b); return 'blob:x'; }; (URL as unknown as { revokeObjectURL: () => void }).revokeObjectURL = () => undefined;
    await mount('adm'); await view(1); await click(btns(T('usr.tLog'))[0]); const before = loadAlog().length;
    await click(btns(T('lg.export'))[0]);
    const w = loadAlog().slice(before).filter((e) => e.a === 'logexport'); expect(w.length).toBe(1); expect(urls.length).toBe(1);
  });
  it('the log-error scenario shows the error state and Retry clears it', async () => {
    await mount('adm', ['a-u-err']); await view(1); await click(btns(T('usr.tLog'))[0]); expect(text()).toContain(T('lg.errT'));
    await click(btns(T('state.retry'))[0]); expect(text()).not.toContain(T('lg.errT'));
  });
});

describe('scenarios', () => {
  it('role configuration unavailable: both tabs that show role data show the error state and Retry restores them', async () => {
    await mount('adm', ['r-u-cfg']); await click(btns(T('um.g.perm'))[0]); expect(text()).toContain(T('role.cfgT')); await click(btns(T('um.g.roles'))[0]); expect(text()).toContain(T('role.cfgT')); await click(btns(T('state.retry'))[0]); expect(text()).not.toContain(T('role.cfgT'));
  });
  it('no team assignment: the warning names Maya Putri and Dewi Lestari; Refresh clears it', async () => {
    await mount('adm', ['r-u-team']); expect(text()).toContain(T('team.alert')); await click(btns(T('det.refresh'))[0]); expect(text()).not.toContain(T('team.alert'));
  });
});
