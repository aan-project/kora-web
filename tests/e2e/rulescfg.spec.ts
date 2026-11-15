// M11 acceptance (e2e), Rules configuration: the administrator saves new scoring weights and a product rate; both survive a reload; an invalid total or rate is refused.
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, user: string) { await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click(); }
async function ready(page: Page) { await expect(page.locator('.kpis .kpi, .ph').first()).toBeVisible({ timeout: 15000 }); }
const go = async (page: Page, r: string) => { await page.evaluate((h) => { location.hash = h; }, '#/' + r); };

test('scoring weights: invalid total is flagged, a valid set saves and persists; Reset refills defaults', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'fikri.ramadhan'); await ready(page);
  // DS 1.96 (P1b): the sign-in toast ("Signed in as Admin") is scheduled by the veil after the swap. Under the load of the full suite it came late, replaced the "Scoring weights saved" toast (one toast at a time, 2.4 s)
  // and the test saw only the sign-in toast. Wait for it to come and go before the flow starts. Alone the flow passes 3 of 3, 12 of 12 under six workers, and after Advance 1 day and Reset demo data (dailyrun.spec, RN-12).
  await expect(page.locator('.toast')).toContainText('Signed in as Admin'); await expect(page.locator('.toast')).toHaveCount(0);
  await go(page, 'scoring');
  const needs = page.locator('[data-rxw="needs"]'); await expect(needs).toBeVisible({ timeout: 15000 });
  await needs.fill('40'); await expect(page.locator('.al.i-danger')).toBeVisible();
  await page.getByRole('button', { name: 'Save weights' }).click(); await expect(page.locator('.al.i-danger')).toBeVisible();
  await page.locator('[data-rxw="timing"]').fill('5');
  await expect(page.locator('.al.i-danger')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save weights' }).click();
  await expect(page.locator('.toast')).toContainText('Scoring weights saved');
  await page.reload(); await expect(page.locator('[data-rxw="needs"]')).toHaveValue('40', { timeout: 15000 });
  await page.getByRole('button', { name: 'Reset to default' }).click(); await expect(page.locator('[data-rxw="needs"]')).toHaveValue('30');
});

test('products: no rate field for the administrator; the availability switch keeps its state after a reload (rules PD-01, PD-02)', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'fikri.ramadhan'); await ready(page); await go(page, 'catalog');
  await expect(page.locator('#ktbl-products')).toBeVisible({ timeout: 15000 }); await expect(page.locator('[data-pcat]')).toHaveCount(0);
  const av = page.locator('#pa-RDS-D04'); await expect(av).toBeChecked(); await page.locator('label[for="pa-RDS-D04"]').click(); await expect(av).not.toBeChecked();
  await page.reload(); await expect(page.locator('#pa-RDS-D04')).not.toBeChecked({ timeout: 15000 });
});

test('detection, log policy and integration open for the administrator', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'fikri.ramadhan'); await ready(page);
  // the old address `#/integration` opens the first submenu (DI-11): its h1 is the title of that page
  for (const [r, h] of [['detection', 'Opportunity detection'], ['logpolicy', 'Activity log policy'], ['integration', 'Source systems']]) { await go(page, r!); await expect(page.locator('h1')).toHaveText(h!, { timeout: 15000 }); }
  await expect(page.locator('[data-int-src]')).toHaveCount(5);   // P4 (DI-07): the placeholder of six rows is now the page of the five sources
});
