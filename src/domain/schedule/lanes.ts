// Side-by-side lanes of the schedule blocks (rules SM-03, SM-06). Pure.
export interface Span { id: string; start: number; end: number }
export const HOUR = 48;   // px of one hour: 12px per step of 15 minutes (grid 4px)

/** Side-by-side lanes: blocks that overlap (also through a chain) share the width of their cluster. */
export function lanes(blocks: readonly Span[]): Map<string, { lane: number; n: number }> {
  const out = new Map<string, { lane: number; n: number }>(), sorted = [...blocks].sort((a, b) => a.start - b.start || a.end - b.end);
  let cluster: Span[] = [], end = -1;
  const flush = () => {
    const ends: number[] = [], pos = new Map<string, number>();
    for (const b of cluster) { let l = ends.findIndex((e) => e <= b.start); if (l < 0) { l = ends.length; ends.push(0); } ends[l] = b.end; pos.set(b.id, l); }
    for (const b of cluster) out.set(b.id, { lane: pos.get(b.id)!, n: ends.length });
    cluster = [];
  };
  for (const b of sorted) { if (cluster.length && b.start >= end) { flush(); end = -1; } cluster.push(b); end = Math.max(end, b.end); }
  if (cluster.length) flush();
  return out;
}
