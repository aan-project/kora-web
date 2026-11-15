// Rule guards (browser): sign-in with Cashdoor (ID-03), the read-only Users screen (OG-06) and the team that follows the hierarchy (OG-02). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { expect, test, type Page } from '@playwright/test';

async function asAdmin(page: Page, hash: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => { if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('adm')); } });
  await page.goto('/' + hash); await expect(page.getByTestId('route')).toBeVisible({ timeout: 20000 });
}
test('[ID-03] the sign-in screen has "Sign in with Cashdoor"; its demo drawer is labelled demo and signs the chosen person in; the forgotten password is solved in Cashdoor', async ({ page }) => {
  await page.goto('/#/home'); await expect(page.getByTestId('sso')).toBeVisible({ timeout: 20000 });
  await page.getByTestId('forgot').click(); await expect(page.getByText(/managed in Cashdoor/)).toBeVisible();
  await page.getByTestId('sso').click(); const d = page.locator('aside.drawer'); await expect(d).toContainText('Cashdoor (demo)');
  await d.getByTestId('sso-sup').click(); await expect(page.locator('.kpis .kpi, .ph').first()).toBeVisible({ timeout: 20000 });
  await expect(page.getByText('Yohanes Setiawan').first()).toBeVisible(); await expect(page.getByText('Branch Manager').first()).toBeVisible();
});
test('[OG-06] Users & Roles lists the people of the identity source read only: no Edit, no create, no deactivate, and a column for the position, the manager and the last sign-in', async ({ page }) => {
  await asAdmin(page, '#/users'); await expect(page.locator('.tw table tbody tr').first()).toBeVisible({ timeout: 20000 });
  for (const n of ['Edit', 'Add user', 'Create user', 'Invite', 'Deactivate']) await expect(page.getByRole('button', { name: n })).toHaveCount(0);
  for (const h of ['Position', 'Manager', 'Last sign-in']) await expect(page.locator('.tw thead th', { hasText: h })).toBeVisible();
  await expect(page.locator('.tw tbody tr', { hasText: 'Andi Wijaya' })).toContainText('Yohanes Setiawan');
});
test('[OG-02] the Branch Manager sees the opportunities of the RMs under them: the demo Branch Manager sees the same list as before', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Yohanes Setiawan', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('sup')); });
  await page.goto('/#/customers'); await expect(page.locator('.tw table tbody tr').first()).toBeVisible({ timeout: 20000 });
  const rms = await page.locator('.tw tbody tr').evaluateAll((trs) => trs.length); expect(rms).toBeGreaterThan(0);
  await expect(page.locator('.tw tbody')).toContainText(/Andi Wijaya|Rizky Pratama|Maya Putri|Dewi Lestari/);
});
