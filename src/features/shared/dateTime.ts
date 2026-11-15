// A date and a time in one string `YYYY-MM-DDTHH:mm` (the form of the follow-up of Take Action and of the rescheduled activity) shown as two fields of the design system: a DateField and a Select of the time (DS 2.81, rule FP-02).
// There is no native `datetime-local` input in the product: it opens the browser's own calendar. The time is chosen in steps of 15 minutes.
const pad = (n: number) => String(n).padStart(2, '0');
/** 00:00, 00:15 ... 23:45 as [value, label]. */
export const TIME_OPTS: readonly (readonly [string, string])[] = Array.from({ length: 96 }, (_, i) => { const v = `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`; return [v, v] as const; });
export const DEFAULT_TIME = '09:00';
/** The date and the time of `YYYY-MM-DDTHH:mm`; a time that is not on a step of 15 minutes is rounded down to the step, an empty time is the default. */
export function splitDt(v: string): { d: string; tm: string } {
  const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v || '');
  if (!m) return { d: '', tm: DEFAULT_TIME };
  return { d: m[1]!, tm: m[2] ? `${m[2]}:${pad(Math.floor(Number(m[3]) / 15) * 15)}` : DEFAULT_TIME };
}
/** `YYYY-MM-DDTHH:mm` of a date and a time; without a date there is no value. */
export const joinDt = (d: string, tm: string): string => (d ? `${d}T${tm || DEFAULT_TIME}` : '');
