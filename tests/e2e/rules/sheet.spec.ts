// Rule guards (browser): the customer briefing (SH-01; owner decision 2026-11-23). 1440 and 390. A failing test is a broken rule: do not weaken it.
import { expect, test, type Page } from '@playwright/test';
import { setDt } from '../helpers/dt';
import { pickIfAsked, takeConfirm, takeStep } from '../helpers/take';

async function open(page: Page, vp: { width: number; height: number }, hash: string) {
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(String(e)));
  await page.setViewportSize(vp); await page.goto('/#/home');
  await page.locator('#u').fill('andi.wijaya'); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 20000 });
  await page.evaluate((h) => { location.hash = h; }, hash); return errs;
}
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[SH-01] ${vp.width}: Customer 360 has only Export, with the statement, the opportunity and all; the drawer shows the password and downloads a PDF`, async ({ page }) => {
    const errs = await open(page, vp, '#/customers/CUS-0001');
    await expect(page.getByRole('button', { name: 'Export' })).toBeVisible({ timeout: 20000 }); await expect(page.getByRole('button', { name: 'Summary sheet' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Export' }).click();
    const menu = page.getByRole('menu'); for (const n of ['Consolidated statement', 'Opportunity', 'Export all']) await expect(menu.getByRole('button', { name: n })).toBeVisible();
    await menu.getByRole('button', { name: 'Consolidated statement' }).click();
    const dr = page.locator('aside.drawer'); await expect(dr).toContainText('Password of the files'); await expect(dr).toContainText('consolidated-statement-CUS-0001.pdf');
    const dl = page.waitForEvent('download'); await page.locator('aside.drawer .df').getByRole('button').last().click();
    expect((await dl).suggestedFilename()).toBe('consolidated-statement-CUS-0001.pdf');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); expect(errs).toEqual([]);
  });
}
test('[SH-01] Confirm Action makes the briefing email to the RM and the Branch Manager, with the password in the body', async ({ page }) => {
  const errs = await open(page, { width: 1440, height: 900 }, '#/opportunities/OPP-0002');
  await expect(page.locator('.odcta').getByRole('button', { name: 'Take Action' })).toBeVisible({ timeout: 20000 });
  await page.locator('.odcta').getByRole('button', { name: 'Take Action' }).click(); await pickIfAsked(page); await takeStep(page, 1); await setDt(page, 'tk-dt', '2099-03-01T08:00'); await takeConfirm(page);
  const dr = page.locator('aside.drawer'); await expect(dr).toContainText('Action confirmed', { timeout: 15000 }); await expect(dr).toContainText('Briefing sent to');
  await dr.getByRole('button', { name: 'View email' }).click();
  const mail = page.locator('aside.drawer').last(); await expect(mail).toContainText('[CONFIDENTIAL]'); await expect(mail).toContainText('The password of the files is:'); await expect(mail).toContainText('Cc'); await expect(mail).toContainText('.pdf');
  expect(errs).toEqual([]);
});
