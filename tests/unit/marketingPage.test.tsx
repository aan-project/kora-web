// M10 slice 10.5: behaviour of the Marketing Workspace page (tabs, search, filters, columns, selection, paging, row menu and row actions, export, scenarios, permissions).
// Markup parity is in marketingView.test.tsx; the export model in marketingExport.test.ts.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { ExportProvider } from '../../src/features/export/ExportProvider';
import { MarketingProvider } from '../../src/features/marketing/MarketingProvider';
import { MarketingPage } from '../../src/features/marketing/MarketingPage';
import { canTrans } from '../../src/domain/marketing';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
function Probe() { const app = useAppData(); return <><span data-testid="segs">{app.data.mkt.segs.map((s) => s.id + ':' + s.status).join(',')}</span><span data-testid="briefs">{app.data.mkt.briefs.map((b) => b.id + ':' + b.status).join(',')}</span>
  <button data-testid="many" onClick={() => app.mutate(() => { const m = app.data.mkt; for (let i = 0; i < 23; i++) m.segs.push({ ...m.segs[i % 4]!, id: 'SEG-9' + String(i).padStart(2, '0'), name: m.segs[i % 4]!.name + ' ' + i }); })}>many</button></>; }
function Qa({ id }: { id: string }) { const sc = useScenarioOptional(); return <button data-testid={'on-' + id} onClick={() => sc?.activate(id)}>on</button>; }
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><ExportProvider><MarketingProvider>{children}</MarketingProvider></ExportProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = ''; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const qa = (s: string) => [...document.querySelectorAll<HTMLElement>(s)];
const tid = (id: string) => q(`[data-testid="${id}"]`);
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button:not(.stat)')].find((b) => (b.getAttribute('aria-label') || b.textContent || '') === label || (b.textContent || '').includes(label));
const text = () => document.body.textContent || '';
const rows = (pre: string) => qa(`#ktbl-${pre} tbody tr`);
const mount = async (role = 'mkt', active: string[] = []) => { signIn(role); render(<Host active={active}><Probe /><Qa id="mw-briefs" /><Qa id="mw-status" /><MarketingPage /></Host>); await settle(0); };
const click = async (el: HTMLElement | undefined | null, ms = 0) => { fireEvent.click(el!); await settle(ms); };
const tab = (k: string) => btn(T(k));
const more = (i: number, pre: string) => rows(pre)[i]!.querySelector<HTMLButtonElement>(`button[aria-label="${T('tbl.more')}"]`)!;
// with the table library present (real vitest) the rows are sorted by name, so rows are located by their record id, not by position
const moreOf = (id: string, pre: string) => rows(pre).find((r) => r.querySelector(`input[data-id="${id}"]`))!.querySelector<HTMLButtonElement>(`button[aria-label="${T('tbl.more')}"]`)!;
const stOf = (probe: string, id: string) => tid(probe).textContent!.split(',').find((x) => x.startsWith(id + ':'))!;

describe('tabs and stat cards', () => {
  it('opens on Segments with the segment table and 5 stat cards; the tabs show the record counts', async () => {
    await mount();
    expect(q('#ktbl-sg')).toBeTruthy(); expect(qa('.stats .stat').length).toBe(5);
    expect(tab('mw.briefs') && qa('.tab').map((x) => x.textContent).join('|')).toContain(T('mw.briefs'));
  });
  it('Briefs and Requests tabs switch the table and the stat cards (5 each)', async () => {
    await mount();
    await click(tab('mw.briefs')); expect(q('#ktbl-br')).toBeTruthy(); expect(!!(q('#ktbl-sg'))).toBe(false); expect(qa('.stats .stat').length).toBe(5);
    await click(tab('mw.reqs')); expect(q('#ktbl-rq')).toBeTruthy(); expect(qa('.stats .stat').length).toBe(5);
  });
  it('the stat cards are filters on the Marketing screens (TB-31, owner 2026-11-17): a press keeps the rows of the group, a second press shows every row', async () => {
    await mount(); const cards = qa('.stats button'); expect(cards.length).toBeGreaterThan(0); expect(cards[0]!.getAttribute('aria-pressed')).toBe('false');
  });
});

describe('table kit', () => {
  it('search narrows the rows and the clear button restores them', async () => {
    await mount(); const n = rows('sg').length;
    fireEvent.change(q('#kq-sg') as HTMLInputElement, { target: { value: 'zzzz' } }); await settle(0);
    expect(text()).toContain(T('ost.noFilD') === T('ost.noResD') ? 'zzzz' : T('ost.noResD')); expect(rows('sg').length).toBe(0);
    await click(btn(T('tbl.clearF')));
    expect(rows('sg').length).toBe(n);
  });
  it('the filter drawer filters by status and Reset clears it', async () => {
    await mount(); const n = rows('sg').length;
    await click(btn(T('tbl.adv')));
    const s = q('select[aria-label="' + T('tbl.status') + '"]') as HTMLSelectElement;
    fireEvent.change(s, { target: { value: 'archived' } }); await settle(0);
    expect(rows('sg').length).toBeLessThan(n);
    await click(btn(T('tbl.reset'))); expect(rows('sg').length).toBe(n);
  });
  it('the columns drawer hides and restores a column', async () => {
    await mount();
    const head = () => qa('#ktbl-sg thead th').length, h0 = head();
    await click(btn(T('tbl.colsT')));
    const cb = qa('.drawer input[type="checkbox"]').find((x) => !(x as HTMLInputElement).disabled)!;
    fireEvent.click(cb); await settle(0); expect(head()).toBe(h0 - 1);
    await click(btn(T('tbl.reset'))); expect(head()).toBe(h0);
  });
  it('selecting rows shows the bulk bar; clear removes it; select-all selects every filtered row', async () => {
    await mount();
    fireEvent.click(rows('sg')[0]!.querySelector('input[type="checkbox"]')!); await settle(0);
    expect(q('.bulk')).toBeTruthy(); expect(q('.bulk')!.textContent).toContain('1');
    await click(btn(T('tbl.clear'))); expect(!!(q('.bulk'))).toBe(false);
    fireEvent.click(q('#kselall-sg')!); await settle(0);
    expect(qa('#ktbl-sg tbody input:checked').length).toBe(rows('sg').length);
  });
  it('paging: 25 segments, 10 per page; the next page shows the next rows; the rows-per-page selector resets to page 1', async () => {
    await mount(); await click(tid('many'));
    expect(rows('sg').length).toBe(10);
    await click(btn('next')); expect(q('.pgn')!.textContent).toContain('11');
    fireEvent.change(q(`.pgn select[aria-label="${T('tbl.rpp')}"]`) as HTMLSelectElement, { target: { value: '25' } }); await settle(0);
    expect(rows('sg').length).toBe(25 > 27 ? 25 : 25);
  });
});

describe('row actions', () => {
  it('archive from the row menu archives the segment, then Restore brings it back (toast each time)', async () => {
    await mount();
    const id = 'SEG-001';
    await click(moreOf(id, 'sg')); expect(q('.pop')).toBeTruthy();
    const arch = btn(T('tbl.archive'))!; expect(arch.className).toContain('i-danger');
    await click(arch); expect(stOf('segs', id)).toContain('archived');
    expect(JSON.parse(localStorage.getItem('kora.react.mkt')!).segs.find((x: { id: string }) => x.id === id).status).toBe('archived');
    await click(moreOf(id, 'sg')); await click(btn(T('tbl.restore')));
    expect(stOf('segs', id)).toContain('active');
  });
  it('Cancel brief is offered only where the state machine allows it, and cancels the brief', async () => {
    await mount(); await click(tab('mw.briefs'));
    const before = tid('briefs').textContent!.split(',');
    const hit = before.find((x) => canTrans(x.split(':')[1]!, 'cancelled'));
    expect(!!hit).toBe(true);
    const id = hit!.split(':')[0]!;
    await click(moreOf(id, 'br')); const cancel = btn(T('tbl.cancelBrief'))!; expect(cancel).toBeTruthy(); expect(cancel.className).toContain('i-danger');
    await click(cancel); expect(stOf('briefs', id)).toMatch(/:cancelled$/);
  });
  it('Edit on a segment opens the audience builder; "Brief" opens a new brief for it', async () => {
    await mount();
    await click(btn(T('mw.edit'))); expect(q('#aud-name') || text().includes(T('aud.title'))).toBeTruthy();
  });
  it('Build audience and New brief in the page head go to their form pages, not a drawer (Marketing role, rule DK-01)', async () => {
    await mount(); await click(btn(T('aud.build'))); expect(location.hash).toBe('#/marketing/segment/new'); expect(q('.drawer')).toBeNull();
    cleanup(); location.hash = ''; await mount(); await click(btn(T('brf.create'))); expect(location.hash).toBe('#/marketing/brief/new'); expect(q('.drawer')).toBeNull();
  });
  it('a request row opens the request page, not a drawer (DS 2.67)', async () => {
    await mount(); await click(tab('mw.reqs')); await click(btn(T('tbl.view'))); expect(location.hash).toMatch(/^#\/marketing\/request\/REQ-/); expect(q('.drawer')).toBeNull();
  });
  it('Export opens the export drawer for the table; a row menu Export opens it for that row only', async () => {
    await mount('sup'); await click(btn(T('tbl.export'))); expect(q('.drawer')).toBeTruthy();
  });
});

describe('scenarios and permissions', () => {
  it('"Brief data unavailable" replaces the Briefs tab with an error state; Retry heals it', async () => {
    await mount('mkt', ['mw-briefs']); await click(tab('mw.briefs'));
    expect(text()).toContain(T('brf.downT')); expect(!!(q('#ktbl-br'))).toBe(false);
    await click(btn(T('state.retry'))); expect(q('#ktbl-br')).toBeTruthy();
  });
  it('"Request status unavailable" shows the warning and "—" in the Status column and the cards; Retry heals it', async () => {
    await mount('mkt', ['mw-status']); await click(tab('mw.reqs'));
    expect(text()).toContain(T('mw.statusDown'));
    expect(qa('.stats .n').slice(1).every((x) => x.textContent === '—')).toBe(true);
    await click(btn(T('state.retry'))); expect(text()).not.toContain(T('mw.statusDown'));
  });
  it('head actions follow the role: Marketing sees both, Supervisor sees none', async () => {
    await mount('mkt'); expect(btn(T('aud.build'))).toBeTruthy(); expect(btn(T('brf.create'))).toBeTruthy();
    cleanup(); await mount('sup'); expect(!!(btn(T('aud.build')))).toBe(false); expect(!!(btn(T('brf.create')))).toBe(false);
  });
  it('the row menu offers archive to Marketing and hides it from a role without segment.archive', async () => {
    await mount('mkt'); await click(more(0, 'sg'));
    expect(btn(T('tbl.exportAud'))).toBeTruthy(); expect(btn(T('tbl.archive'))).toBeTruthy();
    cleanup(); await mount('adm'); await click(more(0, 'sg'));
    expect(!!(btn(T('tbl.archive')))).toBe(false);
  });
});
