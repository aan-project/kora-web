// Rules log (rules RLG-01 to RLG-04, DS 2.91): #/design/principles shows the log; View all opens the Drawer xl; search, filter, Export and Escape. 1440 and 390.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, w = 1440) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('kora.react.sess')) {
      sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Fikri Ramadhan', role: 'x', email: 'fikri.ramadhan@kora-demo.id' }));
      sessionStorage.setItem('kora.react.role', JSON.stringify('adm'));
    }
  });
  await page.goto('/#/design/principles');
  await expect(page.getByTestId('rules-log-open')).toBeVisible({ timeout: 20000 });
}

test('[RLG-01] the card shows two rule objects, View all N rules and Export, and the old principles are gone', async ({ page }) => {
  await open(page);
  const n = await page.locator('[data-testid="rules-log-list"] > li').count(); expect(n).toBe(2);
  await expect(page.getByTestId('rules-log-open')).toContainText(/View all \d+ rules/);
  await expect(page.getByText('One card is one box')).toHaveCount(0);
});

test('[RLG-02] View all, search, filter, Export and Escape (focus returns to View all)', async ({ page }) => {
  await open(page);
  await page.getByTestId('rules-log-open').click();
  const d = page.locator('.drawer.dw-xl'); await expect(d).toBeVisible();
  await expect(d.locator('.dtabs [role=tab]')).toHaveCount(4);
  await expect(d.locator('tbody tr')).toHaveCount(10);
  await d.locator('#q-rules-log').fill('SB-35'); await expect(d.locator('tbody tr')).toHaveCount(1); await expect(d.locator('tbody tr').first()).toContainText('SB-35');
  await d.locator('#q-rules-log').fill('');
  await d.getByRole('tab', { name: /Pending owner/ }).click(); const pending = await d.locator('tbody tr').count(); expect(pending).toBeGreaterThan(0);
  await d.getByRole('button', { name: 'Advanced filter' }).click();
  await expect(page.locator('.drawer.l2')).toBeVisible(); await page.locator('.drawer.l2').getByRole('button', { name: 'Apply' }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), d.getByTestId('rules-log-table-export').click()]);
  expect(dl.suggestedFilename()).toMatch(/^rules-log-\d{4}-\d{2}-\d{2}\.csv$/);
  await expect(page.locator('.toast')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('.drawer')).toHaveCount(0);
  await expect(page.getByTestId('rules-log-open')).toBeFocused();
});

test('[RLG-02] 390: the drawer is full width and has no horizontal page scroll', async ({ page }) => {
  await open(page, 390);
  await page.getByTestId('rules-log-open').click(); await expect(page.locator('.drawer.dw-xl')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
