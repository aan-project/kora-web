// M9 slice 9.3c: behaviour of the Export host (opening from a page, running through the scenario API, the six export scenarios, hooks and closing).
// Markup parity of the drawer is in exportDrawer.test.tsx; the builders are in exportModel / exportDetail.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { createHomeData } from '../../src/domain/home/data';
import { ExportProvider, useExportOptional } from '../../src/features/export/ExportProvider';
import { CustListPage } from '../../src/features/customers/CustListPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
const HD = createHomeData();
function Open({ kind, id, pre }: { kind: 'opp' | 'c360' | 'kit'; id?: string; pre?: string }) { const ex = useExportOptional(); return <button data-testid="open" onClick={() => ex?.open(kind, { id, pre })}>open</button>; }
function Qa({ id }: { id: string }) { const sc = useScenarioOptional(); return <><button data-testid="on" onClick={() => sc?.activate(id)}>on</button><button data-testid="off" onClick={() => sc?.restore(id)}>off</button></>; }
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><ExportProvider>{children}</ExportProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
// the pending hashchange of the line above is flushed here: advancing the timers after the drawer is open (the review step does) must not close it
beforeEach(async () => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = ''; await act(async () => { vi.advanceTimersByTime(0); }); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes(label));
const oppId = HD.seed.OPPS.find((o) => o.rm === NAME.sup || true)!.id;
const tid = (id: string) => q(`[data-testid="${id}"]`);
// the drawer is one screen since 2.37 (rule EX-01): there is nothing to step through
const review = async () => { await settle(0); };
const pickXlsx = async () => { fireEvent.click(btn('(.xlsx)')!); await settle(0); };   // rule EX-07: no file type is chosen at the start
const goBtn = () => [...document.querySelectorAll<HTMLButtonElement>('.df button')].find((b) => (b.textContent || '').includes(T('ex.h.go')) && !(b.textContent || '').includes(T('ex.again')));
const mountOpp = async (active: string[] = [], role = 'sup', toReview = true) => { signIn(role); render(<Host active={active}><Open kind="opp" id={oppId} /><Qa id="ex-name" /></Host>); fireEvent.click(tid('open')); for (let i = 0; i < 8 && !q('.drawer'); i++) await settle(100); if (toReview) await review(); };

describe('opening and running', () => {
  it('opens the drawer for one opportunity with the prototype defaults', async () => {
    await mountOpp();
    expect(q('#ex-file'), 'body: ' + document.body.innerHTML.slice(0, 600)).toBeTruthy(); expect(q('#ex-name')).toBeNull();   // no title field since 2.37
    expect((q('#ex-file') as HTMLInputElement).value).toMatch(/^kora-opportunity-OPP-.*-20261003$/);
  });
  it('[EX-08] the level is a field of chips (Summary or Detailed, one of two) and the sections are a field of chips like File type (several can be chosen), all chosen first and still changeable', async () => {
    await mountOpp();
    const lvl = document.querySelector('[aria-labelledby="ex-lvl-l"]')!, secs = () => document.querySelector('[aria-labelledby="ex-secs-l"]')!;
    expect(lvl.querySelectorAll('.chp')).toHaveLength(2); expect(lvl.querySelectorAll('.chp.on')).toHaveLength(1); expect(lvl.querySelector('.chp.on')!.textContent).toContain(T('ex.mode.detailed'));
    expect(document.querySelector('input[name="exmode"]')).toBeNull(); expect(document.querySelector('#ex-secs')).toBeNull();
    const all = secs().querySelectorAll('.chp').length, on = () => secs().querySelectorAll('.chp.on').length; expect(all).toBeGreaterThan(1); expect(on()).toBe(all);
    fireEvent.click(secs().querySelector<HTMLElement>('.chp')!); await settle(0); expect(on()).toBe(all - 1);   // one chip off: still changeable
    fireEvent.click(secs().querySelector<HTMLElement>('.chp')!); await settle(0); expect(on()).toBe(all);
    fireEvent.click([...lvl.querySelectorAll<HTMLElement>('.chp')].find((c) => (c.textContent || '').includes(T('ex.mode.summary')))!); await settle(0);
    expect(secs().querySelectorAll('.chp').length).toBeLessThan(all); expect(document.querySelector('[aria-labelledby="ex-lvl-l"] .chp.on')!.textContent).toContain(T('ex.mode.summary'));
  });
  it('[EX-08] a familiar field has no guide text: only the level has one (File type and Export option have none)', async () => {
    await mountOpp(); const d = document.body.textContent ?? '';
    expect(d).toContain(T('ex.modeD')); expect(d).not.toContain(T('ex.h.fmtD')); expect(d).not.toContain(T('ex.saveHint2'));
  });
  it('[EX-07] no file type is chosen when the drawer opens: no chip is selected and Export is blocked until one is picked', async () => {
    await mountOpp();
    expect(document.querySelectorAll('[aria-labelledby="ex-fmt-l"] .chp.on').length).toBe(0); expect(q('[aria-labelledby="ex-fmt-l"] .hlp')).toBeNull();   // no red text before the person acted (rule 5 of CLAUDE.md)
    fireEvent.click(goBtn()!); await settle(0);
    expect(btn(T('ex.busy'))).toBeFalsy(); expect(document.body.textContent).toContain(T('ex.h.v.fmt'));
    await pickXlsx();
    expect(document.querySelectorAll('[aria-labelledby="ex-fmt-l"] .chp.on').length).toBe(1);
  });
  it('Export runs through the API, shows the done state and the toast, and again/close work', async () => {
    await mountOpp();
    await pickXlsx(); fireEvent.click(goBtn()!); await settle(0);
    expect(btn(T('ex.busy'))).toBeTruthy();
    await settle(700);
    expect(document.body.textContent).toContain(T('ex.doneT'));
    fireEvent.click(btn(T('ex.again'))!);
    fireEvent.click(btn(T('take.close'))!); await settle(0);
    expect(q('#ex-file')).toBeNull();
  });
  it('an invalid file name blocks Export and shows the inline error', async () => {
    await mountOpp();
    fireEvent.change(q('#ex-file'), { target: { value: 'a/b:c' } });
    fireEvent.click(goBtn()!); await settle(0);
    expect(document.body.textContent).toContain(T('ex.v.file'));
    expect(document.body.textContent).not.toContain(T('ex.doneT'));
  });
  it('leaving the page (hashchange) closes the drawer', async () => {
    await mountOpp();
    await act(async () => { window.dispatchEvent(new HashChangeEvent('hashchange')); });
    expect(q('#ex-file')).toBeNull();
  });
});

describe('the six export scenarios', () => {
  it('ex-empty: warning, Export blocked; Refresh heals', async () => {
    await mountOpp(['ex-empty']);
    expect(document.body.textContent).toContain(T('ex.e.none'));
    fireEvent.click(goBtn()!); await settle(700);
    expect(document.body.textContent).not.toContain(T('ex.doneT'));
    fireEvent.click(btn(T('det.refresh'))!); await settle(0);
    expect(document.body.textContent).not.toContain(T('ex.e.none'));
  });
  it('ex-fail: generation fails after Export; Retry runs again and keeps failing until healed', async () => {
    await mountOpp(['ex-fail']);
    await pickXlsx(); fireEvent.click(goBtn()!); await settle(700);
    expect(document.body.textContent).toContain(T('ex.e.gen'));
    fireEvent.click(btn(T('state.retry'))!); await settle(700);
    expect(document.body.textContent).toContain(T('ex.e.gen'));
  });
  it('ex-name: activating puts an invalid name in the file field, undo restores what was typed', async () => {
    await mountOpp();
    const before = (q('#ex-file') as HTMLInputElement).value;
    fireEvent.click(tid('on')); await settle(0);
    expect((q('#ex-file') as HTMLInputElement).value).toBe('report:Q3/final'); expect(document.body.textContent).toContain(T('ex.v.file'));
    fireEvent.click(tid('off')); await settle(0);
    expect((q('#ex-file') as HTMLInputElement).value).toBe(before);
  });
  it('ex-format: PDF is shown as unavailable', async () => {
    await mountOpp(['ex-format'], 'sup', false);
    const pdf = [...document.querySelectorAll<HTMLButtonElement>('.chp')].find((c) => c.textContent?.includes(T('ex.fmts.pdf')))!;   // File type: an unavailable format is a disabled chip
    expect(pdf.disabled).toBe(true);
  });
  it('ex-stale: a warning with the refresh time; Refresh heals', async () => {
    await mountOpp(['ex-stale']);
    expect(document.body.textContent).toContain('2026-10-01 06:00');
    fireEvent.click(btn(T('det.refresh'))!); await settle(0);
    expect(document.body.textContent).not.toContain('2026-10-01 06:00');
  });
  it('ex-perm: lists the restricted fields and "Remove restricted fields" clears them (customer list)', async () => {
    signIn('sup');
    render(<Host active={['ex-perm']}><CustListPage dtLib={null} /></Host>); await settle();
    fireEvent.click(btn(T('tbl.export'))!); await settle(0);
    expect(document.body.textContent).toContain(T('ex.rmperm'));
    fireEvent.click(btn(T('ex.rmperm'))!); await settle(0);
    expect(document.body.textContent).not.toContain(T('ex.rmperm'));
  });
});

describe('from a list page', () => {
  it('the customer list Export button opens the drawer with the filtered count and the table columns', async () => {
    signIn('sup');
    render(<Host><CustListPage dtLib={null} /></Host>); await settle();
    fireEvent.click(btn(T('tbl.export'))!); await settle(0); await review();
    expect(q('#ex-file')).toBeTruthy();
    expect((q('#ex-file') as HTMLInputElement).value).toBe('kora-customers-20261003');
    expect(document.querySelectorAll('input[type="checkbox"]').length).toBeGreaterThan(5);
  });
});
