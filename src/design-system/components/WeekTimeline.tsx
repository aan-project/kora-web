// WeekTimeline (DS 2.172, rule SM-06, owner permission 2026-11-24): the week of one RM as seven day columns on one time axis, the second stage of the schedule view (DayTimeline is the first).
// Same blocks and tones as DayTimeline; a block shorter than 45 minutes shows its title only (the time is in its tooltip); blocks that overlap in a day are drawn side by side. Pure display: the page decides the days, the blocks and their tone.
import { dots } from './DotText';
import type { CSSProperties } from 'react';
import { fromMin } from '../../domain/schedule/schedule';
import { HOUR, lanes } from '../../domain/schedule/lanes';
import type { TimelineBlock } from './DayTimeline';

export interface WeekBlock extends TimelineBlock { /** the date (YYYY-MM-DD) of the day column */ date: string; /** a block with an href is a link */ href?: string }
export interface WeekDay { date: string; label: string; today?: boolean }
export interface WeekTimelineProps { days: readonly WeekDay[]; blocks: readonly WeekBlock[]; /** first and last visible minute (default 07:00 to 19:00); the axis grows to show every block */ from?: number; to?: number; label: string }

export function WeekTimeline({ days, blocks, from = 7 * 60, to = 19 * 60, label }: WeekTimelineProps) {
  const lo = Math.floor(Math.min(from, ...blocks.map((b) => b.start)) / 60) * 60, hi = Math.ceil(Math.max(to, ...blocks.map((b) => b.end)) / 60) * 60;
  const hours = Array.from({ length: (hi - lo) / 60 }, (_, i) => lo + i * 60), px = (m: number) => ((m - lo) / 60) * HOUR, h = ((hi - lo) / 60) * HOUR;
  return (
    <div className="wtl" role="group" aria-label={label} style={{ '--wn': days.length } as CSSProperties}>
      <div className="wtl-sc">
        <div className="wtl-hd"><span className="wtl-ax" />{days.map((d) => <span key={d.date} className={`wtl-dh${d.today ? ' on' : ''}`}>{d.label}</span>)}</div>
        <div className="wtl-bd">
          <div className="wtl-ax" style={{ height: h }}>{hours.map((x) => <span key={x} style={{ top: px(x) }}>{fromMin(x)}</span>)}</div>
          {days.map((d) => {
            const col = blocks.filter((b) => b.date === d.date), ln = lanes(col);
            return (
              <div key={d.date} className={`wtl-c${d.today ? ' on' : ''}`} style={{ height: h }} data-date={d.date}>
                {hours.map((x) => <div key={x} className="wtl-l" style={{ top: px(x) }} aria-hidden="true" />)}
                {col.map((b) => {
                  const l = ln.get(b.id) ?? { lane: 0, n: 1 }, w = 100 / l.n, tm = fromMin(b.start) + '–' + fromMin(b.end), cls = `wtl-b dtl-${b.tone}`;
                  const st = { top: px(b.start), height: Math.max(px(b.end) - px(b.start), 20), left: `${l.lane * w}%`, width: `${w}%` };
                  const inner = <><span className="fw6">{dots(b.title)}</span>{b.end - b.start >= 45 ? <span className="dtl-t">{tm}</span> : null}</>;
                  return b.href ? <a key={b.id} className={cls} href={b.href} title={b.title + ' · ' + tm} style={st}>{inner}</a> : <div key={b.id} className={cls} title={b.title + ' · ' + tm} style={st}>{inner}</div>;
                })}
              </div>);
          })}
        </div>
      </div>
    </div>);
}
