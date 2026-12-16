// The schedule panel of a drawer that picks a time (rules SM-01 to SM-04, owner decisions 2026-11-24): the Duration field, the day of the RM as a timeline, and the warnings when the slot overlaps an activity
// of the same RM or of the same customer. A warning never blocks the save. Built from design-system parts (Select, DayTimeline, Alert, Button); nothing new in the design system but the timeline.
import { DotText } from '../../design-system/components/DotText';
import { useRef } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { Alert } from '../../design-system/components/Alert';
import { Button } from '../../design-system/components/Button';
import { Select } from '../../design-system/components/Controls';
import { DayTimeline, type TimelineBlock } from '../../design-system/components/DayTimeline';
import type { Activity, Opportunity } from '../../domain/data/types.ts';
import { actSpan, DUR_OPTS, dayBlocks, fromMin, nextFree, overlap, scheduleConflicts, spanOf } from '../../domain/schedule/schedule.ts';
import { aTitle } from '../../domain/home/util.ts';
import { dfmt } from '../../lib/dateFormat';
import { fill } from '../../i18n/fill.ts';

export interface SchedulePanelProps {
  date: string; at: string; dur: number; rm: string; cid?: string; acts: readonly Activity[]; opps: readonly Opportunity[];
  /** the activity being rescheduled: it is not a conflict with itself */ ignoreId?: string;
  /** set: the Duration field is shown and changing it calls this */ onDur?: (n: number) => void; onPick: (at: string) => void;
}
/** SM-02 for the Start field: the label of a start time, with a note when the slot (with this duration) is taken. */
export function startOpts(times: readonly (readonly [string, string])[], p: Pick<SchedulePanelProps, 'date' | 'dur' | 'rm' | 'cid' | 'acts' | 'opps' | 'ignoreId'>, t: (k: string) => string): readonly (readonly [string, string])[] {
  if (!p.date) return times;
  return times.map(([v, l]) => { const c = scheduleConflicts({ date: p.date, at: v, dur: p.dur, rm: p.rm, cid: p.cid, ignoreId: p.ignoreId }, p.acts, p.opps); return c.rm.length ? [v, `${l} · ${t('sm.busy')}`] as const : c.customer.length ? [v, `${l} · ${t('sm.booked')}`] as const : [v, l] as const; });
}
export function SchedulePanel({ date, at, dur, rm, cid, acts, opps, ignoreId, onDur, onPick }: SchedulePanelProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang;
  const first = useRef(`${date}T${at}|${dur}`), acted = first.current !== `${date}T${at}|${dur}`;   // a warning only after the user changed the slot (rule AL-01, never just because the drawer opened)
  if (!date) return null;
  const q = { date, at, dur, rm, cid, ignoreId }, c = scheduleConflicts(q, acts, opps), me = spanOf(at, dur), hit = new Set([...c.rm, ...c.customer].map((a) => a.id));
  const lo = Math.max(0, Math.floor((me.start - 120) / 60) * 60), hi = Math.min(24 * 60, Math.ceil((me.end + 120) / 60) * 60);   // the window: two hours before and after the slot (rule SM-03)
  const blocks: TimelineBlock[] = [...dayBlocks(date, rm, cid, acts, opps, ignoreId).filter((b) => b.end > lo && b.start < hi).map((b) => ({ id: b.id, start: b.start, end: b.end, title: aTitle(acts.find((a) => a.id === b.id) ?? { ch: 'phone', title: '' }, lang), tone: (hit.has(b.id) || overlap(me, b) ? 'conflict' : b.kind === 'customer' ? 'customer' : 'busy') as TimelineBlock['tone'] })), { id: '__new', start: me.start, end: me.end, title: t('sm.new'), tone: 'new' }];
  const line = (as: readonly Activity[]) => as.map((a) => { const sp = actSpan(a); return `${aTitle(a, lang)} (${fromMin(sp.start)}–${fromMin(sp.end)})`; }).join(', ');
  const free = c.rm.length || c.customer.length ? nextFree({ date, dur, rm, cid, ignoreId }, at, acts, opps) : null;
  const use = free ? <Button label={fill(t('sm.use'), { at: free })} type="transparent" intent="neutral" size="sm" onClick={() => onPick(free)} /> : undefined;
  return (
    <div className="sch" data-sm="">
      {onDur ? <Select id="sm-dur" label={t('sm.dur')} opts={DUR_OPTS.map((n) => [String(n), fill(t('sm.min'), { n })] as const)} val={String(dur)} size="md" onChange={(v) => onDur(Number(v))} /> : null}
      <span className="fw6 mut"><DotText>{fill(t('sm.day'), { rm, d: dfmt(date, lang) })}</DotText></span>
      <DayTimeline blocks={blocks} from={lo} to={hi} label={fill(t('sm.day'), { rm, d: dfmt(date, lang) })} />
      {acted && c.rm.length ? <Alert intent="warning" text={fill(t('sm.warn.rm'), { rm, l: line(c.rm) })} extra={use} /> : null}
      {acted && c.customer.length ? <Alert intent="warning" text={fill(t('sm.warn.cu'), { l: line(c.customer) })} extra={c.rm.length ? undefined : use} /> : null}
    </div>);
}
