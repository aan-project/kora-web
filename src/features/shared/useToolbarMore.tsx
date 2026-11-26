// The toolbar of a table is ONE row (rule DT-23, owner decision 2026-11-26): when it is narrower than `limit` px the actions after the search (Advanced filter, Export, Show / hide columns) are ONE "More actions" button that opens the menu of
// the row actions. A hook, not a component: the page puts `ref` on its `.tb`, shows `narrow ? more : the buttons` and renders `menu(...)` once. Without ResizeObserver (a test, an old browser) the buttons stay.
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { ActionMenu, menuTop, type RowMenuPos } from '../opportunities/OppDrawers';

export const TB_MORE_LIMIT = 760;   // the wide column of a detail page is 724px at 1440px (DT-23)

export function useToolbarMore(limit: number = TB_MORE_LIMIT) {
  const ref = useRef<HTMLDivElement>(null), [narrow, setNarrow] = useState(false), [pos, setPos] = useState<RowMenuPos | null>(null);
  useEffect(() => {
    const el = ref.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth > 0 && el.clientWidth < limit)); ro.observe(el); setNarrow(el.clientWidth > 0 && el.clientWidth < limit);
    return () => ro.disconnect();
  }, [limit]);
  const open = (e: MouseEvent<HTMLButtonElement>, n: number) => { if (pos) { setPos(null); return; } setPos({ id: 'tb-more', ...menuTop(e.currentTarget.getBoundingClientRect(), n, window.innerHeight, window.innerWidth) }); };
  /** items: [action, icon]; the label of an action is `tbl.<action>`. */
  const menu = (items: readonly (readonly [string, string])[], onPick: (action: string) => void, perm: (action: string) => boolean = () => true): ReactNode =>
    (pos ? <ActionMenu pos={pos} items={items} perm={perm} onPick={(a) => { setPos(null); onPick(a); }} onClose={() => setPos(null)} /> : null);
  return { ref, narrow, open, menu };
}
