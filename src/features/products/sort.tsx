// Sorting of the tables of Products & rates (owner revision 2026-11-09, rule TB-18): a click on a header sorts ascending, a second click descending, a third clears the sort.
// The header uses the markup and the classes of the table kit (`dt-orderable-*`, `dt-ordering-*`, `dt-column-header`), so the icon and the cursor are the ones of every sortable table; the sorting itself is done here on the rows.
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';

export interface Sort { k: string; dir: 'asc' | 'desc' }
export const toggleSort = (s: Sort | null, k: string): Sort | null => (!s || s.k !== k ? { k, dir: 'asc' } : s.dir === 'asc' ? { k, dir: 'desc' } : null);
/** A stable sort on the value of a key (numbers as numbers, text with the locale); a missing value goes last. */
export function sortBy<T>(rows: readonly T[], s: Sort | null, get: (r: T, k: string) => string | number | null, lang: string): T[] {
  if (!s) return [...rows];
  const m = s.dir === 'asc' ? 1 : -1, col = new Intl.Collator(lang === 'id' ? 'id-ID' : 'en-GB', { numeric: true, sensitivity: 'base' });
  return rows.map((r, i) => ({ r, i, v: get(r, s.k) })).sort((a, b) => {
    const x = a.v, y = b.v;
    if (x == null && y == null) return a.i - b.i;
    if (x == null) return 1; if (y == null) return -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : col.compare(String(x), String(y));
    return c ? c * m : a.i - b.i;
  }).map((o) => o.r);
}
/** A sortable header cell. `cls` is the class of the cell (`num`, `fl f2`, ...). */
export function sortTh(label: ReactNode, k: string, s: Sort | null, on: (k: string) => void, cls = '', style?: CSSProperties): ReactNode {
  const dir = s && s.k === k ? s.dir : null, key = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on(k); } };
  return (
    <th key={k} className={`${cls} dt-orderable-asc dt-orderable-desc${dir ? ' dt-ordering-' + dir : ''}`.trim()} style={style} tabIndex={0} aria-sort={dir ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'} onClick={() => on(k)} onKeyDown={key}>
      <div className="dt-column-header"><span className="dt-column-title">{label}</span><span className="dt-column-order" aria-hidden="true"></span></div>
    </th>);
}
