// The Row summary of a list page (rules RSM-01 to RSM-04, owner decision 2026-12-16): a hook, not a component. The page calls it once, puts `tb` on its toolbar, `tr(id)` on each row
// and draws `RowSummaryLayout` / `RowSummaryPanel` (design-system/components/RowSummary.tsx). Off (the preference), `rs` is false and nothing changes. On, a click on a row (not on a control in it)
// or Enter on a focused row picks it; the page closes the panel when the picked row has left the list (`pickOf`).
import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useToolbarMore } from './useToolbarMore';

/** `toolbar`: the `useToolbarMore()` of the page when it has its own (a table that already calls it); else the hook makes one. */
export function useRowSummary(enabled: boolean = true, toolbar?: ReturnType<typeof useToolbarMore>) {
  const { prefs } = usePrefs(), own = useToolbarMore(), mo = toolbar ?? own, [pick, setPick] = useState<string | null>(null);
  const rs = enabled && prefs.rowSummary === 'panel', cmp = rs || mo.narrow;   // RSM-03, DT-23: the compact toolbar
  /** the picked row of `rows`, or none when it has left the list (RSM-02) */
  const pickOf = <T extends { id: string }>(rows: readonly T[]): T | undefined => (rs ? rows.find((r) => r.id === pick) : undefined);
  /** the props of a `<tr>`: nothing when the Row summary is off */
  const tr = (id: string) => (rs ? {
    className: pick === id ? 'rs-on' : undefined, tabIndex: 0, 'aria-current': pick === id ? true as const : undefined,
    onClick: (e: MouseEvent<HTMLTableRowElement>) => { if (!(e.target as HTMLElement).closest('input,button,a,label,[role="button"]')) setPick(id); },
    onKeyDown: (e: KeyboardEvent<HTMLTableRowElement>) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); setPick(id); } },
  } : {});
  /** the props of the toolbar `<div className="tb">` */
  const tb = { ref: mo.ref, 'data-cmp': cmp ? '' : undefined };
  return { rs, cmp, mo, pick, setPick, pickOf, tr, tb, close: () => setPick(null) };
}
