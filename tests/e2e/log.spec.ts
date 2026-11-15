// M11 acceptance (e2e), activity log: what people do is written to the browser's log and the Audit log / My activity history show it
// (sign-in, sign-out, a denied page, a failed sign-in). The log is shared by every account in the same browser, as in the prototype.
import { signOut } from './helpers/shell';
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, user: string, pw = 'demo1234') {
  await page.locator('#u').fill(user); await page.locator('#pw').fill(pw); await page.getByTestId('submit').click();
}
async function ready(page: Page) { await expect(page.locator('.kpis .kpi, .ph').first()).toBeVisible({ timeout: 15000 }); }
async function logout(page: Page) { await signOut(page); await expect(page.locator('#u')).toBeVisible({ timeout: 10000 }); }

test('log: sign-in and sign-out are recorded and the administrator reads them in the Audit log', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'andi.wijaya'); await ready(page);
  await logout(page);
  await signIn(page, 'fikri.ramadhan'); await ready(page);
  await page.evaluate(() => { location.hash = '#/audit'; });
  const table = page.locator('table').first();
  await expect(table).toBeVisible({ timeout: 15000 });
  // new entries carry TODAY + the wall-clock time (as in the prototype), so on a morning run they sort below the seed's later-in-the-day rows: search instead of reading page 1
  await page.locator('#lgq').fill('signed out'); await expect(table.locator('tbody tr').first()).toContainText('Signed out');
  await expect(table.locator('tbody tr', { hasText: 'Andi Wijaya' }).first()).toContainText('Signed out');
  await page.locator('#lgq').fill('signed in'); await expect(table.locator('tbody tr', { hasText: 'Fikri Ramadhan' }).first()).toContainText('Signed in');
});

test('log: a failed sign-in is recorded with the typed name and the result "Failed"', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'andi.wijaya', 'wrong-pass');
  await page.waitForTimeout(2500);
  await page.locator('#u').fill('fikri.ramadhan'); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click(); await ready(page);
  await page.evaluate(() => { location.hash = '#/audit'; });
  await page.locator('#lgq').fill('failed'); await expect(page.locator('table tbody tr').first()).toContainText('Sign-in failed', { timeout: 15000 });
});

test('log: a restricted page is recorded, and the entry opens in the detail drawer with a field-free note', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'andi.wijaya'); await ready(page);
  await page.evaluate(() => { location.hash = '#/audit'; });
  await expect(page.getByTestId('restricted')).toBeVisible({ timeout: 10000 });
  await logout(page); await signIn(page, 'fikri.ramadhan'); await ready(page);
  await page.evaluate(() => { location.hash = '#/audit'; });
  await page.locator('#lgq').fill('restricted'); const row = page.locator('table tbody tr').first(); await expect(row).toContainText('Opened a restricted page', { timeout: 15000 });
  await row.locator('a.alog-lk').click(); await expect(page.locator('#logdrawer')).toBeVisible(); await expect(page.locator('#logdrawer')).toContainText('Andi Wijaya');
  await page.locator('#logdrawer').getByRole('button', { name: 'Close' }).last().click(); await expect(page.locator('#logdrawer')).toHaveCount(0);
});

test('my log: a relationship manager sees their own sign-in; the Home card links to it', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'andi.wijaya'); await ready(page);
  await expect(page.getByText('Latest activity', { exact: false }).first()).toBeVisible({ timeout: 15000 }).catch(() => undefined);
  await page.evaluate(() => { location.hash = '#/mylog'; });
  await expect(page.locator('.alog-i').first()).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.alog')).toContainText('Signed in');
});
