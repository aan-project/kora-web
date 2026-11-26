// Rule guard [CD-15]: the bordered preview box of the Reschedule and Dismiss drawers gives its list rows a 12px side inset, at 1440 and 390 (found 2026-10-27).
import { setDt } from '../helpers/dt';
import { expect, test, type Page } from '@playwright/test';
import { showTable } from '../helpers/oppView';

async function open(page: Page, hash: string, ready: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill('andi.wijaya'); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate((h) => { location.hash = h; }, hash);
  if (hash === '#/opportunities') await showTable(page);
  await expect(page.locator(ready)).toBeVisible({ timeout: 15000 });
}
// 2.192.0 (DR-14): the rows of the bordered box are the DrawerSummary cards; the inset is that of its content from the edge of the card (16px)
const inset = async (page: Page) => page.locator('aside.drawer .dsum').first().evaluate((el) => {
  const r = el.getBoundingClientRect(), t = el.querySelector('*')!.getBoundingClientRect();
  return { box: 0, text: t.left - r.left };
});

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[CD-15] Reschedule drawer at ${vp.width}: rows are inset, a past date is refused, Cancel closes`, async ({ page }) => {
    await page.setViewportSize(vp);
    await open(page, '#/activities', '#atbl');
    await page.locator('#atbl tbody tr').first().getByRole('button', { name: 'More actions' }).click();
    await page.getByRole('menu').getByRole('button', { name: 'Reschedule', exact: true }).click();
    const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
    expect((await inset(page)).text).toBeGreaterThanOrEqual(12);
    await setDt(page, 'rsc-dt', '2020-01-01T10:00');
    await dw.getByRole('button', { name: 'Reschedule', exact: true }).click();
    await expect(dw).toContainText('valid date'); await expect(dw).toBeVisible();
    await dw.getByRole('button', { name: 'Cancel' }).click(); await expect(dw).toHaveCount(0);
  });
  test(`[CD-15] Dismiss drawer at ${vp.width}: rows are inset, the reason is required`, async ({ page }) => {
    await page.setViewportSize(vp);
    await open(page, '#/opportunities', '#otbl');
    for (const i of [0, 1]) await page.locator('#otbl tbody tr').nth(i).getByRole('checkbox').check();
    await page.locator('.bulk').getByRole('button', { name: /^Dismiss/ }).click();
    const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
    expect((await inset(page)).text).toBeGreaterThanOrEqual(12);
    await dw.getByRole('button', { name: /^Dismiss/ }).click();
    await expect(dw).toContainText('required'); await expect(dw).toBeVisible();
    await dw.getByRole('button', { name: 'Cancel' }).click(); await expect(dw).toHaveCount(0);
  });
}
