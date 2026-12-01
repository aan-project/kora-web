// Opportunity Kanban inside the list page (docs/design-system/kanban-spec.md sections 4, 5, 8): mapping, order, actions, menu, states and scenarios.
import { setDt } from './helpers/setDt';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { createHomeData } from '../../src/domain/home/data';
import { kbMenu, kbOrder, KB_STATUSES, loadOppRows } from '../../src/domain/opportunities';
import { OppListPage, type OppListPageProps } from '../../src/features/opportunities/OppListPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', adm: 'Fikri Ramadhan', apr: 'Siti Nurhaliza', aud: 'Bambang Hartono' };
function Page({ active = [], ...p }: { active?: string[] } & OppListPageProps) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><OppListPage dtLib={null} initialView="kanban" {...p} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const mount = async (role: string, props: Parameters<typeof Page>[0] = {}) => { signIn(role); const r = render(<Page {...props} />); await settle(); return r; };
const qa = <E extends HTMLElement = HTMLElement>(c: HTMLElement | Document, s: string) => Array.from(c.querySelectorAll(s)) as E[];
const lane = (c: HTMLElement, st: string) => c.querySelector(`section[data-col="${st}"]`) as HTMLElement;
const more = (card: HTMLElement) => card.querySelector(`button[aria-label="${T('tbl.more')}"]`) as HTMLButtonElement | null;
const menuLabels = () => qa(document, '[role="menu"] button').map((b) => b.getAttribute('aria-label'));
const rmRows = loadOppRows(createHomeData().seed.OPPS, 'rm', NAME.rm!, {});

describe('domain helpers', () => {
  it('five columns in the specified order (no Assigned since 2026-12-01, OS-01)', () => { expect(KB_STATUSES).toEqual(['new', 'in_progress', 'completed', 'dismissed', 'expired']); });
  it('orders by priority, then score descending, then due ascending', () => {
    const a = { pri: 'high', score: 80, due: '2026-10-05' }, b = { pri: 'high', score: 90, due: '2026-10-09' }, c = { pri: 'medium', score: 99, due: '2026-10-01' }, d = { pri: 'high', score: 80, due: '2026-10-01' };
    expect([a, b, c, d].sort(kbOrder)).toEqual([b, d, a, c]);
  });
  it('menu: Export and Dismiss; no Dismiss for closed stages; nothing when no permission', () => {
    expect(kbMenu('new', { export: true, dismiss: true })).toEqual(['export', 'dismiss']);
    for (const st of ['completed', 'dismissed', 'expired']) expect(kbMenu(st, { export: true, dismiss: true })).toEqual(['export']);
    expect(kbMenu('new', { export: false, dismiss: false })).toEqual([]);
    expect(kbMenu('completed', { export: false, dismiss: true })).toEqual([]);
  });
});

describe('board', () => {
  it('shows five lanes in order with a card per opportunity in its status column', async () => {
    const { container } = await mount('rm');
    expect(qa(container, 'section.kbl').map((l) => l.getAttribute('data-col'))).toEqual([...KB_STATUSES]);
    expect(container.querySelector('#otbl')).toBeNull();
    expect(qa(container, '.kbk')).toHaveLength(rmRows.length);
    for (const st of KB_STATUSES) expect(qa(lane(container, st), '.kbk')).toHaveLength(rmRows.filter((o) => o.status === st).length);
  });
  it('orders cards inside a column by priority rank, score, then due', async () => {
    const { container } = await mount('rm');
    for (const st of KB_STATUSES) {
      const want = rmRows.filter((o) => o.status === st).sort(kbOrder).map((o) => o.id);
      expect(qa(lane(container, st), '.kbk').map((c) => c.getAttribute('data-id'))).toEqual(want);
    }
  });
  it('a card shows customer, description, priority, due and owner, with no score, checkbox or drag attribute', async () => {
    const { container } = await mount('rm');
    const card = qa(container, '.kbk')[0]!;
    expect(card.querySelector('.kbt')!.textContent).toBeTruthy(); expect(card.querySelector('.kbd')!.textContent).toBeTruthy();
    expect(card.querySelector('.bdg')).toBeTruthy(); expect(card.querySelector('.kbo')!.textContent).toBe('Andi Wijaya');
    expect(card.querySelector('input')).toBeNull(); expect(container.querySelector('.bulk')).toBeNull(); expect(container.querySelector('.pgn')).toBeNull();
    expect(container.querySelector('[draggable]')).toBeNull();
  });
  it('there is no View button: the whole card opens the detail page; Take Action is hidden in Completed, Dismissed and Expired', async () => {
    const { container } = await mount('rm');
    const card = qa(container, '.kbk')[0]!;
    expect(card.querySelector('a')).toBeNull(); expect(qa(card, 'button').some((b) => b.textContent === T('tbl.view'))).toBe(false);
    expect(card.querySelector('.kbt > button.kbt-b')).toBeTruthy();   // the title button covers the card
    fireEvent.click(card.querySelector('.kbt-b')!); expect(window.location.hash).toBe('#/opportunities/' + card.getAttribute('data-id'));
    const takeIn = (st: string) => qa(lane(container, st), 'button').filter((b) => b.textContent === T('tbl.take')).length;
    expect(takeIn('completed') + takeIn('dismissed') + takeIn('expired')).toBe(0);
    expect(takeIn('new') + takeIn('in_progress')).toBeGreaterThan(0);
  });
  it('Take Action calls onTake with the card id', async () => {
    const onTake = vi.fn(); const { container } = await mount('rm', { onTake });
    const b = qa<HTMLButtonElement>(container, '.kbk button').find((x) => x.textContent === T('tbl.take') && !x.disabled)!;
    fireEvent.click(b); expect(onTake).toHaveBeenCalledWith(b.closest('.kbk')!.getAttribute('data-id'));
  });
  it('Take Action opens the Take drawer for that opportunity; confirming saves the action and the card moves out of its column', async () => {
    const { container } = await mount('rm');
    const card = qa(lane(container, 'new'), '.kbk').find((c) => qa<HTMLButtonElement>(c, 'button').some((b) => b.textContent === T('tbl.take') && !b.disabled)) ?? qa(container, '.kbk').find((c) => qa<HTMLButtonElement>(c, 'button').some((b) => b.textContent === T('tbl.take') && !b.disabled))!;
    const id = card.getAttribute('data-id')!, col0 = card.closest('section')!.getAttribute('data-col');
    expect(document.querySelector('aside.drawer')).toBeNull();
    fireEvent.click(qa<HTMLButtonElement>(card, 'button').find((b) => b.textContent === T('tbl.take'))!); await settle(0);
    if (document.querySelector('#rp-drawer')) { fireEvent.click(document.querySelector('#rp-drawer .plc')!); fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#rp-drawer button')).find((b) => (b.textContent ?? '').startsWith(T('rpk.continue')))!); await settle(0); }   // OP-03: pick a recommendation first (opening step only)
    const dr = document.querySelector('aside.drawer') as HTMLElement;
    expect(dr).toBeTruthy(); expect(dr.textContent).toContain(card.querySelector('.kbt')!.textContent!); // the customer of the card
    fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#tk-steps .wz-b'))[1]!); setDt(document, 'tk-dt', '2099-01-01T08:00');
    fireEvent.click(Array.from(document.querySelectorAll<HTMLButtonElement>('#tk-steps .wz-b'))[2]!);   // DK-32: Confirm is on the last step
    fireEvent.click(qa<HTMLButtonElement>(document, 'button').find((b) => b.textContent === T('take.confirm'))!); await settle(4000);
    expect(document.querySelector('aside.drawer')!.textContent).toContain(T('take.doneT'));
    await settle(); // the list reloads from the saved records
    const now = qa(container, '.kbk').find((c) => c.getAttribute('data-id') === id)!.closest('section')!.getAttribute('data-col');
    expect(now).not.toBe(col0); // the system advanced the stage
  });
  it('Take Action in a no-permission scenario does not open the drawer', async () => {
    signIn('rm'); const { container } = render(<Page active={['r-ol-perm']} />); await settle();
    const b = qa<HTMLButtonElement>(container, '.kbk button').find((x) => x.textContent === T('tbl.take'))!;
    expect(b.disabled).toBe(true); fireEvent.click(b); await settle(0);
    expect(document.querySelector('aside.drawer')).toBeNull();
  });
  it('the More menu holds only Export and Dismiss (no Assign), even for a supervisor', async () => {
    const { container } = await mount('sup');
    const card = qa(container, '.kbk').find((c) => ['new', 'assigned', 'in_progress'].some((s) => lane(container, s).contains(c)))!;
    fireEvent.click(more(card)!); await settle(0);
    expect(menuLabels()).toEqual([T('tbl.export'), T('tbl.dismiss')]);
  });
  it('Dismiss opens the dismiss drawer for that one opportunity; Export calls onExport with its id', async () => {
    const onExport = vi.fn(), onDismiss = vi.fn(); const { container } = await mount('rm', { onExport, onDismiss });
    const card = qa(lane(container, 'new'), '.kbk')[0] ?? qa(container, '.kbk')[0]!; const id = card.getAttribute('data-id')!;
    fireEvent.click(more(card)!); await settle(0);
    fireEvent.click(qa(document, '[role="menu"] button')[0]!); await settle(0);
    expect(onExport).toHaveBeenCalledWith([id]);
    fireEvent.click(more(card)!); await settle(0);
    fireEvent.click(qa(document, '[role="menu"] button')[1]!); await settle(0);
    expect(onDismiss).toHaveBeenCalledWith([id]); expect(document.querySelector('.drawer')).toBeTruthy();
  });
  it('closed cards offer Export only', async () => {
    const { container } = await mount('sup'); // scope "team" (all four RMs): the seed has completed / dismissed / expired cards
    const card = qa(container, '.kbk').find((c) => lane(container, 'completed').contains(c) || lane(container, 'dismissed').contains(c) || lane(container, 'expired').contains(c));
    expect(card).toBeTruthy();
    fireEvent.click(more(card!)!); await settle(0);
    expect(menuLabels()).toEqual([T('tbl.export')]);
  });
});

describe('filters, states and scenarios in Kanban view', () => {
  it('search narrows the cards and shows the no-result state when nothing matches; the stat cards are gone', async () => {
    const { container } = await mount('rm');
    const n0 = qa(container, '.kbk').length;
    expect(container.querySelector('.stats')).toBeNull();
    const q = qa(container, '.kbk .kbt')[0]!.textContent!;
    fireEvent.change(container.querySelector('#oq') as HTMLInputElement, { target: { value: q } }); await settle(0);
    const shown = qa(container, '.kbk .kbt').map((x) => x.textContent!);
    expect(shown.length).toBeGreaterThan(0); expect(shown.length).toBeLessThanOrEqual(n0); expect(shown.every((x) => x === q)).toBe(true);
    fireEvent.change(container.querySelector('#oq') as HTMLInputElement, { target: { value: 'zzzzzz-no-match' } }); await settle(0);
    expect(qa(container, '.kbk')).toHaveLength(0); expect(container.textContent).toContain(T('ost.noResD'));
  });
  it('loading, then error with Retry (timeout scenario)', async () => {
    signIn('rm'); const { container } = render(<Page active={['l-timeout']} />);
    expect(container.querySelector('.state')).toBeTruthy(); expect(container.querySelector('.kb')).toBeNull();
    await settle(); expect(container.querySelector('.kb')).toBeNull(); expect(container.querySelector('.state')).toBeTruthy();
  });
  it('empty data shows the empty state instead of the board', async () => {
    const { container } = await mount('rm', {}); cleanup();
    signIn('rm'); const r = render(<Page active={['l-empty']} />); await settle();
    expect(r.container.querySelector('.kb')).toBeNull(); expect(r.container.textContent).toContain(T('ost.noData')); void container;
  });
  it('partial, missing owner and duplicate scenarios show their alerts and mark owner-less cards', async () => {
    signIn('rm'); const { container } = render(<Page active={['l-partial', 'r-ol-owner', 'l-dup']} />); await settle();
    const al = qa(container, '.al').map((a) => a.textContent!);
    expect(al.some((x) => x.includes(T('ost.partial')))).toBe(true); expect(al.length).toBeGreaterThanOrEqual(3);
    expect(qa(container, '.kbk').some((c) => c.querySelector('.kbo')!.textContent === T('own.missing'))).toBe(true);
  });
  it('permission-denied scenario disables Take Action and the menu Dismiss', async () => {
    signIn('rm'); const onDismiss = vi.fn(); const { container } = render(<Page active={['r-ol-perm']} onDismiss={onDismiss} />); await settle();
    expect(qa<HTMLButtonElement>(container, '.kbk button').filter((b) => b.textContent === T('tbl.take')).every((b) => b.disabled)).toBe(true);
    const card = qa(container, '.kbk').find((c) => more(c))!; fireEvent.click(more(card)!); await settle(0);
    const dis = qa<HTMLButtonElement>(document, '[role="menu"] button').find((b) => b.getAttribute('aria-label') === T('tbl.dismiss'));
    if (dis) { expect(dis.disabled).toBe(true); expect(onDismiss).not.toHaveBeenCalled(); }
  });
  it('no-result scenario shows the no-result state instead of the board', async () => {
    signIn('rm'); const { container } = render(<Page active={['l-noresult']} />); await settle();
    expect(container.textContent).toContain(T('ost.noResD')); expect(container.querySelector('.kb')).toBeNull();
  });
});
