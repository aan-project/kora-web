// DayTimeline (DS 2.171, rules SM-03, owner permission 2026-11-24): one day as a vertical time axis with the activities as blocks, so the user sees what is free before choosing a time.
// Blocks that overlap are drawn side by side (never on top of each other). Pure display: the page decides the blocks and their tone (busy = of the RM, customer = of the same customer, new = the one being planned, conflict = a block that overlaps the new one).
import { fromMin } from '../../domain/schedule/schedule';

export interface TimelineBlock { id: string; /** minutes from midnight */ start: number; end: number; title: string; tone: 'busy' | 'customer' | 'new' | 'conflict' }
export interface DayTimelineProps { blocks: readonly TimelineBlock[]; /** first and last visible minute (default 07:00 to 19:00); the axis grows to show every block */ from?: number; to?: number; label: string }
const HOUR = 48;   // px of one hour: 12px per step of 15 minutes (grid 4px)

/** Side-by-side lanes: blocks that overlap (also through a chain) share the width of their cluster. */
function lanes(blocks: readonly TimelineBlock[]): Map<string, { lane: number; n: number }> {
  const out = new Map<string, { lane: number; n: number }>(), sorted = [...blocks].sort((a, b) => a.start - b.start || a.end - b.end);
  let cluster: TimelineBlock[] = [], end = -1;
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

export function DayTimeline({ blocks, from = 7 * 60, to = 19 * 60, label }: DayTimelineProps) {
  const lo = Math.floor(Math.min(from, ...blocks.map((b) => b.start)) / 60) * 60, hi = Math.ceil(Math.max(to, ...blocks.map((b) => b.end)) / 60) * 60;
  const hours = Array.from({ length: (hi - lo) / 60 }, (_, i) => lo + i * 60), ln = lanes(blocks), px = (m: number) => ((m - lo) / 60) * HOUR;
  return (
    <div className="dtl" role="group" aria-label={label}>
      <div className="dtl-g" style={{ height: ((hi - lo) / 60) * HOUR }}>
        {hours.map((h) => <div key={h} className="dtl-h" style={{ top: px(h) }} aria-hidden="true"><span>{fromMin(h)}</span></div>)}
        {blocks.map((b) => {
          const l = ln.get(b.id) ?? { lane: 0, n: 1 }, w = 100 / l.n, tm = fromMin(b.start) + '–' + fromMin(b.end);
          return <div key={b.id} className={`dtl-b dtl-${b.tone}`} title={b.title + ' · ' + tm} style={{ top: px(b.start), height: Math.max(px(b.end) - px(b.start), 20), left: `${l.lane * w}%`, width: `${w}%` }}><span className="fw6">{b.title}</span><span className="dtl-t">{tm}</span></div>;
        })}
      </div>
    </div>);
}
