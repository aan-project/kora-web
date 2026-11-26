// Long lists of a detail page (the History tab, the Engagement timeline; rule LS-02): the first 5 rows show; when the person scrolls to the end of the list a loading state shows and the next 5 come by themselves, and so on.
// A hook, not a component: the list renders `shown` and puts `tail` right under it. Without IntersectionObserver (a test, an old browser) every row shows, as before.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LoadingState } from '../../design-system/components/States';

export const LOAD_STEP = 5;   // DT-24 (owner decision 2026-11-26): 5 rows at first and 5 more each time; it was 10
const LOAD_MS = 500;   // the loading state is seen for a moment: the data is already here, this is the pace of the demo

export function useLoadMore<T>(items: readonly T[]): { shown: readonly T[]; tail: ReactNode } {
  const [n, setN] = useState(LOAD_STEP), [busy, setBusy] = useState(false), end = useRef<HTMLDivElement>(null);
  const io = typeof IntersectionObserver !== 'undefined', more = io && n < items.length;
  useEffect(() => {
    const el = end.current; if (!more || busy || !el) return undefined;
    const ob = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setBusy(true); }, { rootMargin: '0px 0px 80px 0px' });
    ob.observe(el); return () => ob.disconnect();
  }, [more, busy, n]);
  useEffect(() => {
    if (!busy) return undefined;
    const id = setTimeout(() => { setN((x) => x + LOAD_STEP); setBusy(false); }, LOAD_MS);
    return () => clearTimeout(id);
  }, [busy]);
  return { shown: io ? items.slice(0, n) : items, tail: more ? <div ref={end} data-testid="load-more" aria-live="polite">{busy ? <LoadingState size="sm" /> : null}</div> : null };
}
