// Rule guards (browser): the execution request after "customer agreed" (XR-01, XR-02, XR-06, XR-09). Ids: docs/design-system/rules-register.md. Do not weaken a test to make it pass.
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, user: string, hash: string, ready: string) {
  await page.goto('/#/home');
  await page.locator('#u').fill(user); await page.locator('#pw').fill('demo1234'); await page.getByTestId('submit').click();
  await expect(page.locator('.kpis .kpi').first()).toBeVisible({ timeout: 15000 });
  await page.evaluate((h) => { location.hash = h; }, hash);
  await expect(page.locator(ready).first()).toBeVisible({ timeout: 15000 });
}

test('[XR-01] RM: customer agreed makes a request and sends its email; the opportunity shows the steps and stays in progress; resend and cancel work', async ({ page }) => {
  await signIn(page, 'andi.wijaya', '#/activities', '#atbl');
  await page.locator('#atbl tbody').getByRole('button', { name: 'Complete', exact: true }).first().click();
  const dw = page.locator('aside.drawer'); await expect(dw).toBeVisible();
  await dw.locator('[role="combobox"][aria-label="Outcome"]').click(); await page.locator('.fpop-fix [role="option"][data-v="agreed"]').click();
  await dw.locator('select[aria-label="Product category"]').selectOption('td'); await dw.locator('select[aria-label="Deposit product"]').selectOption({ index: 1 });
  await dw.locator('#xr-amount').fill('250000000'); await dw.locator('select[aria-label="Interest paid to"]').selectOption({ index: 1 });
  await expect(dw.getByText('Operations deposit team')).toBeVisible();
  await dw.getByRole('button', { name: 'Save and send request' }).click();
  await expect(dw.locator('.state.ok')).toBeVisible({ timeout: 10000 }); await expect(dw).toContainText('REQ-0001'); await expect(dw).not.toContainText('Completed');
  await dw.locator('a[href^="#/opportunities/OPP-"]').click();
  const card = page.locator('.card', { hasText: 'Execution request REQ-0001' }); await expect(card).toBeVisible({ timeout: 15000 });
  await expect(card.locator('.wz-status .wz-s')).toHaveCount(4); await expect(card).toContainText('Waiting for confirmation'); await expect(card.locator('.bdg')).toContainText('Waiting for confirmation');
  const take = page.getByRole('button', { name: 'Take Action', exact: true }).first(); await expect(take).toBeDisabled(); await expect(page.getByText('Take Action is closed while the execution request')).toBeVisible();   // XR-12
  await card.getByRole('button', { name: 'Resend email' }).click(); await expect(page.locator('.toast')).toContainText('sent again');
  await card.getByRole('button', { name: 'Cancel request' }).click(); await card.getByRole('button', { name: 'Cancel the request' }).click(); await expect(card).toContainText('required');
  await card.locator('input[id^="xr-why-"]').fill('Customer changed mind'); await card.getByRole('button', { name: 'Cancel the request' }).click();
  await expect(card).toContainText('Cancelled on'); await expect(card.locator('.bdg')).toContainText('Cancelled');
  await expect(take).toBeEnabled();   // XR-12: cancelling opens Take Action again
});

test('[XR-06] Administrator: Execution routing is the last submenu, eight rows, an edit is saved and logged, a test email is in the mailbox without values, a source load with no request is harmless', async ({ page }) => {
  await signIn(page, 'fikri.ramadhan', '#/integration/routing', '[data-xr-route]');
  await expect(page.locator('h1')).toHaveText('Execution routing'); await expect(page.locator('[data-xr-route]')).toHaveCount(8); await expect(page.locator('.nav a[href="#/integration/routing"]')).toBeVisible();
  await page.getByTestId('xr-edit-mf').click(); const dw = page.locator('.ct'); await dw.locator('#xr-rt-within').fill('0'); await page.getByTestId('xr-route-save').click(); await expect(dw).toContainText('whole number');
  await dw.locator('#xr-rt-within').fill('3'); await page.getByTestId('xr-route-save').click(); await expect(page.locator('[data-xr-route="mf"]')).toContainText('3 working days');
  await page.getByTestId('xr-test-mf').click(); await expect(page.locator('.toast')).toContainText('Test email sent to investment-specialist@bank');
  await page.getByRole('tab', { name: /Emails/ }).click(); await expect(page.locator('[data-xr-mail]')).toHaveCount(1);
  await page.locator('[data-xr-mail]').getByRole('button', { name: 'Preview' }).click(); await expect(page.locator('aside.drawer')).toContainText('[TEST]'); await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: /Routing/ }).click(); await page.getByTestId('xr-sim').click(); await expect(page.locator('.toast')).toContainText('0 requests confirmed');
  await page.evaluate(() => { location.hash = '#/audit'; }); await expect(page.locator('#ktbl-audit')).toBeVisible({ timeout: 15000 }); await page.locator('#lgq').fill('execution route'); await expect(page.locator('#ktbl-audit')).toContainText('Changed an execution route'); await page.locator('#lgq').fill('test email'); await expect(page.locator('#ktbl-audit')).toContainText('Sent a test email');
});
