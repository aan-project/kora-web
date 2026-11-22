// Rule guard TB-32 (browser, owner 2026-11-19): sorting a table that was scrolled sideways keeps its horizontal position.
import { expect, test } from '@playwright/test';

test('[TB-32] a click on a column title keeps the sideways scroll of the table', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await page.addInitScript(() => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Yohanes Setiawan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('sup'));
  });
  await page.goto('/#/customers');
  const tw = page.locator('.tw').first(); await expect(tw).toBeVisible({ timeout: 30000 });
  await tw.evaluate((el) => { el.scrollLeft = 200; });
  await expect.poll(() => tw.evaluate((el) => el.scrollLeft)).toBeGreaterThan(100);
  const x = await tw.evaluate((el) => el.scrollLeft);
  await page.locator('.tw th.dt-orderable-asc').last().click();
  await expect(page.locator('.tw th.dt-ordering-asc')).toHaveCount(1);
  await expect.poll(() => page.locator('.tw').first().evaluate((el) => el.scrollLeft), { timeout: 5000 }).toBeGreaterThanOrEqual(x - 2);
});
