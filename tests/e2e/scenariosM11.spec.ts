// M11 acceptance (e2e per scenario): the Administration scenarios are switched on through the QA panel and the page shows the text the frozen prototype shows with them
// (signatures taken from baseline/golden/users.json and brand.json, and the log error state), and Retry / Reset clears them.
import { expect, test, type Page } from '@playwright/test';
import { openQa } from './helpers/shell';

async function signIn(page: Page, user: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.ph, .kpis .kpi').first()).toBeVisible({ timeout: 15000 });
}
async function activate(page: Page, id: string) {
  await openQa(page);
  await page.getByTestId('sc-on-' + id).click();
  await page.locator('#qadrawer').getByTestId('dclose').click();
  await expect(page.locator('#qadrawer')).toHaveCount(0);
}
const go = async (page: Page, h: string) => { await page.evaluate((x) => { location.hash = '#/' + x; }, h); await page.waitForTimeout(800); };

test('r-u-cfg: role configuration error on Users, Retry loads the roles', async ({ page }) => {
  await signIn(page, 'fikri.ramadhan'); await go(page, 'users'); await activate(page, 'r-u-cfg');
  await page.getByRole('tab', { name: 'Role definitions' }).click();   // 2.32 (TB-17): the roles are a tab of Users & Roles
  await expect(page.locator('body')).toContainText('Role configuration unavailable'); await expect(page.locator('body')).toContainText('Your current role is kept.');
  await page.getByRole('button', { name: 'Retry' }).first().click(); await expect(page.locator('body')).not.toContainText('Role configuration unavailable');
});
test('r-u-team: users without a team are named in a warning', async ({ page }) => {
  await signIn(page, 'fikri.ramadhan'); await go(page, 'users'); await activate(page, 'r-u-team');
  await expect(page.locator('body')).toContainText('have no team assignment');
});
test('a-a-err: the Audit log shows its error state and Retry brings the list back', async ({ page }) => {
  await signIn(page, 'fikri.ramadhan'); await go(page, 'audit'); await activate(page, 'a-a-err');
  await expect(page.locator('body')).toContainText('Activity log unavailable'); await page.getByRole('button', { name: 'Retry' }).first().click();
  await expect(page.locator('body')).not.toContainText('Activity log unavailable');
});
test('r-ad-perm: Branding shows the restriction banner and cannot be saved', async ({ page }) => {
  await signIn(page, 'fikri.ramadhan'); await go(page, 'branding'); await activate(page, 'r-ad-perm');
  await expect(page.locator('body')).toContainText('Simulated permission restriction'); await expect(page.getByRole('button', { name: 'Save branding' })).toBeDisabled();
});
test('ad-save: Branding save fails with an error and a Retry; the brand is not stored', async ({ page }) => {
  await signIn(page, 'fikri.ramadhan'); await go(page, 'branding'); await activate(page, 'ad-save');
  await page.locator('#adm-name').fill('Acme Bank'); await page.getByRole('button', { name: 'Save branding' }).click();
  await expect(page.locator('.al.i-danger')).toBeVisible({ timeout: 10000 }); await expect(page).not.toHaveTitle('Acme Bank');
});
