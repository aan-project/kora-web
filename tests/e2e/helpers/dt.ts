// DS 2.81 (rule FP-02): a date is a DateField and a time is a Select. A browser test sets them through the hidden ISO input of the DateField and the hidden select of the time (as the Select tests do).
import type { Page } from '@playwright/test';

/** Sets the date field `id` and, when `v` is `YYYY-MM-DDTHH:mm` and the field is `<x>-dt`, its time field `<x>-tm`. */
export async function setDt(page: Page, id: string, v: string): Promise<void> {
  const [d, tm] = v.split('T') as [string, string | undefined];
  await page.locator(`input.dt-n[name="${id}-iso"]`).fill(d);
  if (tm && /-dt$/.test(id)) await page.locator(`#${id.replace(/-dt$/, '-tm')} ~ select.sl-n`).selectOption(tm);
}
/** The value of the date field `id` with its time: `YYYY-MM-DDTHH:mm` (or the date alone). */
export async function getDt(page: Page, id: string): Promise<string> {
  const d = await page.locator(`input.dt-n[name="${id}-iso"]`).inputValue();
  return /-dt$/.test(id) && d ? `${d}T${await page.locator(`#${id.replace(/-dt$/, '-tm')} ~ select.sl-n`).inputValue()}` : d;
}
