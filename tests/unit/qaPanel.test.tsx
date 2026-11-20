// QA ("Negative Scenarios") button and drawer against the frozen prototype's qaBtn() / qaLayer() / screenId() (golden: baseline/golden/qa-panel.json),
// plus behaviour of the connected panel (source-derived, not an oracle replay).
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import golden from '../../baseline/golden/qa-panel.json';
import { LoginView } from '../../src/features/auth/LoginView';
import { PagePlaceholder } from '../../src/app/pages/PlaceholderPages';
import { OverlayProvider } from '../../src/app/providers/OverlayProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider, useSession } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { VeilProvider } from '../../src/app/providers/VeilProvider';
import { RouteGate } from '../../src/app/routing/RouteGate';
import { AppShell } from '../../src/app/shell/AppShell';
import { QaButton, QaButtonView, QaPanel, QaPanelView, type QaWhere } from '../../src/scenarios/QaPanel';
import { ScenarioProvider, useScenario, type ScenarioApi } from '../../src/scenarios/ScenarioProvider';
import { SCEN } from '../../src/scenarios/registry';
import { screenIdOf } from '../../src/scenarios/screenId';
import { canon } from './helpers/canon';

const lang = (l: string) => localStorage.setItem('kora.react.prefs', JSON.stringify({ lang: l }));
const noop = () => {};
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
afterEach(() => cleanup());

describe('QA panel equals the prototype (golden)', () => {
  it('golden provenance', () => {
    expect(golden.meta.oracleSha256).toBe('9f7510b624e29b653548026064d327f489c4edeaf57f73ac602402c4eb5d4474');
    expect(golden.meta.pageErrors).toEqual([]);
    expect(golden.btn.length).toBe(30); expect(golden.layer.length).toBe(40);
  });
  for (const c of golden.btn) {
    it(`button ${c.lang} ${c.where} n=${c.n}`, () => {
      lang(c.lang);
      const html = renderToStaticMarkup(<PrefsProvider><QaButtonView where={c.where as QaWhere} n={c.n} /></PrefsProvider>);
      expect(canon(html)).toBe(canon(c.html));
    });
  }
  for (const c of golden.layer) {
    it(`drawer ${c.lang} ${c.case} ${c.mode} ${c.seen ? 'seen' : 'first'}`, () => {
      lang(c.lang);
      const html = renderToStaticMarkup(<PrefsProvider><QaPanelView scr={c.scr} active={new Set(c.active)} still={c.seen} onClose={noop} onOn={noop} onOff={noop} onAll={noop} /></PrefsProvider>);
      expect(canon(html)).toBe(canon(c.html));
    });
  }
  it('screenId() equals the prototype for every captured situation', () => {
    for (const c of golden.sid) {
      if ((c.hash as string).startsWith('marketing') || ['aud', 'brief', 'req'].includes(c.drawer as string)) continue;   // the screens of Marketing were removed (2026-11-20)
      const seg = (c.hash as string).split('/');
      const got = screenIdOf({ signedIn: (c as { signedOut?: boolean }).signedOut !== true, route: seg[0] === 'login' ? 'login' : seg[0]!, arg: seg[1] ?? '', sub: seg[2] ?? '', drawerId: c.drawer });
      expect([c.hash, c.drawer, got]).toEqual([c.hash, c.drawer, c.screen]);
    }
  });
});

let sc!: ScenarioApi; let ss!: ReturnType<typeof useSession>;
function Probe() { sc = useScenario(); ss = useSession(); return null; }
function Harness({ at = '/home' }: { at?: string }) {
  return (
    <PrefsProvider><SessionProvider><ScenarioProvider><MemoryRouter initialEntries={[at]}>
      <QaButton where="hd" /><QaPanel /><Probe />
    </MemoryRouter></ScenarioProvider></SessionProvider></PrefsProvider>
  );
}
const signIn = () => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Demo User', role: 'x', email: 'e' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); };
/** DS 2.71 (PP-02): the scenario button is in the more menu of the action row: open it first. */
const qaBtn = () => { if (!document.querySelector('[data-testid="qa-open-hd"]')) { const m = document.querySelector('[data-testid="util-more"]'); if (m) fireEvent.click(m); } return screen.getByTestId('qa-open-hd'); };
const open = () => fireEvent.click(qaBtn());
const homeIds = SCEN.filter((x) => x[1] === 'home').map((x) => x[0]);

describe('connected QA panel', () => {
  it('opens from the header button and lists only the current screen, grouped', () => {
    signIn(); render(<Harness />); expect(screen.queryByRole('dialog')).toBeNull();
    open();
    const d = screen.getByRole('dialog'); expect(d.id).toBe('qadrawer'); expect(d.className).toMatch(/^drawer l2( still)? dw-md$/);
    homeIds.forEach((id) => expect(within(d).getByTestId('sc-' + id)).toBeTruthy());
    expect(d.querySelectorAll('section.card').length).toBe(homeIds.length);
  });
  it('first render has no "still"; later renders do', () => {
    signIn(); render(<Harness />); open();
    expect(screen.getByRole('dialog').className).toContain('still');         // effect has run by the time act() returns
    expect(screen.getByTestId('scrim').className).toBe('scrim l2 still');
  });
  it('Simulate activates (badge, header count, Restore button); Restore deactivates', () => {
    signIn(); render(<Harness />); open();
    const id = homeIds[0]!;
    fireEvent.click(screen.getByTestId('sc-on-' + id));
    expect(sc.active.has(id)).toBe(true);
    expect(within(screen.getByTestId('sc-' + id)).getByText('Active')).toBeTruthy();
    expect(document.querySelector('.qa .chp')!.textContent).toBe('1');
    expect(qaBtn().getAttribute('aria-label')).toBe('Scenario (1)');
    fireEvent.click(screen.getByTestId('sc-off-' + id));
    expect(sc.active.size).toBe(0); expect(document.querySelector('.qa .chp')).toBeNull();
  });
  it('Restore all is disabled when nothing is active and clears everything otherwise', () => {
    signIn(); render(<Harness />); open();
    expect((screen.getByTestId('sc-all') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('sc-on-' + homeIds[0]!)); fireEvent.click(screen.getByTestId('sc-on-' + homeIds[1]!));
    expect(document.querySelector('.qa .chp')!.textContent).toBe('2');
    fireEvent.click(screen.getByTestId('sc-all')); expect(sc.active.size).toBe(0);
  });
  it('Close button, scrim and Escape close the drawer', () => {
    signIn(); render(<Harness />);
    open(); fireEvent.click(screen.getByTestId('dclose')); expect(screen.queryByRole('dialog')).toBeNull();
    open(); fireEvent.click(screen.getByTestId('scrim')); expect(screen.queryByRole('dialog')).toBeNull();
    open(); fireEvent.keyDown(document, { key: 'Escape' }); expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('the route decides the screen; an open feature drawer wins; an unknown route shows the empty state', () => {
    signIn(); render(<Harness at="/opportunities/OPP-1" />); open();
    expect(screen.getByRole('dialog').textContent).toContain('Opportunity Detail');
    act(() => sc.setDrawerId('exp'));
    expect(screen.getByRole('dialog').querySelectorAll('section.card').length).toBe(SCEN.filter((x) => x[1] === 'export').length);
    cleanup(); signIn(); render(<Harness at="/nonexistent-route" />); open();
    expect(screen.getByRole('dialog').querySelector('.state')!.textContent).toContain('Select a screen first.');
    expect(screen.queryByTestId('sc-all')).toBeNull();
  });
  it('signing out closes the panel and clears the scenarios', () => {
    signIn(); render(<Harness />); open(); fireEvent.click(screen.getByTestId('sc-on-' + homeIds[0]!));
    act(() => ss.signOut());
    expect(screen.queryByRole('dialog')).toBeNull(); expect(sc.active.size).toBe(0);
  });
  it('Indonesian wording', () => {
    lang('id'); signIn(); render(<Harness />); open();
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Skenario Negatif');
  });
});

function Shell({ at, withScenario = true }: { at: string; withScenario?: boolean }) {
  const tree = (
    <MemoryRouter initialEntries={[at]}>
      <Routes><Route path="*" element={<RouteGate login={<LoginView />} page={(p) => <AppShell page={p}><PagePlaceholder page={p} /></AppShell>} />} /></Routes>
      <QaPanel />
    </MemoryRouter>
  );
  return <PrefsProvider><SessionProvider><ToastProvider><VeilProvider><OverlayProvider>{withScenario ? <ScenarioProvider>{tree}</ScenarioProvider> : tree}</OverlayProvider></VeilProvider></ToastProvider></SessionProvider></PrefsProvider>;
}

describe('where the button appears', () => {
  it('shell: sidebar footer (last in .util, at the far right: owner 2026-10-25) and floating button; panel lists the page screen', () => {
    signIn(); render(<Shell at="/home" />);
    expect(document.querySelector('header.hd')).toBeNull(); // no topbar since DS 1.58
    expect(document.querySelector('.sb .foot .util')!.lastElementChild!.className).toBe('umore');   // PP-02: with four items the scenario button is in the more menu at the far right
    expect(document.querySelector('.shell > .qa.qa-fl')).toBeTruthy();
    fireEvent.click(qaBtn());
    expect(screen.getByRole('dialog').textContent).toContain('Home');
  });
  it('login corner: outlined button after the theme button; panel lists the login scenarios', () => {
    render(<Shell at="/login" />);
    const u = document.querySelector('.lg-u')!; expect(u.lastElementChild!.className).toBe('qa qa-lg');
    expect(u.lastElementChild!.querySelector('button')!.className).toContain('b-outlined');
    fireEvent.click(screen.getByTestId('qa-open-lg'));
    expect(screen.getByRole('dialog').querySelectorAll('section.card').length).toBe(SCEN.filter((x) => x[1] === 'login').length);
  });
  it('without a ScenarioProvider no button is rendered', () => {
    signIn(); render(<Shell at="/home" withScenario={false} />);
    expect(document.querySelector('.qa')).toBeNull();
  });
});
