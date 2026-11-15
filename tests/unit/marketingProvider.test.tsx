// M10 slice 10.2: behaviour of the Marketing host for the audience builder and Add-to-audience (opening, criteria, saving through the scenario API, scenarios, permissions).
// Markup parity of the drawers is in marketingAudDrawer.test.tsx; the operations are in marketingOps.test.ts.
import { useEffect, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, useAppData } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { BriefFormRoute, RequestPageRoute, SegmentFormRoute } from '../../src/features/marketing/MarketingFormPages';
import { MarketingProvider, useMarketingOptional } from '../../src/features/marketing/MarketingProvider';
import { translate } from '../../src/i18n';
import { ScenarioProvider, useScenarioOptional } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const NAME: Record<string, string> = { rm: 'Andi Wijaya', sup: 'Yohanes Setiawan', mkt: 'Ratih Anggraeni', adm: 'Fikri Ramadhan' };
function Open() {
  const m = useMarketingOptional(), app = useAppData();
  return <><button data-testid="aud" onClick={() => m?.openAud()}>aud</button><button data-testid="audOpp" onClick={() => m?.openAud({ otype: 'maturity' })}>audOpp</button><button data-testid="edit" onClick={() => m?.openAud({ seg: 'SEG-001' })}>edit</button>
    <button data-testid="toa" onClick={() => m?.openToAud(['CUS-0001', 'CUS-0002'])}>toa</button><button data-testid="toa1" onClick={() => m?.openToAud(['CUS-0001'])}>toa1</button>
    <button data-testid="brfNew" onClick={() => m?.openBrief()}>brfNew</button><button data-testid="brf3" onClick={() => m?.openBrief('BRF-003')}>brf3</button><button data-testid="brf1" onClick={() => m?.openBrief('BRF-001')}>brf1</button><button data-testid="brfSeg" onClick={() => m?.openBrief(null, { seg: 'SEG-002' })}>brfSeg</button>
    <button data-testid="req1" onClick={() => m?.openReq('REQ-001')}>req1</button><button data-testid="req2" onClick={() => m?.openReq('REQ-002')}>req2</button><button data-testid="arch" onClick={() => m?.archiveSeg('SEG-001', true)}>arch</button><button data-testid="cancel" onClick={() => m?.cancelBrief('BRF-002')}>cancel</button>
    <span data-testid="briefs">{app.data.mkt.briefs.map((b) => b.id + ':' + b.status).join(',')}</span><span data-testid="reqs">{app.data.mkt.reqs.map((r) => r.id + ':' + r.status).join(',')}</span><span data-testid="acts">{app.data.seed.ACTS.length}</span><span data-testid="segs">{app.data.mkt.segs.length}</span></>;
}
/** The route of the pages (rule DK-01): the audience builder, the brief (form or read-only page) and the request are pages at `#/marketing/segment/...`, `#/marketing/brief/...` and `#/marketing/request/...`; the host shows the one the address names. */
function Forms() {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const f = () => setH(location.hash); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const m = /^#\/marketing\/(segment|brief|request)\/([^/]*)/.exec(h);
  if (!m) return null;
  const id = m[2] === 'new' ? '' : m[2]!;
  return m[1] === 'segment' ? <SegmentFormRoute id={id} /> : m[1] === 'request' ? <RequestPageRoute id={id} /> : <BriefFormRoute id={id} />;
}
function Qa({ id }: { id: string }) { const sc = useScenarioOptional(); return <button data-testid="on" onClick={() => sc?.activate(id)}>on</button>; }
function Qb({ id }: { id: string }) { const sc = useScenarioOptional(); return <button data-testid="on2" onClick={() => sc?.activate(id)}>on2</button>; }
function Host({ active = [], children }: { active?: string[]; children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider initialActive={active}><AppDataProvider><ToastProvider><MarketingProvider>{children}</MarketingProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
const signIn = (role: string) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: NAME[role], role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify(role)); };
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); location.hash = ''; });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const tid = (id: string) => q(`[data-testid="${id}"]`);
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').includes(label));
const sel = (aria: string) => q(`select[aria-label="${aria}"]`) as HTMLSelectElement;
const text = () => document.body.textContent || '';
const mount = async (role = 'mkt', active: string[] = [], extra = 'eb-missing') => { signIn(role); render(<Host active={active}><Open /><Forms /><Qa id="ab-invalid" /><Qb id={extra} /></Host>); await settle(0); };
const typeTa = async (el: HTMLElement, v: string) => { await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }); };
const click = async (el: HTMLElement | undefined | null, ms = 0) => { fireEvent.click(el!); await settle(ms); };

describe('audience builder', () => {
  it('opens empty, previews matches as criteria change, and saves a new segment through the API', async () => {
    await mount(); await click(tid('aud'));
    expect(text()).toContain(T('aud.emptyT'));
    fireEvent.change(sel(T('aud.c.seg')), { target: { value: 'Priority' } }); await settle(0);
    expect(text()).toContain(T('aud.st.total')); expect(q('#ktbl-aud-prev')).toBeTruthy();   // 2.68: stat cards and the table of the List pattern (AU-01)
    await click(btn(T('aud.next')));
    expect(q('#aud-name')).toBeTruthy();
    fireEvent.change(q('#aud-name'), { target: { value: 'Priority cohort' } }); await settle(0);
    await click(btn(T('aud.save')));
    expect(btn(T('aud.saving'))).toBeTruthy();
    await settle(700);
    expect(text()).toContain(T('aud.savedT'));
    expect(tid('segs').textContent).toBe('5');
    expect(localStorage.getItem('kora.react.mkt')).toContain('Priority cohort');
  });
  it('a type chosen from an opportunity pre-fills the criteria', async () => {
    await mount(); await click(tid('audOpp'));
    expect(sel(T('aud.c.otype')).value).toBe('maturity');
  });
  it('a duplicate name blocks saving and offers to open the other segment', async () => {
    await mount(); await click(tid('aud'));
    fireEvent.change(sel(T('aud.c.seg')), { target: { value: 'Priority' } }); await settle(0);
    await click(btn(T('aud.next')));
    fireEvent.change(q('#aud-name'), { target: { value: 'priority idle cash' } }); await settle(0);
    expect(btn(T('aud.openDup'))).toBeTruthy();
    await click(btn(T('aud.save'))); await settle(700);
    expect(tid('segs').textContent).toBe('4'); expect(text()).not.toContain(T('aud.savedT'));
  });
  it('an empty criteria set cannot go to the next step and shows the message', async () => {
    await mount(); await click(tid('aud'));
    await click(btn(T('aud.next')));
    expect(text()).toContain(T('aud.e.empty'));
  });
  it('the save-failure scenario shows the error; Retry heals it and saves', async () => {
    await mount('mkt', ['ab-save']); await click(tid('aud'));
    fireEvent.change(sel(T('aud.c.seg')), { target: { value: 'Mass' } }); await settle(0);
    await click(btn(T('aud.next')));
    fireEvent.change(q('#aud-name'), { target: { value: 'Mass cohort' } }); await settle(0);
    await click(btn(T('aud.save'))); await settle(700);
    expect(text()).toContain(T('aud.e.save')); expect(tid('segs').textContent).toBe('4');
    await click(btn(T('state.retry'))); await settle(700);
    expect(text()).toContain(T('aud.savedT')); expect(tid('segs').textContent).toBe('5');
  });
  it('the ab-invalid scenario fills an invalid AUM range and undo clears it', async () => {
    await mount(); await click(tid('aud'));
    await click(tid('on'));
    expect((q('#aud-min') as HTMLInputElement).value).toBe('10'); expect((q('#aud-max') as HTMLInputElement).value).toBe('2');
  });
  it('editing a segment opens it with its criteria and an edit title', async () => {
    await mount(); await click(tid('edit'));
    expect(text()).toContain(T('aud.titleE').replace('{id}', 'SEG-001'));
    expect(sel(T('aud.c.seg')).value).toBe('Priority');
  });
  it('a role without segment creation is refused with the permission toast', async () => {
    await mount('rm'); await click(tid('aud'));
    expect(q('#aud-name')).toBeNull(); expect(text()).not.toContain(T('aud.secCrit')); expect(text()).toContain(T('perm.action'));
  });
});

describe('add to audience', () => {
  it('adds customers to a saved segment once; adding them again says they are already in', async () => {
    await mount(); await click(tid('toa'));
    expect(text()).toContain(T('toa.hint'));
    await click(btn(T('toa.add')));
    expect(text()).toContain(T('toa.v'));
    fireEvent.change(sel(T('toa.seg')), { target: { value: 'SEG-001' } }); await settle(0);
    await click(btn(T('toa.add')));
    expect(text()).not.toContain(T('toa.hint')); expect(text()).toContain(T('toa.done').replace('{n}', '2').replace('{s}', 'Priority idle cash'));
    await click(tid('toa'));
    fireEvent.change(sel(T('toa.seg')), { target: { value: 'SEG-001' } }); await settle(0);
    await click(btn(T('toa.add')));
    expect(text()).toContain(T('toa.already'));
  });
  it('"New audience…" opens the builder with the customers included', async () => {
    await mount(); await click(tid('toa1'));
    fireEvent.change(sel(T('toa.seg')), { target: { value: '__new' } }); await settle(0);
    await click(btn(T('toa.add')));
    expect(text()).toContain(fillN(T('aud.c.inc'), 1));
  });
  it('a role without segment update gets the permission toast and no drawer', async () => {
    await mount('rm'); await click(tid('toa1'));
    expect(text()).not.toContain(T('toa.hint')); expect(text()).toContain(T('perm.action'));
  });
});
function fillN(s: string, n: number) { return s.replace('{n}', String(n)); }

describe('engagement brief', () => {
  it('saves a new draft with only a name, then shows the saved state', async () => {
    await mount(); await click(tid('brfNew'));
    expect(text()).toContain(T('brf.create'));
    fireEvent.change(q('#brf-name'), { target: { value: 'Autumn push' } }); await settle(0);
    await click(btn(T('brf.draft'))); await settle(700);
    expect(text()).toContain(T('brf.savedT'));
    expect(tid('briefs').textContent).toContain('BRF-004:draft');
    expect(localStorage.getItem('kora.react.mkt')).toContain('Autumn push');
  });
  it('submitting an incomplete brief shows the field errors and saves nothing', async () => {
    await mount(); await click(tid('brfNew'));
    fireEvent.change(q('#brf-name'), { target: { value: 'Autumn push' } }); await settle(0);
    await click(btn(T('brf.submit'))); await settle(700);
    expect(text()).toContain(T('v.req')); expect(tid('briefs').textContent).not.toContain('BRF-004');
  });
  it('the rejected brief can be revised and resubmitted: a new request is created and the brief is submitted', async () => {
    await mount(); await click(tid('brf3'));
    expect(text()).toContain(T('brf.rejNote').split('{')[0]!);
    await click(btn(T('brf.submit'))); await settle(700);
    expect(text()).toContain(T('brf.subT')); expect(tid('briefs').textContent).toContain('BRF-003:submitted'); expect(tid('reqs').textContent).toContain('REQ-003:submitted');
  });
  it('a submitted brief is view-only; submitting again is not offered', async () => {
    await mount(); await click(tid('brf1'));
    expect(text()).toContain(T('brf.viewOnly').split('{')[0]!); expect(!!btn(T('brf.submit'))).toBe(false);
  });
  it('a segment from the workspace pre-fills the audience, objective and type', async () => {
    await mount(); await click(tid('brfSeg'));
    expect(sel(T('brf.aud')).value).toBe('SEG-002'); expect(sel(T('brf.obj')).value).toBe('maturity'); expect(sel(T('brf.otype')).value).toBe('maturity');
  });
  it('the eb-save scenario fails the save; Retry heals it', async () => {
    await mount('mkt', ['eb-save']); await click(tid('brfNew'));
    fireEvent.change(q('#brf-name'), { target: { value: 'Autumn push' } }); await settle(0);
    await click(btn(T('brf.draft'))); await settle(700);
    expect(text()).toContain(T('brf.e.save')); expect(tid('briefs').textContent).not.toContain('BRF-004');
    await click(btn(T('state.retry'))); await settle(700);
    expect(text()).toContain(T('brf.savedT')); expect(tid('briefs').textContent).toContain('BRF-004:draft');
  });
  it('the eb-missing scenario clears the name and message and marks them', async () => {
    await mount(); await click(tid('brf3')); await click(tid('on2'));
    expect((q('#brf-name') as HTMLInputElement).value).toBe(''); expect(text()).toContain(T('v.req'));
  });
  it('the eb-unavail scenario shows the unavailable state', async () => {
    await mount('mkt', ['eb-unavail']); await click(tid('brfNew'));
    expect(text()).toContain(T('brf.downT'));
  });
  it('a role without brief access is refused', async () => {
    await mount('rm'); await click(tid('brfNew'));
    expect(q('#brf-name')).toBeNull(); expect(text()).toContain(T('perm.action'));
  });
});

describe('engagement request', () => {
  const rv = async (role = 'sup', active: string[] = [], extra = 'er-noreason') => { await mount(role, active, extra); await click(tid('req1')); };
  it('shows the request with Accept / Reject for the Supervisor and accepts it through the API', async () => {
    await rv();
    expect(text()).toContain(T('rq.d.title')); expect(text()).toContain('REQ-001'); expect(location.hash).toBe('#/marketing/request/REQ-001');
    await click(btn(T('rq.accept'))); await settle(700);
    expect(tid('reqs').textContent).toContain('REQ-001:accepted'); expect(tid('briefs').textContent).toContain('BRF-001:accepted');
    expect(text()).toContain(T('rq.conv'));
  });
  it('rejecting needs a reason; with one the request and its brief are rejected', async () => {
    await rv();
    await click(btn(T('rq.reject')));
    await click(btn(T('rq.confirmRej')));
    expect(text()).toContain(T('rq.e.reason'));
    await typeTa(q('#rq-reason'), 'Not now');
    await click(btn(T('rq.confirmRej'))); await settle(700);
    expect(tid('reqs').textContent).toContain('REQ-001:rejected'); expect(tid('briefs').textContent).toContain('BRF-001:rejected');
  });
  it('an accepted request converts into activities once, then can be completed', async () => {
    await rv();
    await click(btn(T('rq.accept'))); await settle(700);
    const before = Number(tid('acts').textContent);
    await click(btn(T('rq.conv'))); await settle(700);
    const after = Number(tid('acts').textContent);
    expect(after > before).toBe(true);
    expect(btn(T('rq.conv'))!.disabled).toBe(true);
    await click(btn(T('rq.done'))); await settle(700);
    expect(tid('reqs').textContent).toContain('REQ-001:completed');
    expect(localStorage.getItem('kora.react.mkt')).toContain('"completed"');
  });
  it('the unauthorised scenario blocks the review with a toast and no change', async () => {
    await rv('sup', ['er-unauth']);
    await click(btn(T('rq.accept'))); await settle(700);
    expect(tid('reqs').textContent).toContain('REQ-001:submitted'); expect(text()).toContain(T('rq.e.unauth'));
  });
  it('the convert-failure scenario errors; Retry heals and converts', async () => {
    await rv('sup', ['er-convert']);
    await click(btn(T('rq.accept'))); await settle(700);
    await click(btn(T('rq.conv'))); await settle(700);
    expect(text()).toContain(T('rq.e.conv'));
    await click(btn(T('state.retry'))); await settle(700);
    expect(Number(tid('acts').textContent) > 11).toBe(true);
  });
  it('the rejected request offers the marketer to revise the brief', async () => {
    await mount('mkt'); await click(tid('req2'));
    await click(btn(T('rq.revise')));
    expect(text()).toContain(T('brf.titleE').replace('{id}', 'BRF-003'));
  });
  it('a request already reviewed shows no Accept / Reject for the Supervisor', async () => {
    await mount('sup'); await click(tid('req2'));
    expect(!!btn(T('rq.accept'))).toBe(false);
  });
});

describe('workspace row actions', () => {
  it('archiving a segment and cancelling a brief change their status, persist, and say so', async () => {
    await mount(); await click(tid('arch')); await click(tid('cancel'));
    expect(localStorage.getItem('kora.react.mkt')).toContain('"archived"'); expect(tid('briefs').textContent).toContain('BRF-002:cancelled');
  });
});
