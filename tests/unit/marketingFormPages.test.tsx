// Rule DK-01 (owner decision 2026-11-11): the audience builder and the engagement brief are add / edit form PAGES, not drawers. Routes, layout, frame (breadcrumb, steps, footer) and the leave dialog (DR-06).
import { useEffect, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { PAGE_LAYOUT, pageId, pageKey } from '../../src/app/routeKey';
import type { PageInfo } from '../../src/app/routing/RouteGate';
import { BriefFormRoute, SegmentFormRoute } from '../../src/features/marketing/MarketingFormPages';
import { MarketingProvider, useMarketingOptional } from '../../src/features/marketing/MarketingProvider';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const pg = (route: string, arg = '', sub = ''): PageInfo => ({ route, arg, sub } as unknown as PageInfo);

describe('the routes of the form pages', () => {
  it('[DK-01] marketing/brief/<id|new> and marketing/segment/<id|new> are their own pages with the layout detail; the workspace itself stays a list page', () => {
    expect(pageKey(pg('marketing'))).toBe('mkt'); expect(PAGE_LAYOUT.mkt).toBe('list');
    expect(pageKey(pg('marketing', 'brief', 'new'))).toBe('mktbrief'); expect(pageKey(pg('marketing', 'brief', 'BRF-002'))).toBe('mktbrief');
    expect(pageKey(pg('marketing', 'segment', 'new'))).toBe('mktseg'); expect(pageKey(pg('marketing', 'segment', 'SEG-001'))).toBe('mktseg');
    expect(PAGE_LAYOUT.mktbrief).toBe('detail'); expect(PAGE_LAYOUT.mktseg).toBe('detail');
    expect(pageId(pg('marketing', 'brief', 'new'))).toBe(''); expect(pageId(pg('marketing', 'brief', 'BRF-002'))).toBe('BRF-002');
  });
});

function Forms() {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const f = () => setH(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const m = /^#\/marketing\/(segment|brief)\/([^/]*)/.exec(h);
  if (!m) return null;
  const id = m[2] === 'new' ? '' : m[2]!;
  return m[1] === 'segment' ? <SegmentFormRoute id={id} /> : <BriefFormRoute id={id} />;
}
function Open() { const m = useMarketingOptional(), app = useAppData(); void app; return <><button data-testid="aud" onClick={() => m?.openAud()}>aud</button><button data-testid="brf" onClick={() => m?.openBrief()}>brf</button><button data-testid="brf1" onClick={() => m?.openBrief('BRF-001')}>brf1</button></>; }
function Host({ children }: { children: ReactNode }) { return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={[]}><AppDataProvider><ToastProvider><MarketingProvider>{children}</MarketingProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>; }
const settle = async (ms = 0) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement | null;
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes(label));
const mount = async () => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Ratih Anggraeni', role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('mkt')); render(<Host><Open /><Forms /></Host>); await settle(); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = ''; });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('the form pages', () => {
  it('[DK-01] opening Create engagement brief goes to the page #/marketing/brief/new: a page with a breadcrumb and a Cancel / Save footer, not a drawer', async () => {
    await mount(); fireEvent.click(q('[data-testid="brf"]')!); await settle();
    expect(location.hash).toBe('#/marketing/brief/new');
    expect(q('.ph .crumb, .ph nav')).toBeTruthy(); expect(q('[role="dialog"].drawer, .drw')).toBeNull();
    expect(btn(T('fnd.cancel'))).toBeTruthy(); expect(btn(T('brf.draft'))).toBeTruthy();
  });
  it('[DK-02] the audience builder is a stepper page with two steps and goes to #/marketing/segment/new', async () => {
    await mount(); fireEvent.click(q('[data-testid="aud"]')!); await settle();
    expect(location.hash).toBe('#/marketing/segment/new');
    expect(q('#mf-steps')).toBeTruthy(); expect(q('#mf-steps')!.textContent).toContain(T('mf.step.crit')); expect(q('#mf-steps')!.textContent).toContain(T('mf.step.save'));
  });
  it('[DK-01] Cancel with no change leaves at once; with a change it asks in a warning dialog first (DR-06)', async () => {
    await mount(); fireEvent.click(q('[data-testid="brf"]')!); await settle();
    fireEvent.click(btn(T('fnd.cancel'))!); await settle();
    expect(q('[role="alertdialog"], [role="dialog"].mdl, .mdl')).toBeNull();
    fireEvent.click(q('[data-testid="brf"]')!); await settle();
    fireEvent.change(q('#brf-name')!, { target: { value: 'A changed name' } }); await settle();
    fireEvent.click(btn(T('fnd.cancel'))!); await settle();
    expect(document.body.textContent).toContain(T('mf.leave.t')); expect(btn(T('mf.stay'))).toBeTruthy();
  });
  it('[DK-01] a brief that can be edited opens its form page; one that cannot (already submitted) opens its read-only page, not a drawer (DK-10, DS 2.67)', async () => {
    await mount(); fireEvent.click(q('[data-testid="brf1"]')!); await settle();   // BRF-001 is submitted
    expect(location.hash).toBe('#/marketing/brief/BRF-001'); expect(document.body.textContent).toContain(T('brf.viewOnly').split('{')[0]!.trim()); expect(q('.drawer')).toBeNull(); expect(q('#brf-name')).toBeNull();
  });
});
