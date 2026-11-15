// DS 2.81 (rule FP-02): a date is a DateField and a time is a Select. A test sets them through the hidden ISO input of the DateField (`name="<id>-iso"`) and, for a date with a time, the select of the time (`<id>` with `-dt` read as `-tm`).
import { fireEvent } from '@testing-library/react';

/** Sets the date field `id` (and its time field when `v` has a time: `YYYY-MM-DDTHH:mm`). */
export function setDt(root: ParentNode, id: string, v: string): void {
  const [d, tm] = v.split('T') as [string, string | undefined];   // a field with a time is `<x>-dt` and its time is `<x>-tm`
  fireEvent.change(root.querySelector(`input.dt-n[name="${id}-iso"]`)!, { target: { value: d } });
  if (tm && /-dt$/.test(id)) fireEvent.change(root.querySelector(`#${id.replace(/-dt$/, '-tm')}`)!, { target: { value: tm } });
}
/** The value of a date field with its time: `YYYY-MM-DDTHH:mm` (or the date alone when the field has no time). */
export function getDt(root: ParentNode, id: string): string {
  const d = (root.querySelector(`input.dt-n[name="${id}-iso"]`) as HTMLInputElement).value, tm = /-dt$/.test(id) ? root.querySelector<HTMLSelectElement>(`#${id.replace(/-dt$/, '-tm')}`) : null;
  return tm && d ? `${d}T${tm.value}` : d;
}
