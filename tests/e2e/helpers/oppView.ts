// The Opportunity list opens in Kanban (default). Specs that drive the table open the Table view explicitly with this helper.
import { expect, type Page } from '@playwright/test';

export async function showTable(page: Page) {
  await page.locator('#oppview').getByRole('radio', { name: /Table/ }).click();
  await expect(page.locator('#otbl')).toBeVisible({ timeout: 15000 });
}
export async function showKanban(page: Page) {
  await page.locator('#oppview').getByRole('radio', { name: /Kanban/ }).click();
  await expect(page.getByTestId('kanban')).toBeVisible({ timeout: 15000 });
}
