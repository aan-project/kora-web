// DS 1.69 (OP-03): Take Action first asks for a recommendation when none is selected. Specs that only need the Take drawer call this right after clicking Take Action:
// it picks the first recommendation and continues when the pick drawer shows up, and does nothing when the Take drawer opened directly.
import type { Page } from '@playwright/test';

export async function pickIfAsked(page: Page) {
  const pick = page.locator('#rp-drawer');
  if (await pick.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false)) {
    await pick.locator('.plc').first().click(); await pick.getByRole('button', { name: /^Continue/ }).click(); await page.locator('#tk-action').waitFor({ timeout: 10000 });
  }
}

// DK-32: Take Action is a drawer of three steps (Action, Schedule, Review). `takeStep` opens one by its rail; the date, time and Assigned To are on step 1, the notes and Confirm on step 2.
export async function takeStep(page: Page, n: 0 | 1 | 2) { await page.locator('#tk-steps .wz-b').nth(n).click(); }
export async function takeConfirm(page: Page) { await takeStep(page, 2); await page.getByRole('button', { name: /^(Confirm Action|Save the new step)$/ }).click(); }   // OS-02: an opportunity with an open activity opens Change next step, whose button is Save the new step
