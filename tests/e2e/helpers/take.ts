// DS 1.69 (OP-03): Take Action first asks for a recommendation when none is selected. Specs that only need the Take drawer call this right after clicking Take Action:
// it picks the first recommendation and continues when the pick drawer shows up, and does nothing when the Take drawer opened directly.
import type { Page } from '@playwright/test';

export async function pickIfAsked(page: Page) {
  const pick = page.locator('#rp-drawer');
  if (await pick.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false)) {
    await pick.locator('.rdc').first().click(); await pick.getByRole('button', { name: /^Continue/ }).click(); await page.locator('#tk-dt').waitFor({ timeout: 10000 });
  }
}
