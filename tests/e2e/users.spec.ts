// Users & Roles since 2.34 (owner decision 2026-11-06: Kora manages no account): the list is read only, a person opens in a read-only drawer, and the Administrator maps the Cashdoor roles to Kora roles.
// Removed with the editing of accounts: "edit a demo user, keep it after reload, the last active Admin cannot be removed" (the edit drawer and its save rules no longer exist).
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, user: string) { await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click(); }
async function ready(page: Page) { await expect(page.locator('.kpis .kpi, .ph').first()).toBeVisible({ timeout: 15000 }); }
const row = (page: Page, name: string) => page.locator('table tbody tr', { hasText: name }).last();

test('users: the list is read only; a person opens in a drawer without a field to edit; the role mapping is saved, kept after a reload and written to the Audit log', async ({ page }) => {
  await page.goto('/#/home'); await signIn(page, 'fikri.ramadhan'); await ready(page);
  await page.evaluate(() => { location.hash = '#/users'; });
  await expect(page.getByRole('heading', { name: 'Users & Roles', level: 1 }).or(page.locator('h1')).first()).toBeVisible({ timeout: 15000 });
  await expect(row(page, 'Rizky Pratama')).toBeVisible(); await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  await row(page, 'Rizky Pratama').getByRole('button', { name: 'View' }).click();
  const dr = page.locator('.drawer'); await expect(dr).toContainText('Yohanes Setiawan'); await expect(dr.locator('select, input')).toHaveCount(0); await dr.getByRole('button', { name: 'Close' }).last().click(); await expect(page.locator('.drawer')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Role mapping' }).click();
  const sel = page.locator('select[aria-label="Kora role: DEMO_MARKETING"]'); await expect(sel).toHaveValue('mkt'); await sel.selectOption('');
  await page.reload(); await page.getByRole('tab', { name: 'Role mapping' }).click(); await expect(page.locator('select[aria-label="Kora role: DEMO_MARKETING"]')).toHaveValue('', { timeout: 15000 });
  await expect(page.getByText(/people are not in any team/)).toBeVisible();   // OG-04: a real condition, shown with its cause, not a silent "no team"
  await page.locator('select[aria-label="Kora role: DEMO_MARKETING"]').selectOption('mkt');
  await page.evaluate(() => { location.hash = '#/audit'; });
  await page.locator('#lgq').fill('role mapping'); await expect(page.locator('table tbody tr', { hasText: 'Changed the role mapping' }).first()).toBeVisible({ timeout: 15000 });
});
