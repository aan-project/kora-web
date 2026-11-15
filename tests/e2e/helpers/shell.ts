// The sidebar footer: the user button opens the menu that holds Profile / Preferences / Activity history, the demo role switcher and Sign out.
import { expect, type Page } from '@playwright/test';

const menu = (page: Page) => page.locator('.upop');
/** The page-transition veil ignores a second run while it is busy (prototype behaviour): wait until it is off before using the menu. */
const veilOff = (page: Page) => expect(page.locator('#pgVeil')).not.toHaveClass(/\bon\b/, { timeout: 10000 });

export async function openUserMenu(page: Page) {
  await veilOff(page);
  if (!(await menu(page).count())) await page.getByTestId('user').click();
  await expect(menu(page)).toBeVisible();
}
/** Opens the role switcher (user menu) and picks a role. */
export async function switchRole(page: Page, k: string) {
  await openUserMenu(page);
  await page.getByTestId('role-' + k).click();
  await expect(menu(page)).toHaveCount(0);
}
export async function signOut(page: Page) {
  await openUserMenu(page);
  await page.getByTestId('logout').click();
}

/** Opens the scenario panel: the button is in the "more" menu of the action row of the sidebar since DS 2.71 (PP-02), or floating beside an open drawer. */
export async function openQa(page: Page) {
  const qa = page.locator('[data-testid^="qa-open-"]:visible'), more = page.getByTestId('util-more');
  await expect(qa.or(more).first()).toBeVisible({ timeout: 15000 });   // the row may still be rendering right after a page change
  if (!(await qa.count())) { await more.click(); await expect(qa.first()).toBeVisible(); }
  await qa.first().click();
}
