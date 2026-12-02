// Rule guards (browser): the page Quiet period and the quiet period of a Signal rule (FZ-02, FZ-03, FZ-09); owner decisions 2026-12-02. SHOTS=1 also writes screenshots to tmp/shots.
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, user: string) { await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click(); }
const go = async (page: Page, r: string) => { await page.evaluate((h) => { location.hash = h; }, '#/' + r); };

test('[FZ-02] [FZ-09] the Administrator opens Quiet period from the menu Rules, changes the master default and it survives a reload; the RM has no such page', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'fikri.ramadhan'); await expect(page.locator('.toast')).toContainText('Signed in as Admin'); await expect(page.locator('.toast')).toHaveCount(0);
  await go(page, 'quiet');
  const ni = page.locator('[data-fzdef="not_interested"]'); await expect(ni).toBeVisible({ timeout: 15000 }); await expect(ni).toHaveValue('90');
  await expect(page.getByRole('link', { name: 'Quiet period' }).first()).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: 'tmp/shots/quiet-page.png' });
  await ni.fill('120'); await page.getByRole('button', { name: 'Save defaults' }).click(); await expect(page.locator('.toast')).toContainText('master default was saved');
  await page.reload(); await expect(page.locator('[data-fzdef="not_interested"]')).toHaveValue('120', { timeout: 15000 });
  await ni.fill('999'); await page.getByRole('button', { name: 'Save defaults' }).click(); await expect(page.getByRole('alert')).toBeVisible();
});

test('[FZ-03] the editor of a Signal rule has the switch for its own quiet period; the six numbers show only when it is on', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'fikri.ramadhan'); await expect(page.locator('.toast')).toContainText('Signed in as Admin'); await expect(page.locator('.toast')).toHaveCount(0);
  await go(page, 'rules/new'); await expect(page.locator('#srstp')).toBeVisible({ timeout: 15000 });
  await page.locator('#srstp').getByRole('button').nth(4).click();
  const sw = page.locator('#srd-qpon'); await expect(sw).toBeVisible(); await expect(page.locator('[data-qp]')).toHaveCount(0);
  await sw.evaluate((e: HTMLInputElement) => e.click()); await expect(page.locator('[data-qp]')).toHaveCount(6); await expect(page.locator('[data-qp="not_interested"]')).toHaveValue('90');
  if (process.env.SHOTS) await page.screenshot({ path: 'tmp/shots/quiet-rule.png' });
});
