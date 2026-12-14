// Rule guard (browser) DK-34 (owner decision 2026-12-14): on the configuration pages the column of notes on the right is not longer than the main column, and nothing overflows on a phone.
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, user: string) { await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click(); }

// Rest period is the exception of the height rule (owner, 2026-12-14); it is still checked on a phone.
async function check(page: Page, routes: string[]) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/home'); await signIn(page, 'fikri.ramadhan'); await expect(page.locator('.toast')).toContainText('Signed in as Admin'); await expect(page.locator('.toast')).toHaveCount(0);
  for (const r of routes) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate((h) => { location.hash = h; }, '#/' + r); await expect(page.locator('.od .odside .card').first()).toBeVisible({ timeout: 15000 });
    const height = (col: string) => page.locator(`.od > ${col} > .card`).evaluateAll((c) => c[c.length - 1]!.getBoundingClientRect().bottom - c[0]!.getBoundingClientRect().top);
    if (r !== 'quiet') expect(await height('.odside'), r).toBeLessThanOrEqual(await height('.c3m'));
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), r).toBeLessThanOrEqual(390);
  }
}

test('[DK-34] the notes on the right are not longer than the main column; no sideways scroll on a phone', async ({ page }) => { await check(page, ['quiet', 'scoring', 'logpolicy', 'integration/entities']); });
