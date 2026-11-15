// Rule guard (browser): FP-02 (owner decision 2026-11-13, replaces FM-11): a date is the DateField of the design system, not the field of the browser. The calendar follows the theme and opens inside the viewport
// (FP-01: it is drawn in the overlay host, never clipped by a card or a drawer). A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, hash: string, mode: string, vp: { width: number; height: number }) {
  await page.setViewportSize(vp);
  await page.addInitScript(([m]) => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); localStorage.setItem('kora.react.prefs', JSON.stringify({ mode: m })); }, [mode]);
  await page.goto('/' + hash); await expect(page.locator('#srd-from')).toBeVisible({ timeout: 20000 });
}
for (const mode of ['light', 'dark']) for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[FP-02] Add Signal rule: the three date fields are DateFields (44px, inside the viewport), the calendar follows the theme and opens inside the viewport, a day is chosen: ${vp.width} ${mode}`, async ({ page }) => {
    await open(page, '#/rules/new', mode, vp);
    expect(await page.locator('input[type="date"], input[type="datetime-local"]').count(), 'no native date field').toBe(0);
    for (const id of ['srd-review', 'srd-from', 'srd-to']) {
      const f = page.locator('#' + id); await f.scrollIntoViewIfNeeded();
      expect(await f.getAttribute('readonly')).not.toBeNull();                                          // the text of the field is written by the calendar
      const b = (await f.locator('xpath=ancestor::div[contains(@class,"inp")]').boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(vp.width); expect(Math.round(b.height)).toBe(44);
    }
    const from = page.locator('#srd-from'); await from.scrollIntoViewIfNeeded(); await page.locator('.fdt:has(#srd-from) button.ib').click();
    const pop = page.locator('.fpop-fix .fpop.dp'); await expect(pop).toBeVisible();
    const box = (await pop.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(vp.width); expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
    const bg = await pop.evaluate((e) => getComputedStyle(e).backgroundColor), page0 = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg === 'rgb(255, 255, 255)', `calendar background ${bg} in ${mode}`).toBe(mode === 'light'); void page0;   // white in light, a dark surface in dark
    await pop.locator('.dpd:not([disabled])').nth(9).click(); await expect(from).toHaveValue(/\d{4}/);       // a day is chosen: the field shows the date
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
}
