// Rule guard LS-01 (owner 2026-11-18): a list page remembers its tab, filters and page while the person opens a detail and comes back.
import { readFileSync } from 'node:fs';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ListMemoryProvider, useRemembered, useRememberedValue } from '../../../src/lib/listMemory';

afterEach(cleanup);
let set: ((f: (s: { cat: string; page: number }) => { cat: string; page: number }) => void) | null = null;
function List() { const [s, setS] = useRemembered('products', () => ({ cat: 'mf', page: 1 })); set = setS; return <p data-testid="s">{s.cat}:{s.page}</p>; }
function Tab() { const [v, setV] = useRememberedValue('t', 'lib'); return <button type="button" onClick={() => setV('mon')}>{v}</button>; }

describe('A list page remembers what was set (LS-01)', () => {
  it('[LS-01] the state of a list page survives its unmount (open a detail, Back), also a plain tab value', () => {
    const tree = (show: boolean) => <ListMemoryProvider>{show ? <><List /><Tab /></> : <p>detail</p>}</ListMemoryProvider>;
    const r = render(tree(true)); expect(r.getByTestId('s').textContent).toBe('mf:1');
    act(() => set!((s) => ({ ...s, cat: 'stock', page: 3 }))); act(() => { r.getByRole('button').click(); });
    r.rerender(tree(false)); expect(r.container.textContent).toBe('detail');   // the detail: the list is unmounted
    r.rerender(tree(true)); expect(r.getByTestId('s').textContent).toBe('stock:3'); expect(r.getByRole('button').textContent).toBe('mon');   // Back: the same tab and page
  });
  it('[LS-01] without the provider it is a plain state; the pages of the app use it', () => {
    const r = render(<List />); act(() => set!((s) => ({ ...s, cat: 'bond' }))); r.unmount(); const q = render(<List />); expect(q.getByTestId('s').textContent).toBe('mf:1');
    for (const f of ['products/ProductsPage', 'customers/CustListPage', 'opportunities/OppListPage', 'activities/ActListPage', 'admin/UsersPage', 'rules/RulesListPage', 'marketing/MarketingPage', 'analytics/AnalyticsPage', 'issues/IssuesPage', 'log/MyLogPage', 'log/AuditPage', 'integration/ExecRouting']) expect(readFileSync(`src/features/${f}.tsx`, 'utf8'), f).toMatch(/useRemembered/);
    expect(readFileSync('src/app/App.tsx', 'utf8')).toContain('<ListMemoryProvider>');
  });
});
