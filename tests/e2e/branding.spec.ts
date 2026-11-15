// M11 acceptance (e2e), Branding: the administrator changes the application name and colour, saves, the brand is applied app-wide and kept after a reload; an invalid colour blocks saving; Reset restores the default.
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, user: string) { await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click(); }
async function ready(page: Page) { await expect(page.locator('.kpis .kpi, .ph').first()).toBeVisible({ timeout: 15000 }); }

test('branding: edit, save, keep after reload, reset; invalid colour blocks; #/administration redirects', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'fikri.ramadhan'); await ready(page);
  await page.evaluate(() => { location.hash = '#/administration'; });
  await expect(page).toHaveURL(/#\/branding$/, { timeout: 10000 });
  await expect(page.locator('#adm-name')).toBeVisible({ timeout: 15000 });
  // an invalid colour is flagged and blocks saving
  await page.locator('#adm-primary').fill('#12G45Z'); await expect(page.locator('.admg')).toContainText('valid hex');
  await page.getByRole('button', { name: 'Save branding' }).click(); await expect(page.locator('.admg')).toContainText('Fix the highlighted');
  // a valid brand saves, applies and persists
  await page.locator('#adm-name').fill('Acme Bank'); await page.locator('#adm-primary').fill('#1A7F37');
  await page.getByRole('button', { name: 'Save branding' }).click();
  await expect(page).toHaveTitle('Acme Bank', { timeout: 10000 });
  await page.reload(); await expect(page).toHaveTitle('Acme Bank', { timeout: 15000 });
  await expect(page.locator('#adm-name')).toHaveValue('Acme Bank');
  // reset restores the default
  await page.getByRole('button', { name: 'Reset to default' }).click();
  await expect(page).toHaveTitle('Kora', { timeout: 10000 }); await expect(page.locator('#adm-name')).toHaveValue('Kora');
});
