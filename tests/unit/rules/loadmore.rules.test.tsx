// [LS-02] The long lists of a detail page (History, Engagement, Activities) show 5 rows (DT-24, owner decision 2026-11-26; 10 before); at the end of the list a loading state shows and the next 5 come by themselves.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { useLoadMore } from '../../../src/features/shared/useLoadMore';

let cb: ((es: { isIntersecting: boolean }[]) => void) | null = null;
class IO { constructor(c: typeof cb) { cb = c; } observe() {} disconnect() {} unobserve() {} }
const rows = Array.from({ length: 25 }, (_, i) => i);
function List() { const { shown, tail } = useLoadMore(rows); return <PrefsProvider><ul>{shown.map((r) => <li key={r}>{r}</li>)}</ul>{tail}</PrefsProvider>; }
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('IntersectionObserver', IO); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); cb = null; });

describe('load more on scroll', () => {
  it('[LS-02] shows 5 rows, then a loading state, then 5 more, until the end; no tail at the end', async () => {
    const { container } = render(<List />), li = () => container.querySelectorAll('li').length;
    expect(li()).toBe(5); expect(container.querySelector('[role="status"]')).toBeNull();
    act(() => { cb!([{ isIntersecting: true }]); }); expect(container.querySelector('[role="status"]')).not.toBeNull(); expect(li()).toBe(5);
    await act(async () => { vi.advanceTimersByTime(600); }); expect(li()).toBe(10); expect(container.querySelector('[role="status"]')).toBeNull();
    for (const n of [15, 20, 25]) { act(() => { cb!([{ isIntersecting: true }]); }); await act(async () => { vi.advanceTimersByTime(600); }); expect(li()).toBe(n); }
    expect(container.querySelector('[data-testid="load-more"]')).toBeNull();
  });
  it('[LS-02] without IntersectionObserver every row shows', () => {
    vi.unstubAllGlobals(); delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
    const { container } = render(<List />); expect(container.querySelectorAll('li').length).toBe(25);
  });
  it('[LS-02] the History tab and the Engagement timeline use it', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('src/features/log/LogList.tsx', 'utf8')).toContain('useLoadMore(entries)'); expect(readFileSync('src/features/customers/Cust360Tabs.tsx', 'utf8')).toContain('useLoadMore(all)');
  });
});
