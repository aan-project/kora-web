// Sorting of a table by its headers (DS 2.81, rule TB-25): one click sorts up, a second click sorts down, a third click puts the rows back in their own order. The header of a sortable column is a `th`
// that says `aria-sort` and answers Enter and Space; the arrow is the one of the table library (`.dt-column-order`). Rows that compare equal keep their order. Numbers sort as numbers, text with the
// collator of the language (digits inside a text count as numbers: "R2" before "R10"). A hook, not a component: the page keeps its own table.
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';

export type SortKeys<R> = Readonly<Record<string, (r: R) => string | number>>;
interface Ord { k: string; dir: 1 | -1 }

export function sortRows<R>(rows: readonly R[], key: ((r: R) => string | number) | undefined, dir: 1 | -1, lang: string): R[] {
  if (!key) return [...rows];
  const col = new Intl.Collator(lang, { numeric: true, sensitivity: 'base' });
  return rows.map((r, i) => [r, i] as const).sort(([a, i], [b, j]) => { const x = key(a), y = key(b), d = typeof x === 'number' && typeof y === 'number' ? x - y : col.compare(String(x), String(y)); return d ? d * dir : i - j; }).map(([r]) => r);
}

/** `rows` sorted by the column the person chose, and `head(k, label, cls)` that makes the `th` of a column with a sort key (a column without a key gets a plain `th`). `onSort` runs when the order changes (a page goes back to the first). */
export function useTableSort<R>(rows: readonly R[], keys: SortKeys<R>, onSort?: () => void) {
  const { prefs } = usePrefs(), [ord, setOrd] = useState<Ord | null>(null);
  const sorted = useMemo(() => (ord && keys[ord.k] ? sortRows(rows, keys[ord.k], ord.dir, prefs.lang) : (rows as R[])), [rows, ord, keys, prefs.lang]);
  const order = (k: string) => { setOrd((o) => (!o || o.k !== k ? { k, dir: 1 } : o.dir === 1 ? { k, dir: -1 } : null)); onSort?.(); };
  const head = (k: string, label: ReactNode, cls = '', style?: CSSProperties): ReactNode => {
    if (!keys[k]) return <th key={k} className={cls || undefined} style={style}>{label}</th>;
    const on = ord?.k === k, dir = on ? (ord!.dir === 1 ? 'asc' : 'desc') : null;
    return (
      <th key={k} className={`${cls} dt-orderable-asc dt-orderable-desc${dir ? ' dt-ordering-' + dir : ''}`.trim()} style={style} tabIndex={0} aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'}
        onClick={() => order(k)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); order(k); } }}>
        <span className="dt-column-title">{label}</span><span className="dt-column-order" aria-hidden="true" />
      </th>);
  };
  return { rows: sorted, head, ord };
}
