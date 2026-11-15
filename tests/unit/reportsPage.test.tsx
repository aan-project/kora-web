// M9 slice 9.4: behaviour of the Reports route (configure → generate → preview, the seven scenarios, saved configurations, the history and the report export). Markup parity is in reportsView / exportRep.
import { useEffect, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { ExportProvider } from '../../src/features/export/ExportProvider';
import { ReportsPage } from '../../src/features/reports/ReportsPage';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
function Qa() { const sc = useScenarioOptional(); return <button data-testid="qa" onClick={() => sc?.activate((window as any).__sc)}>on</button>; }
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><ExportProvider>{children}</ExportProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = ''; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes(label) || b.getAttribute('aria-label') === label);   // DS 1.94: the count of "View configurations (n)" is a Chip, the accessible name stays "label (n)"
const text = () => document.body.textContent || '';
/** The route of the page (rule DK-01): `#/reports` is the report, `#/reports/configure` is the page Configure a report; the same component stays mounted, so the preview stays. */
function RouteHost() {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const f = () => setH(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return <ReportsPage id={/^#\/reports\/configure/.test(h) ? 'configure' : ''} now={new Date(2026, 9, 3, 10, 15)} />;
}
const mount = async (role = 'sup', active: string[] = []) => { signIn(role); render(<Host active={active}><RouteHost /><Qa /></Host>); await settle(0); };
const openCfg = async () => { fireEvent.click(btn(T('rp.configure'))!); await settle(0); };
const generate = async () => { fireEvent.click(btn(T('rp.gen'))!); await settle(0); await settle(700); await settle(50); };   // the last tick: the change of the address after the report is ready

describe('configure and generate', () => {
  it('starts without a preview and opens the configuration drawer', async () => {
    await mount(); expect(text()).toContain(T('rp.prevNoneT')); await openCfg();
    expect(q('#rp-file')).toBeTruthy(); expect(btn(T('rp.gen'))).toBeTruthy();
  });
  it('Generate shows the preview with the period, the scope and the sections, then closes the drawer', async () => {
    await mount(); await openCfg(); await generate();
    expect(q('#rp-file')).toBeNull(); expect(text()).toContain(T('rp.ready')); expect(text()).toContain(T('rp.title')); expect(text()).toContain(T('pm.period'));
    expect(document.querySelectorAll('section.rps').length).toBe(11);
  });
  it('an invalid configuration blocks Generate and shows the inline errors', async () => {
    await mount(); await openCfg();
    fireEvent.change(q('#rp-file'), { target: { value: 'a/b:c' } });
    fireEvent.click(btn(T('rp.gen'))!); await settle(0); await settle(700);
    expect(q('#rp-file')).toBeTruthy(); expect(text()).toContain(T('ex.v.file')); expect(document.querySelectorAll('section.rps').length).toBe(0);
  });
  it('a saved configuration appears in the list, can be reused and deleted', async () => {
    await mount(); await openCfg();
    fireEvent.click([...document.querySelectorAll('label.chk')].find((l) => (l.textContent || '').includes(T('rp.saveCfg')))!.querySelector('input')!);
    await settle(0);
    expect(q('#rp-name')).toBeTruthy();
    fireEvent.change(q('#rp-name'), { target: { value: 'Weekly' } });
    await generate();
    expect(JSON.parse(localStorage.getItem('kora.react.reports') || '{}').cfgs.length).toBe(1);
    fireEvent.click(btn(fillN(T('rp.viewCfgs'), 1))!); await settle(0);
    expect(text()).toContain('Weekly'); expect(text()).toContain('RCF-001');
    fireEvent.click(btn(T('rp.del'))!); await settle(0);
    expect(JSON.parse(localStorage.getItem('kora.react.reports') || '{}').cfgs.length).toBe(0);
  });
});
const fillN = (s: string, n: number) => s.replace('{n}', String(n));

describe('the seven Reports scenarios', () => {
  const on = async (id: string) => { (window as any).__sc = id; fireEvent.click(q('[data-testid="qa"]')); await settle(0); };
  it('rp-fail: Generate fails with Retry; nothing is previewed', async () => {
    await mount('sup', ['rp-fail']); await openCfg(); await generate();
    expect(text()).toContain(T('rp.e.gen')); expect(document.querySelectorAll('section.rps').length).toBe(0); expect(q('#rp-file')).toBeTruthy();
  });
  it('rp-scope: the scope error blocks Generate until "use an allowed scope"', async () => {
    await mount('sup', ['rp-scope']); await openCfg();
    expect(btn(T('rp.useAllowed'))).toBeTruthy(); fireEvent.click(btn(T('rp.gen'))!); await settle(700); expect(document.querySelectorAll('section.rps').length).toBe(0);
    fireEvent.click(btn(T('rp.useAllowed'))!); await settle(0); expect(!!btn(T('rp.useAllowed'))).toBe(false);
  });
  it('rp-saved: a saved configuration references unavailable data and opening it shows the fix button', async () => {
    await mount('sup', ['rp-saved']); fireEvent.click(btn(fillN(T('rp.viewCfgs'), 1))!); await settle(0);
    expect(text()).toContain(T('rp.cfgBad')); fireEvent.click(btn(T('rp.use'))!); await settle(0);
    expect(btn(T('rp.fixRef'))).toBeTruthy(); fireEvent.click(btn(T('rp.fixRef'))!); await settle(0); expect(!!btn(T('rp.fixRef'))).toBe(false);
  });
  it('rp-empty: the preview says there is no data, Export is disabled and Refresh restores the data', async () => {
    await mount('sup', ['rp-empty']); await openCfg(); await generate();
    expect(text()).toContain(T('rp.empty')); expect(btn(T('rp.export'))!.disabled).toBe(true);
    fireEvent.click(btn(T('det.refresh'))!); await settle(0);
    expect(text()).not.toContain(T('rp.empty')); expect(btn(T('rp.export'))!.disabled).toBe(false);
  });
  it('rp-partial: a partial-data warning in the preview; Refresh removes it', async () => {
    await mount('sup', ['rp-partial']); await openCfg(); await generate();
    expect(text()).toContain(T('rp.partial').split('{')[0]!.trim()); fireEvent.click(btn(T('det.refresh'))!); await settle(0);
    expect(text()).not.toContain(T('rp.partial').split('{')[0]!.trim());
  });
  it('rp-insuff and rp-cmp switch on while the preview is open', async () => {
    await mount(); await openCfg(); await generate();
    await on('rp-insuff'); expect(text()).toContain(T('pm.al.insuff'));
    await on('rp-cmp'); expect(text()).toContain(T('pm.useDefault'));
  });
});

describe('export and history', () => {
  it('Export from the preview downloads the report and records it in the history', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x'); URL.revokeObjectURL = vi.fn();
    await mount(); await openCfg(); await generate();
    fireEvent.click(btn(T('rp.export'))!); await settle(0);
    expect(q('#ex-file')).toBeTruthy(); expect((q('#ex-file') as HTMLInputElement).value).toMatch(/^kora-performance-report-\d{8}-\d{8}-20261003$/);
    fireEvent.click([...document.querySelectorAll<HTMLButtonElement>('.drawer [aria-labelledby="ex-fmt-l"] button')].find((b) => (b.textContent || '').includes('(.pdf)'))!); await settle(0);   // rule EX-07: no file type is chosen at the start
    fireEvent.click([...document.querySelectorAll<HTMLButtonElement>('.drawer .df button')].filter((b) => (b.textContent || '').includes(T('ex.h.go'))).pop()!); await settle(0); await settle(700);
    expect(text()).toContain(T('ex.doneT'));
    const st = JSON.parse(localStorage.getItem('kora.react.reports') || '{}');
    expect(st.runs.length).toBe(1); expect(st.runs[0].id).toBe('RPT-001'); expect(st.runs[0].file).toMatch(/\.pdf$/);
  });
  it('the history drawer lists the generated files; role restriction keeps other roles out', async () => {
    localStorage.setItem('kora.react.reports', JSON.stringify({ cfgs: [], runs: [{ id: 'RPT-001', type: 'periodic', period: 'p', scope: 's', by: 'x', role: 'sup', created: '2026-10-02 09:00', status: 'generated', file: 'a.pdf', fmt: 'pdf', bytes: 1 }, { id: 'RPT-002', type: 'periodic', period: 'p', scope: 's', by: 'x', role: 'rm', created: '2026-10-02 09:00', status: 'generated', file: 'b.pdf', fmt: 'pdf', bytes: 1 }] }));
    await mount('sup'); fireEvent.click(btn(fillN(T('rp.viewRuns'), 1))!); await settle(0);
    expect(text()).toContain('a.pdf'); expect(text()).not.toContain('b.pdf');
  });
});
