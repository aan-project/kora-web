// Rule guard LS-01 (browser, owner 2026-11-18): from the tab Stocks of Products & rates, View a product and Back returns to the tab Stocks; the Customers list keeps its search the same way.
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); });
});

test('[LS-01] Products & rates: the tab Stocks, View a product, Back: the tab Stocks again', async ({ page }) => {
  await page.goto('/#/catalog');
  const stocks = page.getByRole('tab', { name: /^Stocks/ }); await expect(stocks).toBeVisible({ timeout: 25000 });
  await stocks.click(); await expect(stocks).toHaveAttribute('aria-selected', 'true');
  const first = page.locator('tbody tr').first(); await first.getByRole('link', { name: 'View' }).click();
  await expect(page).toHaveURL(/#\/catalog\/STK-/); await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).first().click();
  await expect(page).toHaveURL(/#\/catalog$/); await expect(page.getByRole('tab', { name: /^Stocks/ })).toHaveAttribute('aria-selected', 'true', { timeout: 15000 });
  await expect(page.getByRole('tab', { name: /^Mutual fund/ })).toHaveAttribute('aria-selected', 'false');
});
