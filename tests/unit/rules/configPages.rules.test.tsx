// Rule guards DK-34 to DK-36 (owner decision 2026-12-14): the configuration pages with their notes on the right, the changes bar of Recommendation scoring and the stars.
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../../src/app/providers/ToastProvider';
import { RulesCfgPage } from '../../../src/features/admin/RulesCfgPage';
import { LogPolicyView, type RulesCfgRoute } from '../../../src/features/admin/RulesCfgView';
import { LogProvider } from '../../../src/features/log/LogProvider';
import { Stars } from '../../../src/features/rx/RxParts';
import { translate } from '../../../src/i18n';
import { ScenarioProvider } from '../../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
function Host({ children }: { children: ReactNode }) {
  return <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><LogProvider>{children}</LogProvider></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
}
beforeEach(() => {
  vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear();
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'x@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });
const settle = async () => { await act(async () => { vi.advanceTimersByTime(0); }); };
const mount = async (route: RulesCfgRoute) => { render(<Host><RulesCfgPage route={route} /></Host>); await settle(); };
const q = (s: string) => document.querySelector(s) as HTMLElement;
const btn = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => (b.textContent || '').trim() === label);
const field = async (k: string, v: string) => { fireEvent.change(q(`[data-rxw="${k}"]`), { target: { value: v } }); await settle(); };
const heads = (s: string) => [...document.querySelectorAll(s + ' .ch h2')].map((h) => h.textContent);

describe('[DK-34] the configuration pages keep their notes in cards on the right', () => {
  it('[DK-34] Recommendation scoring: weights and mandatory rules on the left, how it works and the stars on the right', async () => {
    await mount('scoring');
    expect(q('.od.od-r.od-sl')).not.toBeNull();
    expect(heads('.od .c3m')).toEqual([T('rl.w.title'), T('rl.mand')]);
    expect(heads('.od .odside')).toEqual([T('rs.how'), T('rs.stars')]);
  });
  it('[DK-34] Activity log policy: two columns, no jump rail; the notes on the right are helper text, not Alerts (CD-31 exception)', () => {
    render(<PrefsProvider><LogPolicyView /></PrefsProvider>);
    expect(q('.anv')).toBeNull(); expect(q('.od.od-r.od-sl')).not.toBeNull();
    expect(heads('.od .c3m')).toEqual([T('lg.p.what'), T('lg.p.who')]);
    expect(heads('.od .odside')).toEqual([T('lg.p.fieldsT'), T('lg.p.where')]);
    expect(q('.od .al')).toBeNull();
    expect(q('.od .odside p .fw6')!.textContent).toBe(T('lg.p.fieldsQ'));
    expect(q('.od .odside p .mut')!.textContent).toBe(T('lg.p.fields'));
  });
});

describe('[DK-35] the changes bar of Recommendation scoring', () => {
  it('[DK-35] no save button until a weight differs; a changed row is marked; Reset discards', async () => {
    await mount('scoring');
    expect(btn(T('rl.w.save'))).toBeUndefined(); expect(q('.odbar')).toBeNull();
    await field('needs', '40');
    expect(q('.odbar')).not.toBeNull(); expect(btn(T('rl.w.save'))).toBeDefined();
    expect(q('.odbar').textContent).toContain(T('fz.oneRow'));
    expect(q('.od .c3m tbody tr').textContent).toContain(T('fz.changed'));
    fireEvent.click(btn(T('fz.reset'))!); await settle();
    expect((q('[data-rxw="needs"]') as HTMLInputElement).value).toBe('30'); expect(q('.odbar')).toBeNull();
    expect(localStorage.getItem('kora.react.rxw')).toBeNull();
  });
});

describe('[DK-36] the stars', () => {
  it('[DK-36] an empty star is the hollow glyph, a filled one is not', () => {
    render(<PrefsProvider><Stars n={3} /></PrefsProvider>);
    expect([...document.querySelectorAll('.stars .ic')].map((e) => e.textContent)).toEqual(['star', 'star', 'star', 'star_border', 'star_border']);
  });
  it('[DK-36] the card of the stars lists the score range of each number of stars', async () => {
    await mount('scoring');
    const rows = [...document.querySelectorAll('.od .odside .card:nth-child(2) .stars')].map((s) => s.querySelectorAll('.material-icons-outlined').length);
    expect(rows).toEqual([0, 1, 2, 3, 4]);
    for (const r of ['85 – 100', '70 – 84', '55 – 69', '40 – 54', '0 – 39']) expect(q('.od .odside').textContent).toContain(r);
  });
});
