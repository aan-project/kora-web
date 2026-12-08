// Rule guards (owner 2026-12-08, RL-10): the Branch Manager does not work a task: no Take Action and no Reschedule; Assign, Dismiss and rule approval stay. A failing test here means a rule is broken: do not weaken it.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { roleHas } from '../../../src/domain/roles/access';
import { ActListPage } from '../../../src/features/activities/ActListPage';
import { Cust360Page, type Cust360PageProps } from '../../../src/features/customers/Cust360Page';
import { HomeScreen } from '../../../src/features/home/HomeScreen';
import { OppListPage } from '../../../src/features/opportunities/OppListPage';
import { translate } from '../../../src/i18n';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan' };
class NoChart { constructor(_el: unknown, _o: unknown) {} render() { return Promise.resolve(); } destroy() {} updateOptions() { return Promise.resolve(); } }
const chart = NoChart as unknown as NonNullable<Cust360PageProps['chartLib']>;
const mount = async (role: string, page: React.ReactNode) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
  const r = render(<PrefsProvider><SessionProvider><ScenarioProvider initialActive={[]}><AppDataProvider><ToastProvider>{page}</ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>);
  await act(async () => { vi.advanceTimersByTime(700); });
  return r;
};
const buttons = (c: HTMLElement, label: string) => Array.from(c.querySelectorAll('button')).filter((b) => b.textContent === label || b.getAttribute('aria-label') === label || (b.getAttribute('aria-label') ?? '').startsWith(label + ' · '));
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('The Branch Manager does not work tasks (RL-10)', () => {
  it('[RL-10] the permissions: no take and no reschedule; assign, dismiss and approval stay; the RM keeps all', () => {
    expect([roleHas('sup', 'opp.take'), roleHas('sup', 'act.manage'), roleHas('sup', 'act.complete')]).toEqual([false, false, false]);
    expect([roleHas('sup', 'opp.assign'), roleHas('sup', 'opp.dismiss'), roleHas('sup', 'sig.approve')]).toEqual([true, true, true]);
    expect([roleHas('rm', 'opp.take'), roleHas('rm', 'act.manage'), roleHas('rm', 'act.complete')]).toEqual([true, true, true]);
  });
  it('[RL-10] the list of opportunities has no Take Action and keeps Assign', async () => {
    const { container } = await mount('sup', <OppListPage dtLib={null} initialView="table" />);
    expect(container.querySelectorAll('#otbl tbody tr').length).toBeGreaterThan(0);
    expect(buttons(container, T('tbl.take'))).toHaveLength(0);
    fireEvent.click(container.querySelector('#otbl tbody input[type="checkbox"]')!);
    expect(buttons(container, T('tbl.assign')).length).toBeGreaterThan(0);
  });
  it('[RL-10] Team Tasks has no Complete and no Reschedule, in the row menu or in the bulk bar', async () => {
    const { container } = await mount('sup', <ActListPage dtLib={null} />);
    expect(buttons(container, T('act.complete'))).toHaveLength(0);
    fireEvent.click(container.querySelector('#atbl tbody input[type="checkbox"]')!);
    expect(buttons(container, T('tbl.reschedule'))).toHaveLength(0);
    fireEvent.click(buttons(container, T('tbl.more'))[0]!);
    expect(document.body.textContent).not.toContain(T('tbl.reschedule'));
  });
  it('[RL-10] Customer 360 has no quick Call, WhatsApp or Email', async () => {
    const { container } = await mount('sup', <Cust360Page id="CUS-0001" chartLib={chart} />);
    expect(container.querySelector('.c3l')).toBeTruthy();
    for (const k of ['ch.phone', 'ch.whatsapp', 'ch.email']) expect(buttons(container, T(k)), k).toHaveLength(0);
    cleanup(); const rm = await mount('rm', <Cust360Page id="CUS-0001" chartLib={chart} />);
    expect(rm.container.querySelectorAll('.c3l button').length).toBeGreaterThan(container.querySelectorAll('.c3l button').length);
  });
  it('[RL-10] the priority list of the Home has no Take Action button', async () => {
    const { container } = await mount('sup', <HomeScreen now={() => new Date(2026, 9, 3, 10, 15)} chartLib={chart as never} />);
    expect(container.querySelector('h1')).toBeTruthy();
    expect(buttons(container, T('nba.cta'))).toHaveLength(0);
  });
});
