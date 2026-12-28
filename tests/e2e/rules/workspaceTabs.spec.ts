// Rule guards (browser) PT-01 to PT-03 (owner decision 2026-12-28, images "Page tabs" version 2): the preference, the tab bar and closing a page with unsaved input.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, on = true, vp = { width: 1440, height: 900 }) {
  await page.setViewportSize(vp);
  await page.addInitScript((v) => {
    sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Andi Wijaya', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm'));
    if (v) localStorage.setItem('kora.react.prefs.u.e2e_kora_demo_id', JSON.stringify({ pageTabs: 'on' }));
  }, on);
  await page.goto('/#/home'); await expect(page.getByTestId('user').or(page.getByTestId('topbar-user')).first()).toBeAttached({ timeout: 20000 });
}
const go = async (page: Page, hash: string) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(500); };
const bar = (page: Page) => page.getByTestId('workspace-tabs');
const links = (page: Page) => bar(page).locator('.wst-a .wst-t');

test('[PT-01] My preferences has Page tabs as Off / On without a drop-down, Off by default', async ({ page }) => {
  await open(page, false);
  await expect(bar(page)).toHaveCount(0);
  await page.getByTestId('user').click(); await page.getByRole('menuitem', { name: 'My preferences' }).click();
  const g = page.locator('#pf-pt'); await expect(g).toHaveAttribute('role', 'radiogroup');
  await expect(g.getByRole('radio', { name: 'Off' })).toBeChecked();
  await g.getByRole('radio', { name: 'On' }).click();
  await expect(bar(page)).toBeVisible();
});

test('[PT-02] a page that is opened stays as a tab; Home stays; a tab goes back to its page and can be closed', async ({ page }) => {
  await open(page);
  await go(page, '#/customers'); await go(page, '#/opportunities');
  await expect(links(page)).toHaveText(['Home', 'Customers', 'Opportunities']);
  await expect(bar(page).locator('[aria-current=page]')).toContainText('Opportunities');
  await links(page).filter({ hasText: 'Customers' }).click(); await expect(page).toHaveURL(/#\/customers$/);
  await bar(page).getByRole('button', { name: 'Close Customers' }).click();
  await expect(links(page)).toHaveText(['Home', 'Opportunities']); await expect(page).toHaveURL(/#\/opportunities$/);
  await expect(bar(page).getByRole('button', { name: 'Close Home' })).toHaveCount(0);
});

test('[PT-02] the bar is on the white surface, holds 8 pages at most and its menu closes all; a detail page is named by its title', async ({ page }) => {
  await open(page);
  expect(await bar(page).evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
  for (const h of ['activities', 'opportunities', 'customers', 'catalog', 'rules', 'analytics', 'reports', 'help']) await go(page, '#/' + h);
  await expect(links(page)).toHaveCount(8); await expect(links(page).first()).toHaveText('Home'); await expect(links(page).filter({ hasText: 'My Tasks' })).toHaveCount(0);
  await bar(page).getByRole('button', { name: 'Tab menu' }).click(); await page.getByRole('menuitem', { name: 'Close all tabs' }).click();
  await expect(links(page)).toHaveText(['Home']); await expect(page).toHaveURL(/#\/home$/);
  await go(page, '#/customers'); await page.getByRole('link', { name: 'View' }).first().click(); await page.waitForTimeout(800);
  await expect(links(page).last()).toHaveText(await page.locator('main h1').innerText());
});

test('[PT-02] not on a phone', async ({ page }) => {
  await open(page, true, { width: 390, height: 844 }); await go(page, '#/customers');
  await expect(bar(page)).toHaveCount(0);
});

test('[PT-03] closing a page with unsaved input asks first and marks the tab', async ({ page }) => {
  await open(page);
  await go(page, '#/customers'); await go(page, '#/rules/new');
  await page.locator('main input[type=text], main input:not([type])').first().fill('Draft');
  await expect(bar(page).locator('.wst-d')).toHaveCount(1);
  await bar(page).locator('.wst-i', { has: page.locator('[aria-current=page]') }).getByRole('button').click();
  await expect(page.getByRole('alertdialog').or(page.getByRole('dialog'))).toBeVisible();
  await expect(links(page)).toHaveCount(3);   // still there while the question is open
  await page.getByRole('dialog').or(page.getByRole('alertdialog')).getByRole('button', { name: /leave|discard/i }).click();
  await expect(page).toHaveURL(/#\/customers$/); await expect(links(page)).toHaveText(['Home', 'Customers']);   // confirmed: the page and its tab are gone
});

test('[PT-02] what stays on screen while the page scrolls starts under the bar, not behind it', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kora.react.prefs.u.e2e_kora_demo_id', JSON.stringify({ pageTabs: 'on', rowSummary: 'panel' })));
  await open(page, false);
  await go(page, '#/customers'); await page.locator('main tbody tr td:nth-child(3)').first().click();
  const panel = page.locator('.rsm-p'); await expect(panel).toBeVisible();
  await page.mouse.wheel(0, 900); await page.waitForTimeout(600);
  const b = (await bar(page).boundingBox())!, r = (await panel.boundingBox())!;
  expect(r.y).toBeGreaterThanOrEqual(b.y + b.height); await expect(panel).toHaveCSS('top', '64px');   // 16px under the 48px bar
});
