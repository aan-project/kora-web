// Kanban | Table switch in the page head: default Kanban, switching, and the per-user memory (docs/design-system/kanban-spec.md section 5).
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider } from '../../src/app/providers/AppDataProvider';
import { PrefsProvider } from '../../src/app/providers/PrefsProvider';
import { SessionProvider } from '../../src/app/providers/SessionProvider';
import { ToastProvider } from '../../src/app/providers/ToastProvider';
import { loadOppView, saveOppView } from '../../src/domain/opportunities';
import { OppListRoute } from '../../src/features/opportunities/OppListRoute';
import { translate } from '../../src/i18n';
import { ScenarioProvider } from '../../src/scenarios/ScenarioProvider';

const T = (k: string) => translate('en', k);
const App = () => <PrefsProvider><SessionProvider><ScenarioProvider><AppDataProvider><ToastProvider><OppListRoute dtLib={null} /></ToastProvider></AppDataProvider></ScenarioProvider></SessionProvider></PrefsProvider>;
const signIn = (name: string, role = 'rm') => {
  sessionStorage.setItem('kora.react.sess', JSON.stringify({ name, role: 'x', email: 'x@kora-demo.id' }));
  sessionStorage.setItem('kora.react.role', JSON.stringify(role));
};
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
const settle = async (ms = 700) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
const opt = (c: HTMLElement, label: string) => Array.from(c.querySelectorAll<HTMLButtonElement>('#oppview [role="radio"]')).find((b) => (b.textContent ?? '').endsWith(label))!;

describe('view toggle', () => {
  it('Kanban is first and the default; Table switches and back', async () => {
    signIn('Andi Wijaya'); const { container } = render(<App />); await settle();
    const radios = Array.from(container.querySelectorAll('#oppview [role="radio"]'));
    expect(radios.map((r) => r.textContent)).toEqual(['view_kanban' + T('view.kanban'), 'table_rows' + T('view.table')]);
    expect(radios.map((r) => r.querySelector('.ic')!.textContent)).toEqual(['view_kanban', 'table_rows']);
    expect(radios[0]!.getAttribute('aria-checked')).toBe('true');
    expect(container.querySelector('.ph #oppview')).toBeTruthy(); // in the page head, beside the title
    expect(container.querySelector('.kb')).toBeTruthy(); expect(container.querySelector('#otbl')).toBeNull();
    fireEvent.click(opt(container, T('view.table'))); await settle(0);
    expect(container.querySelector('#otbl')).toBeTruthy(); expect(container.querySelector('.kb')).toBeNull();
    fireEvent.click(opt(container, T('view.kanban'))); await settle(0);
    expect(container.querySelector('.kb')).toBeTruthy();
  });
  it('the choice is remembered, separately for each user', async () => {
    signIn('Andi Wijaya'); let r = render(<App />); await settle();
    fireEvent.click(opt(r.container, T('view.table'))); await settle(0);
    expect(loadOppView('Andi Wijaya')).toBe('table'); expect(loadOppView('Yohanes Setiawan')).toBe('kanban');
    cleanup(); r = render(<App />); await settle();
    expect(r.container.querySelector('#otbl')).toBeTruthy(); // same user, reloaded
    cleanup(); signIn('Yohanes Setiawan', 'sup'); r = render(<App />); await settle();
    expect(r.container.querySelector('.kb')).toBeTruthy(); // another user keeps the default
  });
  it('stored keys live under the kora.react. namespace and never touch prototype keys', () => {
    saveOppView('Andi Wijaya', 'table');
    const keys = Object.keys(localStorage);
    expect(keys).toEqual(['kora.react.oppview.andi-wijaya']);
    expect(loadOppView(null)).toBe('kanban');
  });
});
