// Demo data for the adapter demo page (a developer tool, not part of the product: English only, not in the prototype).
import type { SortDir } from '../../design-system/adapters/dtTypes.ts';

export interface DemoRow { id: string; name: string; segment: string; value: number }
const SEG = ['Priority', 'Mass', 'Affluent', 'Business'];
const NAMES = ['Ayu', 'Bima', 'Citra', 'Dewi', 'Eka', 'Fajar', 'Gita', 'Hadi', 'Indra', 'Joko'];

/**
 * 40 deterministic rows. Names and values are UNIQUE on purpose: the first Mac run showed that DataTables 2.1.8 breaks ties in the
 * sort direction (a descending sort reverses tied rows), which the app's own stable sort does not do. Only `segment` has ties, and no
 * test asserts the order inside a tie.
 */
export const ROWS: DemoRow[] = Array.from({ length: 40 }, (_, i) => ({
  id: 'd' + String(i + 1).padStart(2, '0'),
  name: NAMES[(i * 7) % 10] + ' ' + String.fromCharCode(65 + (i % 13)),
  segment: SEG[(i * 3) % 4],
  value: ((i * 37) % 41) * 10 + 10,
}));

export const KEYS = ['name', 'segment', 'value'] as const;
export type DemoKey = (typeof KEYS)[number];

const cmp = (a: DemoRow, b: DemoRow, k: DemoKey): number => {
  if (k === 'value') return a.value - b.value;
  const x = a[k].toLowerCase(), y = b[k].toLowerCase();
  return x < y ? -1 : x > y ? 1 : 0;
};

/** Stable sort: ties keep the base order, in both directions (DataTables does NOT: see ROWS). */
export const sortRows = (rows: readonly DemoRow[], key: DemoKey, dir: SortDir): DemoRow[] =>
  rows.map((r, i) => [r, i] as const).sort((p, q) => (dir === 'asc' ? cmp(p[0], q[0], key) : -cmp(p[0], q[0], key)) || p[1] - q[1]).map((p) => p[0]);

export const DIST = [[12, 7, 5, 9], [4, 15, 11, 3]] as const;
export const DIST_LABELS = SEG;
export const TREND = [[3, 5, 4, 8, 6, 9, 7, 10], [9, 4, 6, 2, 8, 3, 7, 5]] as const;
