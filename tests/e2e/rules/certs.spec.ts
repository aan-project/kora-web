// Rule guards (browser): the certifications of an RM (VC-01; owner decision 2026-11-19). 1440 and 390. A failing test is a broken rule: do not weaken it.
import { expect, test } from '@playwright/test';

for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`[VC-01] ${vp.width}: Take Action warns the RM who does not hold the certification of the product (and saving stays possible)`, async ({ page }) => {
    const errs: string[] = []; page.on('pageerror', (e) => errs.push(String(e))); await page.setViewportSize(vp);
    await page.addInitScript(() => { if (!sessionStorage.getItem('kora.react.sess')) { sessionStorage.setItem('kora.react.sess', JSON.stringify({ name: 'Maya Putri', role: 'x', email: 'e2e@kora-demo.id' })); sessionStorage.setItem('kora.react.role', JSON.stringify('rm')); } });
    await page.goto('/#/opportunities/OPP-0043'); await page.getByRole('button', { name: /Take action/i }).first().click({ timeout: 30000 });
    await page.locator('button.rdc', { hasText: 'Offer Protection Plan D01' }).click(); await page.getByRole('button', { name: 'Continue' }).click();   // the recommendation: a protection plan, which needs the insurance certification
    const dr = page.locator('.drawer').last(); await expect(dr).toBeVisible();
    await expect(dr.locator('.al.i-warning', { hasText: 'does not hold the certification' })).toBeVisible();   // OPP-0043: Protection Plan (insurance) of Maya Putri, who has no AAJI
    await dr.locator('#tk-steps .wz-b').nth(2).click();   // DK-32: Confirm is on the last step, the warning stays above the steps
    await expect(dr.locator('.al.i-warning', { hasText: 'does not hold the certification' })).toBeVisible();
    await expect(dr.getByRole('button', { name: /Confirm|Create/i }).last()).toBeEnabled();   // a warning, not a block
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true); expect(errs).toEqual([]);
  });
}
